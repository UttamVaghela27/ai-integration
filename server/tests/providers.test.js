import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { config } from '../config/env.js';
import { normalizeOpenAIModels } from '../services/providers/openaiProvider.js';
import { normalizeNvidiaModels } from '../services/providers/nvidiaProvider.js';
import { normalizeOpenRouterModels } from '../services/providers/openrouterProvider.js';
import { mapProviderError } from '../services/providers/baseProvider.js';
import {
  clearModelCache,
  getModelsForProvider,
  getProviderInstance,
  listProviders,
  recommendModels,
} from '../services/modelService.js';
import { validateChatInput } from '../services/aiService.js';

describe('Provider Configuration & Normalization', () => {
  const originalKeys = { ...config.providerKeys };

  beforeEach(() => {
    clearModelCache();
    config.providerKeys.openai = 'test-openai-key';
    config.providerKeys.nvidia = 'test-nvidia-key';
    config.providerKeys.openrouter = 'test-openrouter-key';
  });

  afterEach(() => {
    mock.restoreAll();
    Object.assign(config.providerKeys, originalKeys);
  });

  it('lists all three supported providers with metadata', () => {
    const providers = listProviders();
    assert.equal(providers.length, 3);
    assert.deepEqual(
      providers.map((p) => p.id),
      ['openai', 'nvidia', 'openrouter']
    );
    assert.equal(providers[0].baseURL, 'https://api.openai.com/v1');
    assert.equal(providers[1].baseURL, 'https://integrate.api.nvidia.com/v1');
    assert.equal(providers[2].baseURL, 'https://openrouter.ai/api/v1');
  });

  it('rejects unsupported providers with 400 AppError', () => {
    assert.throws(() => getProviderInstance('anthropic'), {
      statusCode: 400,
      code: 'UNSUPPORTED_PROVIDER',
    });
  });

  it('normalizes OpenAI models and filters non-chat utility models', () => {
    const raw = [
      { id: 'gpt-4o', owned_by: 'openai' },
      { id: 'gpt-4o-mini', owned_by: 'openai' },
      { id: 'text-embedding-3-small', owned_by: 'openai' },
      { id: 'whisper-1', owned_by: 'openai' },
    ];
    const normalized = normalizeOpenAIModels(raw);
    assert.equal(normalized.length, 2);
    assert.equal(normalized[0].provider, 'openai');
    assert.ok(normalized.some((m) => m.id === 'gpt-4o' && m.capabilities.includes('vision')));
    assert.ok(!normalized.some((m) => m.id === 'text-embedding-3-small'));
  });

  it('normalizes NVIDIA NIM models and formats readable names', () => {
    const raw = [
      { id: 'meta/llama-3.1-8b-instruct', owned_by: 'meta' },
      { id: 'nvidia/nv-embedqa-e5-v5', owned_by: 'nvidia' },
      { id: 'qwen/qwen2.5-coder-32b-instruct', owned_by: 'qwen' },
    ];
    const normalized = normalizeNvidiaModels(raw);
    assert.equal(normalized.length, 2);
    const coder = normalized.find((m) => m.id === 'qwen/qwen2.5-coder-32b-instruct');
    assert.ok(coder);
    assert.equal(coder.provider, 'nvidia');
    assert.ok(coder.capabilities.includes('code'));
  });

  it('normalizes OpenRouter models with pricing per 1M tokens and context length', () => {
    const raw = [
      {
        id: 'anthropic/claude-3.5-sonnet',
        name: 'Claude 3.5 Sonnet',
        description: 'Strong coding and reasoning model',
        context_length: 200000,
        pricing: { prompt: '0.000003', completion: '0.000015' },
        architecture: { input_modalities: ['text', 'image'] },
        supported_parameters: ['tools', 'stream'],
      },
      {
        id: 'meta-llama/llama-3.1-8b-instruct:free',
        name: '',
        description: 'Fast free model',
        context_length: 131072,
        pricing: { prompt: '0', completion: '0' },
      },
    ];
    const normalized = normalizeOpenRouterModels(raw);
    assert.equal(normalized.length, 2);
    const claude = normalized.find((m) => m.id === 'anthropic/claude-3.5-sonnet');
    assert.equal(claude.inputPrice, 3);
    assert.equal(claude.outputPrice, 15);
    assert.equal(claude.contextLength, 200000);
    assert.ok(claude.capabilities.includes('vision'));
    assert.ok(claude.capabilities.includes('tools'));
    assert.ok(claude.capabilities.includes('code'));

    const freeModel = normalized.find((m) => m.id.includes(':free'));
    assert.equal(freeModel.name, freeModel.id);
    assert.equal(freeModel.inputPrice, 0);
  });

  it('fetches, deduplicates, caches, and manually refreshes models via mocked provider HTTP', async () => {
    let callCount = 0;
    mock.method(axios, 'get', async () => {
      callCount += 1;
      return {
        data: {
          data: [
            { id: 'gpt-4o', owned_by: 'openai' },
            { id: 'gpt-4o', owned_by: 'openai' },
            { id: 'gpt-4o-mini', owned_by: 'openai' },
          ],
        },
      };
    });

    const first = await getModelsForProvider('openai');
    assert.equal(first.cached, false);
    assert.equal(first.models.length, 2);
    assert.equal(callCount, 1);

    const second = await getModelsForProvider('openai');
    assert.equal(second.cached, true);
    assert.equal(callCount, 1);

    const refreshed = await getModelsForProvider('openai', { refresh: true });
    assert.equal(refreshed.cached, false);
    assert.equal(callCount, 2);
  });

  it('throws MISSING_API_KEY when provider key is empty', async () => {
    config.providerKeys.nvidia = '';
    await assert.rejects(() => getModelsForProvider('nvidia'), {
      statusCode: 400,
      code: 'MISSING_API_KEY',
    });
  });

  it('maps provider errors accurately without leaking secrets', () => {
    const authErr = mapProviderError({ response: { status: 401 } }, 'OpenAI');
    assert.equal(authErr.statusCode, 401);
    assert.equal(authErr.code, 'INVALID_API_KEY');

    const rateErr = mapProviderError({ response: { status: 429 } }, 'OpenRouter');
    assert.equal(rateErr.statusCode, 429);
    assert.equal(rateErr.code, 'RATE_LIMIT_EXCEEDED');

    const timeoutErr = mapProviderError({ code: 'ECONNABORTED', message: 'timeout' }, 'NVIDIA NIM');
    assert.equal(timeoutErr.statusCode, 504);
    assert.equal(timeoutErr.code, 'PROVIDER_TIMEOUT');
  });

  it('selects appropriate suggested models across all five categories', () => {
    const models = [
      {
        id: 'openai/gpt-4o',
        name: 'GPT-4o',
        provider: 'openrouter',
        description: 'Versatile multimodal flagship',
        contextLength: 128000,
        inputPrice: 2.5,
        outputPrice: 10,
        capabilities: ['chat', 'tools', 'vision'],
      },
      {
        id: 'qwen/qwen-2.5-coder-32b',
        name: 'Qwen 2.5 Coder 32B',
        provider: 'openrouter',
        description: 'Specialized coding assistant',
        contextLength: 32768,
        inputPrice: 0.2,
        outputPrice: 0.2,
        capabilities: ['chat', 'code'],
      },
      {
        id: 'google/gemini-2.0-flash-lite',
        name: 'Gemini 2.0 Flash Lite',
        provider: 'openrouter',
        description: 'Lightweight model',
        contextLength: 1000000,
        inputPrice: 0.05,
        outputPrice: 0.1,
        capabilities: ['chat'],
      },
    ];

    const all = recommendModels(models, 'all');
    assert.equal(all.length, 5);

    const coding = all.find((s) => s.category === 'coding');
    assert.equal(coding.model.id, 'qwen/qwen-2.5-coder-32b');

    const cost = all.find((s) => s.category === 'cost_effective');
    assert.equal(cost.model.id, 'google/gemini-2.0-flash-lite');

    const longCtx = all.find((s) => s.category === 'long_context');
    assert.equal(longCtx.model.id, 'google/gemini-2.0-flash-lite');
    assert.match(longCtx.reason, /1,000,000/);

    const fast = all.find((s) => s.category === 'fast');
    assert.equal(fast.isHeuristic, true);
  });

  it('validates chat request payloads', () => {
    assert.throws(() => validateChatInput({ provider: 'openai', model: '', messages: [] }), {
      statusCode: 400,
    });
    assert.throws(
      () =>
        validateChatInput({
          provider: 'openai',
          model: 'gpt-4o',
          messages: [{ role: 'invalid', content: 'hi' }],
        }),
      { statusCode: 400 }
    );
    assert.doesNotThrow(() =>
      validateChatInput({
        provider: 'openai',
        model: 'gpt-4o',
        messages: [{ role: 'user', content: 'Hello' }],
      })
    );
  });
});
