import { openaiProvider } from './providers/openaiProvider.js';
import { nvidiaProvider } from './providers/nvidiaProvider.js';
import { openrouterProvider } from './providers/openrouterProvider.js';
import { AppError } from '../utils/AppError.js';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export const PROVIDERS = {
  openai: openaiProvider,
  nvidia: nvidiaProvider,
  openrouter: openrouterProvider,
};

export const PROVIDER_METADATA = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseURL: 'https://api.openai.com/v1',
    description: 'GPT and reasoning models directly via OpenAI API',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    baseURL: 'https://integrate.api.nvidia.com/v1',
    description: 'Hosted foundation and enterprise models on build.nvidia.com',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseURL: 'https://openrouter.ai/api/v1',
    description: 'Unified gateway to 200+ models with pricing and context metadata',
  },
];

// Map<providerId, { models: Array, fetchedAt: number }>
const modelCache = new Map();

export function getProviderInstance(providerId) {
  const key = String(providerId || '').toLowerCase().trim();
  const provider = PROVIDERS[key];
  if (!provider) {
    throw new AppError(
      `Unsupported AI provider "${providerId}". Supported providers: openai, nvidia, openrouter.`,
      400,
      'UNSUPPORTED_PROVIDER'
    );
  }
  return provider;
}

export function listProviders() {
  return PROVIDER_METADATA.map((meta) => ({
    ...meta,
    configured: PROVIDERS[meta.id].isConfigured(),
    cachedModelCount: modelCache.get(meta.id)?.models?.length ?? null,
    lastFetchedAt: modelCache.get(meta.id)?.fetchedAt
      ? new Date(modelCache.get(meta.id).fetchedAt).toISOString()
      : null,
  }));
}

export function clearModelCache(providerId) {
  if (providerId) {
    modelCache.delete(providerId);
  } else {
    modelCache.clear();
  }
}

export function getCachedModels(providerId) {
  const entry = modelCache.get(providerId);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > CACHE_TTL_MS) {
    return null;
  }
  return entry;
}

export async function getModelsForProvider(providerId, { refresh = false } = {}) {
  const provider = getProviderInstance(providerId);

  if (!refresh) {
    const cached = getCachedModels(provider.id);
    if (cached) {
      return {
        provider: provider.id,
        models: cached.models,
        cached: true,
        fetchedAt: new Date(cached.fetchedAt).toISOString(),
      };
    }
  }

  const models = await provider.fetchModels();
  const fetchedAt = Date.now();
  modelCache.set(provider.id, { models, fetchedAt });

  return {
    provider: provider.id,
    models,
    cached: false,
    fetchedAt: new Date(fetchedAt).toISOString(),
  };
}

export const SUGGESTION_CATEGORIES = [
  { id: 'general', label: 'General purpose' },
  { id: 'coding', label: 'Coding' },
  { id: 'fast', label: 'Fast response' },
  { id: 'cost_effective', label: 'Cost-effective' },
  { id: 'long_context', label: 'Long context' },
];

const COMPACT_REGEX = /\b(mini|nano|flash|lite|turbo|instant|haiku|small|8b|7b|4b|3b|2b|1b)\b/i;
const CODING_REGEX = /\b(code|coder|codestral|coding|programming|starcoder|devstral)\b/i;

function pickGeneralModel(models) {
  const scored = models.map((m) => {
    const text = `${m.id} ${m.name} ${m.description}`.toLowerCase();
    let score = 0;
    const signals = [];

    if (m.capabilities?.includes('tools')) {
      score += 3;
      signals.push('tool support');
    }
    if (m.capabilities?.includes('vision')) {
      score += 1;
      signals.push('multimodal input');
    }
    if (m.contextLength && m.contextLength >= 32000) {
      score += 2;
      signals.push(`${m.contextLength.toLocaleString('en-US')} context`);
    }
    if (/\b(gpt-4o|gpt-4\.1|llama-3\.3|llama-3\.1-70b|nemotron|claude|gemini)\b/i.test(text) && !COMPACT_REGEX.test(text)) {
      score += 3;
      signals.push('general-purpose flagship series');
    }
    if (/preview|audio|realtime|search/i.test(text)) {
      score -= 2;
    }

    return { model: m, score, signals };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  const hasSignals = top.score > 0 && top.signals.length > 0;

  return {
    category: 'general',
    categoryLabel: 'General purpose',
    model: top.model,
    reason: hasSignals
      ? `Recommended for general chat based on ${top.signals.join(', ')}.`
      : 'Fallback recommendation: first available verified chat model from this provider.',
    isFallback: !hasSignals,
    isHeuristic: false,
  };
}

function pickCodingModel(models) {
  const withCodeCap = models.filter((m) => m.capabilities?.includes('code'));
  const withCodeText = models.filter((m) =>
    CODING_REGEX.test(`${m.id} ${m.name} ${m.description}`)
  );

  if (withCodeText.length > 0) {
    // Prefer dedicated coding models first
    const chosen = withCodeText[0];
    return {
      category: 'coding',
      categoryLabel: 'Coding',
      model: chosen,
      reason: 'Matched verified coding metadata/description in the provider model catalog.',
      isFallback: false,
      isHeuristic: false,
    };
  }

  if (withCodeCap.length > 0) {
    const chosen = withCodeCap[0];
    return {
      category: 'coding',
      categoryLabel: 'Coding',
      model: chosen,
      reason: 'Selected based on code-capable model series metadata.',
      isFallback: false,
      isHeuristic: false,
    };
  }

  const reasoningModel = models.find((m) => m.capabilities?.includes('reasoning'));
  if (reasoningModel) {
    return {
      category: 'coding',
      categoryLabel: 'Coding',
      model: reasoningModel,
      reason: 'No dedicated coding model metadata found; selected reasoning-capable model as fallback.',
      isFallback: true,
      isHeuristic: true,
    };
  }

  return {
    category: 'coding',
    categoryLabel: 'Coding',
    model: models[0],
    reason: 'Fallback: no coding-specific metadata exposed; selected first available model.',
    isFallback: true,
    isHeuristic: false,
  };
}

function pickFastModel(models) {
  const fastMatches = models.filter((m) =>
    COMPACT_REGEX.test(`${m.id} ${m.name} ${m.description}`)
  );

  if (fastMatches.length > 0) {
    return {
      category: 'fast',
      categoryLabel: 'Fast response',
      model: fastMatches[0],
      reason:
        'Heuristic: provider API does not expose latency benchmarks; selected compact/lightweight model variant.',
      isFallback: false,
      isHeuristic: true,
    };
  }

  return {
    category: 'fast',
    categoryLabel: 'Fast response',
    model: models[0],
    reason:
      'Fallback: provider API does not expose latency metadata and no compact variant matched; selected first available model.',
    isFallback: true,
    isHeuristic: true,
  };
}

function pickCostEffectiveModel(models) {
  const priced = models.filter(
    (m) => typeof m.inputPrice === 'number' && typeof m.outputPrice === 'number'
  );

  if (priced.length > 0) {
    const sorted = [...priced].sort((a, b) => {
      const totalA = a.inputPrice + a.outputPrice;
      const totalB = b.inputPrice + b.outputPrice;
      if (totalA !== totalB) return totalA - totalB;
      return (b.contextLength || 0) - (a.contextLength || 0);
    });

    const chosen = sorted[0];
    const isFree = chosen.inputPrice === 0 && chosen.outputPrice === 0;
    return {
      category: 'cost_effective',
      categoryLabel: 'Cost-effective',
      model: chosen,
      reason: isFree
        ? 'Lowest verified pricing: $0.00 / 1M tokens (free tier) from provider pricing metadata.'
        : `Lowest verified pricing: $${chosen.inputPrice} input / $${chosen.outputPrice} output per 1M tokens.`,
      isFallback: false,
      isHeuristic: false,
    };
  }

  const compactMatches = models.filter((m) =>
    COMPACT_REGEX.test(`${m.id} ${m.name}`)
  );

  if (compactMatches.length > 0) {
    return {
      category: 'cost_effective',
      categoryLabel: 'Cost-effective',
      model: compactMatches[0],
      reason:
        'Heuristic: pricing metadata is not returned by this provider API; selected compact/mini variant.',
      isFallback: false,
      isHeuristic: true,
    };
  }

  return {
    category: 'cost_effective',
    categoryLabel: 'Cost-effective',
    model: models[0],
    reason:
      'Fallback: pricing metadata unavailable from provider API; selected first available model.',
    isFallback: true,
    isHeuristic: true,
  };
}

function pickLongContextModel(models) {
  const withContext = models.filter((m) => typeof m.contextLength === 'number' && m.contextLength > 0);

  if (withContext.length > 0) {
    const sorted = [...withContext].sort((a, b) => b.contextLength - a.contextLength);
    const chosen = sorted[0];
    return {
      category: 'long_context',
      categoryLabel: 'Long context',
      model: chosen,
      reason: `Largest verified context window in catalog: ${chosen.contextLength.toLocaleString('en-US')} tokens.`,
      isFallback: false,
      isHeuristic: false,
    };
  }

  const longHint = models.find((m) => /128k|200k|1m|long|4\.1|gemini/i.test(`${m.id} ${m.name}`));
  if (longHint) {
    return {
      category: 'long_context',
      categoryLabel: 'Long context',
      model: longHint,
      reason:
        'Heuristic: exact context window metadata not exposed by provider API; selected model series associated with extended context.',
      isFallback: false,
      isHeuristic: true,
    };
  }

  return {
    category: 'long_context',
    categoryLabel: 'Long context',
    model: models[0],
    reason:
      'Fallback: context window metadata unavailable from provider API; selected first available model.',
    isFallback: true,
    isHeuristic: true,
  };
}

export function recommendModels(models, category = 'all') {
  if (!Array.isArray(models) || models.length === 0) {
    return category === 'all' ? [] : null;
  }

  const pickers = {
    general: pickGeneralModel,
    coding: pickCodingModel,
    fast: pickFastModel,
    cost_effective: pickCostEffectiveModel,
    long_context: pickLongContextModel,
  };

  if (category === 'all') {
    return Object.values(pickers).map((fn) => fn(models));
  }

  const picker = pickers[category];
  if (!picker) {
    throw new AppError(
      `Unsupported suggestion category "${category}". Valid categories: ${Object.keys(pickers).join(', ')}, all.`,
      400,
      'INVALID_CATEGORY'
    );
  }

  return picker(models);
}
