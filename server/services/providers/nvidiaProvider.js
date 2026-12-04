import { config } from '../../config/env.js';
import { createBaseProvider } from './baseProvider.js';

const NON_CHAT_PATTERNS = [
  /embed/i,
  /rerank/i,
  /whisper/i,
  /parakeet/i,
  /riva/i,
  /tts/i,
  /stable-diffusion/i,
  /sdxl/i,
  /flux/i,
  /edify/i,
  /corrdiff/i,
  /fourcastnet/i,
  /openfold/i,
  /alphafold/i,
  /molmim/i,
  /diffdock/i,
  /esmfold/i,
];

function formatNvidiaModelName(id) {
  const parts = id.split('/');
  const rawName = parts.length > 1 ? parts.slice(1).join('/') : id;
  return rawName
    .split('-')
    .map((word) => (word.length <= 3 && /\d/.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function inferNvidiaCapabilities(id) {
  const lower = id.toLowerCase();
  const caps = ['chat'];
  if (lower.includes('coder') || lower.includes('code') || lower.includes('codestral') || lower.includes('starcoder')) {
    caps.push('code');
  }
  if (lower.includes('nemotron') || lower.includes('r1') || lower.includes('thinking') || lower.includes('reasoning')) {
    caps.push('reasoning');
  }
  if (lower.includes('vision') || lower.includes('vl') || lower.includes('neva')) {
    caps.push('vision');
  }
  return caps;
}

export function normalizeNvidiaModels(rawList) {
  const filtered = rawList.filter(
    (m) => m?.id && !NON_CHAT_PATTERNS.some((pattern) => pattern.test(m.id))
  );
  const source = filtered.length > 0 ? filtered : rawList.filter((m) => m?.id);

  return source
    .map((m) => ({
      id: m.id,
      name: formatNvidiaModelName(m.id),
      provider: 'nvidia',
      description: m.owned_by ? `NVIDIA NIM (${m.owned_by})` : 'NVIDIA NIM hosted model',
      contextLength: typeof m.context_length === 'number' ? m.context_length : null,
      inputPrice: null,
      outputPrice: null,
      capabilities: inferNvidiaCapabilities(m.id),
      supportsStreaming: true,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export const nvidiaProvider = createBaseProvider({
  id: 'nvidia',
  name: 'NVIDIA NIM',
  baseURL: 'https://integrate.api.nvidia.com/v1',
  getApiKey: () => config.providerKeys.nvidia,
  normalizeModels: normalizeNvidiaModels,
});
