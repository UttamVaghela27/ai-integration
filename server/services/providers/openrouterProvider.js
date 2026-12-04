import { config } from '../../config/env.js';
import { createBaseProvider } from './baseProvider.js';

function parsePricePerMillion(rawPrice) {
  if (rawPrice === undefined || rawPrice === null || rawPrice === '') return null;
  const num = Number(rawPrice);
  if (!Number.isFinite(num) || num < 0) return null;
  // OpenRouter returns price per token in USD; convert to USD per 1M tokens
  return Number((num * 1_000_000).toFixed(4));
}

function extractOpenRouterCapabilities(m) {
  const caps = new Set(['chat']);
  const inputModalities = m.architecture?.input_modalities || [];
  const outputModalities = m.architecture?.output_modalities || [];
  const modality = String(m.architecture?.modality || '').toLowerCase();
  const text = `${m.id} ${m.name || ''} ${m.description || ''}`.toLowerCase();

  if (inputModalities.includes('image') || modality.includes('image')) {
    caps.add('vision');
  }
  if (outputModalities.includes('image')) {
    caps.add('image-output');
  }
  if (Array.isArray(m.supported_parameters) && m.supported_parameters.includes('tools')) {
    caps.add('tools');
  }
  if (Array.isArray(m.supported_parameters) && m.supported_parameters.includes('reasoning')) {
    caps.add('reasoning');
  }
  if (/\b(code|coder|coding|programming|codestral|starcoder|devstral)\b/.test(text)) {
    caps.add('code');
  }

  return Array.from(caps);
}

export function normalizeOpenRouterModels(rawList) {
  return rawList
    .filter((m) => m?.id)
    .map((m) => {
      const contextLength =
        typeof m.context_length === 'number'
          ? m.context_length
          : typeof m.top_provider?.context_length === 'number'
            ? m.top_provider.context_length
            : null;

      return {
        id: m.id,
        name: m.name || m.id,
        provider: 'openrouter',
        description: m.description || '',
        contextLength,
        inputPrice: parsePricePerMillion(m.pricing?.prompt),
        outputPrice: parsePricePerMillion(m.pricing?.completion),
        capabilities: extractOpenRouterCapabilities(m),
        supportsStreaming: true,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export const openrouterProvider = createBaseProvider({
  id: 'openrouter',
  name: 'OpenRouter',
  baseURL: 'https://openrouter.ai/api/v1',
  getApiKey: () => config.providerKeys.openrouter,
  getExtraHeaders: () => ({
    'HTTP-Referer': config.clientUrl,
    'X-Title': 'NexusAI Model Integration Platform',
  }),
  normalizeModels: normalizeOpenRouterModels,
});
