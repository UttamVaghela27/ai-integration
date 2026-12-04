import { Conversation } from '../models/Conversation.js';
import { getProviderInstance } from '../services/modelService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function assertOwnership(conversation, userId) {
  if (!conversation) {
    throw new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND');
  }
  if (conversation.user.toString() !== userId.toString()) {
    throw new AppError('You do not have permission to access this conversation.', 403, 'FORBIDDEN');
  }
}

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ user: req.user._id })
    .sort({ updatedAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: {
      conversations,
    },
  });
});

export const createConversation = asyncHandler(async (req, res) => {
  const { title, provider = 'openrouter', model = '', messages = [] } = req.body || {};

  getProviderInstance(provider);

  if (typeof model !== 'string' || !model.trim()) {
    throw new AppError('A valid model ID is required to create a conversation.', 400, 'VALIDATION_ERROR');
  }

  if (!Array.isArray(messages)) {
    throw new AppError('Messages must be an array.', 400, 'VALIDATION_ERROR');
  }

  const sanitizedMessages = messages
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({
      role: m.role,
      content: m.content.trim(),
      createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
    }));

  const conversation = await Conversation.create({
    user: req.user._id,
    title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'New Conversation',
    provider,
    model: model.trim(),
    messages: sanitizedMessages,
  });

  res.status(201).json({
    success: true,
    data: {
      conversation: conversation.toJSON(),
    },
  });
});

export const getConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  assertOwnership(conversation, req.user._id);

  res.status(200).json({
    success: true,
    data: {
      conversation: conversation.toJSON(),
    },
  });
});

export const updateConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  assertOwnership(conversation, req.user._id);

  const { title, provider, model, messages } = req.body || {};

  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      throw new AppError('Conversation title cannot be empty.', 400, 'VALIDATION_ERROR');
    }
    conversation.title = title.trim().slice(0, 120);
  }

  if (provider !== undefined) {
    getProviderInstance(provider);
    conversation.provider = provider;
  }

  if (model !== undefined) {
    if (typeof model !== 'string' || !model.trim()) {
      throw new AppError('Model ID cannot be empty.', 400, 'VALIDATION_ERROR');
    }
    conversation.model = model.trim();
  }

  if (messages !== undefined) {
    if (!Array.isArray(messages)) {
      throw new AppError('Messages must be an array.', 400, 'VALIDATION_ERROR');
    }
    conversation.messages = messages
      .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
      .map((m) => ({
        role: m.role,
        content: m.content.trim(),
        createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
      }));
  }

  await conversation.save();

  res.status(200).json({
    success: true,
    data: {
      conversation: conversation.toJSON(),
    },
  });
});

export const deleteConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  assertOwnership(conversation, req.user._id);

  await conversation.deleteOne();

  res.status(200).json({
    success: true,
    data: {
      deletedId: req.params.id,
    },
  });
});
