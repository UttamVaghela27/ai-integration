import {
  getModelsForProvider,
  getProviderInstance,
  getCachedModels,
  listProviders,
  recommendModels,
} from './modelService.js';
import { AppError } from '../utils/AppError.js';

export function getProviders() {
  return listProviders();
}

export async function discoverModels(providerId, { refresh = false } = {}) {
  return getModelsForProvider(providerId, { refresh });
}

export async function getSuggestedForProvider(providerId, { category = 'all', refresh = false } = {}) {
  const { models, fetchedAt, cached } = await getModelsForProvider(providerId, { refresh });
  if (!models.length) {
    throw new AppError(
      `No models were returned by provider "${providerId}".`,
      404,
      'EMPTY_MODEL_LIST'
    );
  }

  const suggestions = recommendModels(models, category);
  return {
    provider: providerId,
    category,
    suggestions,
    fetchedAt,
    cached,
  };
}

export function validateChatInput({ provider, model, messages }) {
  if (!provider || typeof provider !== 'string') {
    throw new AppError('AI provider is required.', 400, 'VALIDATION_ERROR');
  }
  getProviderInstance(provider);

  if (!model || typeof model !== 'string' || !model.trim()) {
    throw new AppError('A valid AI model ID must be selected.', 400, 'VALIDATION_ERROR');
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw new AppError('At least one chat message is required.', 400, 'VALIDATION_ERROR');
  }

  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') {
      throw new AppError('Each message must be an object with role and content.', 400, 'VALIDATION_ERROR');
    }
    if (!['user', 'assistant', 'system'].includes(msg.role)) {
      throw new AppError(
        `Invalid message role "${msg.role}". Must be user, assistant, or system.`,
        400,
        'VALIDATION_ERROR'
      );
    }
    if (typeof msg.content !== 'string' || !msg.content.trim()) {
      throw new AppError('Message content must be a non-empty string.', 400, 'VALIDATION_ERROR');
    }
  }
}

export async function sendChatCompletion({
  provider: providerId,
  model,
  messages,
  stream = false,
  onChunk,
  signal,
  temperature,
}) {
  validateChatInput({ provider: providerId, model, messages });
  const provider = getProviderInstance(providerId);
  const trimmedModel = model.trim();

  // Prevent cross-provider model selection if cached catalog exists for this provider
  const cached = getCachedModels(provider.id);
  if (cached && cached.models.length > 0) {
    const existsInProvider = cached.models.some((m) => m.id === trimmedModel);
    if (!existsInProvider) {
      throw new AppError(
        `Model "${trimmedModel}" is not in the discovered catalog for ${provider.name}. Refresh models or select a valid ${provider.name} model.`,
        400,
        'INVALID_MODEL'
      );
    }
  }

  return provider.sendChat({
    model: trimmedModel,
    messages,
    stream,
    onChunk,
    signal,
    temperature,
  });
}
