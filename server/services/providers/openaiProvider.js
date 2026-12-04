import { config } from '../../config/env.js';
import { createBaseProvider } from './baseProvider.js';

const NON_CHAT_PREFIXES = [
  'text-embedding',
  'embedding',
  'whisper',
  'tts-',
  'dall-e',
  'gpt-image',
  'omni-moderation',
  'text-moderation',
  'sora',
  'babbage',
  'davinci',
  'computer-use',
];

function isChatCapableOpenAIModel(id) {
  const lower = id.toLowerCase();
  if (NON_CHAT_PREFIXES.some((prefix) => lower.includes(prefix))) {
    return false;
  }
  return (
    lower.startsWith('gpt-') ||
    lower.startsWith('o1') ||
    lower.startsWith('o3') ||
    lower.startsWith('o4') ||
    lower.startsWith('chatgpt-')
  );
}

function inferOpenAICapabilities(id) {
  const lower = id.toLowerCase();
  const caps = ['chat'];
  if (/^(o1|o3|o4)/.test(lower) || lower.includes('reasoning')) {
    caps.push('reasoning');
  }
  if (lower.includes('codex') || lower.includes('gpt-4') || lower.includes('o3') || lower.includes('o4')) {
    caps.push('code');
  }
  if (lower.includes('4o') || lower.includes('4.1') || lower.includes('vision')) {
    caps.push('vision');
  }
  return caps;
}

export function normalizeOpenAIModels(rawList) {
  const chatModels = rawList.filter((m) => m?.id && isChatCapableOpenAIModel(m.id));
  const source = chatModels.length > 0 ? chatModels : rawList.filter((m) => m?.id);

  return source
    .map((m) => ({
      id: m.id,
      name: m.id,
      provider: 'openai',
      description: m.owned_by ? `Owned by ${m.owned_by}` : 'OpenAI language model',
      contextLength: null,
      inputPrice: null,
      outputPrice: null,
      capabilities: inferOpenAICapabilities(m.id),
      supportsStreaming: !/^o1(-mini|-preview)?$/.test(m.id),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export const openaiProvider = createBaseProvider({
  id: 'openai',
  name: 'OpenAI',
  baseURL: 'https://api.openai.com/v1',
  getApiKey: () => config.providerKeys.openai,
  normalizeModels: normalizeOpenAIModels,
});
