import { Conversation } from '../models/Conversation.js';
import {
  discoverModels,
  getProviders,
  getSuggestedForProvider,
  sendChatCompletion,
  validateChatInput,
} from '../services/aiService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listAiProviders = asyncHandler(async (_req, res) => {
  const providers = getProviders();
  res.status(200).json({
    success: true,
    data: {
      providers,
    },
  });
});

export const getProviderModels = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  const refresh = req.query.refresh === 'true' || req.query.refresh === '1';

  const result = await discoverModels(provider, { refresh });
  let models = result.models;
  let pagination = null;

  if (req.query.page !== undefined || req.query.limit !== undefined) {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const total = result.models.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    models = result.models.slice(start, start + limit);
    pagination = { page: safePage, limit, total, totalPages };
  }

  res.status(200).json({
    success: true,
    data: {
      provider: result.provider,
      models,
      count: models.length,
      totalCount: result.models.length,
      ...(pagination ? { pagination } : {}),
      cached: result.cached,
      fetchedAt: result.fetchedAt,
    },
  });
});

export const getSuggestedModels = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  const category = typeof req.query.category === 'string' ? req.query.category : 'all';
  const refresh = req.query.refresh === 'true' || req.query.refresh === '1';

  const result = await getSuggestedForProvider(provider, { category, refresh });

  res.status(200).json({
    success: true,
    data: result,
  });
});

async function resolveConversationForChat(conversationId, userId) {
  if (!conversationId) return null;
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
  if (conversation.user.toString() !== userId.toString()) {
    throw new AppError('You are not authorized to access this conversation.', 403, 'FORBIDDEN');
  }
  return conversation;
}

export const chatWithModel = asyncHandler(async (req, res) => {
  const { provider, model, messages, stream = false, conversationId, temperature } = req.body || {};

  validateChatInput({ provider, model, messages });
  const conversation = await resolveConversationForChat(conversationId, req.user._id);

  if (!stream) {
    const result = await sendChatCompletion({
      provider,
      model,
      messages,
      stream: false,
      temperature,
    });

    if (conversation) {
      const latestUserMessage = [...messages].reverse().find((m) => m.role === 'user');
      if (latestUserMessage) {
        conversation.messages.push({
          role: 'user',
          content: latestUserMessage.content,
          createdAt: new Date(),
        });
      }
      conversation.messages.push({
        role: 'assistant',
        content: result.content,
        createdAt: new Date(),
      });
      conversation.provider = provider;
      conversation.model = result.model || model;
      if (conversation.title === 'New Conversation' && latestUserMessage) {
        conversation.title = latestUserMessage.content.slice(0, 60).trim() || 'New Conversation';
      }
      await conversation.save();
    }

    return res.status(200).json({
      success: true,
      data: {
        provider: result.provider,
        model: result.model,
        message: {
          role: 'assistant',
          content: result.content,
        },
        usage: result.usage || null,
        conversationId: conversation?._id || null,
      },
    });
  }

  // Streaming SSE mode: defer header flushing until first chunk so pre-stream errors return proper JSON status codes
  const abortController = new AbortController();
  let headersSent = false;
  let clientClosed = false;

  req.on('close', () => {
    clientClosed = true;
    abortController.abort();
  });

  const ensureSSEHeaders = () => {
    if (headersSent) return;
    headersSent = true;
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
  };

  try {
    const result = await sendChatCompletion({
      provider,
      model,
      messages,
      stream: true,
      signal: abortController.signal,
      temperature,
      onChunk: (chunk) => {
        if (clientClosed) return;
        ensureSSEHeaders();
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`);
      },
    });

    if (conversation) {
      const latestUserMessage = [...messages].reverse().find((m) => m.role === 'user');
      if (latestUserMessage) {
        conversation.messages.push({
          role: 'user',
          content: latestUserMessage.content,
          createdAt: new Date(),
        });
      }
      conversation.messages.push({
        role: 'assistant',
        content: result.content,
        createdAt: new Date(),
      });
      conversation.provider = provider;
      conversation.model = result.model || model;
      if (conversation.title === 'New Conversation' && latestUserMessage) {
        conversation.title = latestUserMessage.content.slice(0, 60).trim() || 'New Conversation';
      }
      await conversation.save();
    }

    if (!clientClosed) {
      ensureSSEHeaders();
      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          provider: result.provider,
          model: result.model,
          content: result.content,
          streamed: result.streamed,
          conversationId: conversation?._id || null,
        })}\n\n`
      );
      res.end();
    }
  } catch (err) {
    if (clientClosed) {
      return res.end();
    }
    if (headersSent) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          message: err.message || 'Streaming error occurred.',
          code: err.code || 'STREAM_ERROR',
        })}\n\n`
      );
      return res.end();
    }
    throw err;
  }
});
