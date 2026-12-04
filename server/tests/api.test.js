import { describe, it, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import axios from 'axios';
import OpenAI from 'openai';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { config } from '../config/env.js';
import { clearModelCache } from '../services/modelService.js';

describe('Backend REST API Integration Tests', () => {
  let mongoServer;
  let app;
  const originalKeys = { ...config.providerKeys };

  before(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    clearModelCache();
    config.providerKeys.openai = 'mock-openai-key';
    config.providerKeys.nvidia = 'mock-nvidia-key';
    config.providerKeys.openrouter = 'mock-openrouter-key';

    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterEach(() => {
    mock.restoreAll();
    Object.assign(config.providerKeys, originalKeys);
  });

  async function registerUser(name = 'Alice Dev', email = 'alice@example.com', password = 'password123') {
    const res = await request(app).post('/api/auth/register').send({ name, email, password });
    return res;
  }

  it('registers, logs in, protects /me, and never exposes password hashes', async () => {
    const badEmail = await registerUser('Alice', 'invalid-email', 'password123');
    assert.equal(badEmail.status, 400);

    const shortPw = await registerUser('Alice', 'alice@example.com', '123');
    assert.equal(shortPw.status, 400);

    const created = await registerUser('Alice Dev', 'alice@example.com', 'secret123');
    assert.equal(created.status, 201);
    assert.equal(created.body.success, true);
    assert.ok(created.body.data.token);
    assert.equal(created.body.data.user.password, undefined);

    const dup = await registerUser('Alice 2', 'alice@example.com', 'secret123');
    assert.equal(dup.status, 409);

    const wrongLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'wrong' });
    assert.equal(wrongLogin.status, 401);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'secret123' });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.data.token);

    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'alice@example.com');
    assert.equal(meRes.body.data.user.password, undefined);
  });

  it('enforces conversation ownership across users', async () => {
    const userARes = await registerUser('User A', 'usera@example.com', 'password123');
    const userBRes = await registerUser('User B', 'userb@example.com', 'password123');
    const tokenA = userARes.body.data.token;
    const tokenB = userBRes.body.data.token;

    const createRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Private Chat',
        provider: 'openai',
        model: 'gpt-4o',
        messages: [{ role: 'user', content: 'Hello private' }],
      });
    assert.equal(createRes.status, 201);
    const convId = createRes.body.data.conversation._id;

    // User B cannot read, update, or delete User A's conversation
    const bGet = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(bGet.status, 403);

    const bUpdate = await request(app)
      .put(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ title: 'Hijacked' });
    assert.equal(bUpdate.status, 403);

    const bDelete = await request(app)
      .delete(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(bDelete.status, 403);

    // User A can rename and delete
    const aUpdate = await request(app)
      .put(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ title: 'Renamed Chat' });
    assert.equal(aUpdate.status, 200);
    assert.equal(aUpdate.body.data.conversation.title, 'Renamed Chat');

    const aDelete = await request(app)
      .delete(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(aDelete.status, 200);
  });

  it('persists and updates user settings and clears stale model on provider switch', async () => {
    const userRes = await registerUser('Settings User', 'settings@example.com', 'password123');
    const token = userRes.body.data.token;

    const initial = await request(app)
      .get('/api/settings')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(initial.status, 200);
    assert.equal(initial.body.data.settings.selectedProvider, 'openrouter');

    const updated = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ selectedProvider: 'openai', selectedModel: 'gpt-4o', theme: 'light' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.settings.selectedProvider, 'openai');
    assert.equal(updated.body.data.settings.selectedModel, 'gpt-4o');
    assert.equal(updated.body.data.settings.theme, 'light');

    const switchedProvider = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ selectedProvider: 'nvidia' });
    assert.equal(switchedProvider.status, 200);
    assert.equal(switchedProvider.body.data.settings.selectedProvider, 'nvidia');
    assert.equal(switchedProvider.body.data.settings.selectedModel, '');
  });

  it('discovers models, computes suggestions, sends chat completions, and handles provider errors', async () => {
    const userRes = await registerUser('Chat User', 'chat@example.com', 'password123');
    const token = userRes.body.data.token;

    mock.method(axios, 'get', async () => ({
      data: {
        data: [
          {
            id: 'openai/gpt-4o-mini',
            name: 'GPT-4o Mini',
            description: 'Fast compact general model',
            context_length: 128000,
            pricing: { prompt: '0.00000015', completion: '0.0000006' },
          },
          {
            id: 'qwen/qwen-2.5-coder-32b',
            name: 'Qwen Coder',
            description: 'Coding model',
            context_length: 32768,
            pricing: { prompt: '0.0000002', completion: '0.0000002' },
          },
        ],
      },
    }));

    const modelsRes = await request(app)
      .get('/api/ai/models/openrouter?refresh=true')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(modelsRes.status, 200);
    assert.equal(modelsRes.body.data.count, 2);
    assert.equal(modelsRes.body.data.cached, false);

    const pagedModelsRes = await request(app)
      .get('/api/ai/models/openrouter?page=2&limit=1')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(pagedModelsRes.status, 200);
    assert.equal(pagedModelsRes.body.data.models.length, 1);
    assert.equal(pagedModelsRes.body.data.totalCount, 2);
    assert.deepEqual(pagedModelsRes.body.data.pagination, {
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });

    const suggestedRes = await request(app)
      .get('/api/ai/suggested/openrouter?category=coding')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(suggestedRes.status, 200);
    assert.equal(suggestedRes.body.data.suggestions.model.id, 'qwen/qwen-2.5-coder-32b');

    // Reject cross-provider / non-existent model when catalog is loaded
    const invalidModelChat = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        provider: 'openrouter',
        model: 'nonexistent/model',
        messages: [{ role: 'user', content: 'Hello' }],
      });
    assert.equal(invalidModelChat.status, 400);
    assert.equal(invalidModelChat.body.code, 'INVALID_MODEL');

    // Create conversation & send mocked completion
    const convRes = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        provider: 'openrouter',
        model: 'openai/gpt-4o-mini',
      });
    const convId = convRes.body.data.conversation._id;

    mock.method(OpenAI.Chat.Completions.prototype, 'create', async (payload) => {
      assert.equal(payload.model, 'openai/gpt-4o-mini');
      return {
        model: payload.model,
        choices: [{ message: { role: 'assistant', content: 'Hooks let you use state in function components.' } }],
        usage: { total_tokens: 42 },
      };
    });

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({
        provider: 'openrouter',
        model: 'openai/gpt-4o-mini',
        conversationId: convId,
        messages: [{ role: 'user', content: 'Explain React hooks' }],
      });
    assert.equal(chatRes.status, 200);
    assert.equal(
      chatRes.body.data.message.content,
      'Hooks let you use state in function components.'
    );

    const savedConv = await request(app)
      .get(`/api/conversations/${convId}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(savedConv.status, 200);
    assert.equal(savedConv.body.data.conversation.messages.length, 2);
    assert.equal(savedConv.body.data.conversation.title, 'Explain React hooks');

    // Missing API key error handling
    config.providerKeys.openai = '';
    const missingKeyRes = await request(app)
      .get('/api/ai/models/openai?refresh=true')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(missingKeyRes.status, 400);
    assert.equal(missingKeyRes.body.code, 'MISSING_API_KEY');
  });
});
