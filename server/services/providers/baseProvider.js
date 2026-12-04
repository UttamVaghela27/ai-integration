import axios from 'axios';
import OpenAI from 'openai';
import { AppError } from '../../utils/AppError.js';

const DEFAULT_TIMEOUT_MS = 30000;

export function mapProviderError(error, providerLabel) {
  if (error instanceof AppError) {
    return error;
  }

  const status = error?.status || error?.response?.status;
  const rawMessage =
    error?.error?.message ||
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    'Provider request failed.';

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT' || /timeout/i.test(rawMessage)) {
    return new AppError(
      `${providerLabel} request timed out. Please try again.`,
      504,
      'PROVIDER_TIMEOUT'
    );
  }

  if (error?.code === 'ENOTFOUND' || error?.code === 'ECONNREFUSED') {
    return new AppError(
      `${providerLabel} is currently unreachable. Please check your network or try again later.`,
      503,
      'PROVIDER_UNAVAILABLE'
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      `Invalid or unauthorized ${providerLabel} API key. Check your server .env configuration.`,
      401,
      'INVALID_API_KEY'
    );
  }

  if (status === 402) {
    return new AppError(
      `${providerLabel} account or API key has insufficient credits for this model's max token reservation. Select a ":free" or lower-cost model, or increase your key limit.`,
      402,
      'INSUFFICIENT_CREDITS'
    );
  }

  if (status === 429) {
    return new AppError(
      `${providerLabel} rate limit exceeded. Please wait a moment and try again.`,
      429,
      'RATE_LIMIT_EXCEEDED'
    );
  }

  if (status === 404 || /model.*not.*found|does not exist|invalid model/i.test(rawMessage)) {
    return new AppError(
      `Selected model is invalid or unavailable on ${providerLabel}. Try refreshing models.`,
      400,
      'INVALID_MODEL'
    );
  }

  if (status === 400 || status === 422) {
    return new AppError(
      `${providerLabel} rejected the request: ${sanitizeProviderMessage(rawMessage)}`,
      400,
      'PROVIDER_BAD_REQUEST'
    );
  }

  if (status >= 500) {
    return new AppError(
      `${providerLabel} service is temporarily unavailable (${status}).`,
      503,
      'PROVIDER_UNAVAILABLE'
    );
  }

  return new AppError(
    `${providerLabel} error: ${sanitizeProviderMessage(rawMessage)}`,
    502,
    'PROVIDER_ERROR'
  );
}

function sanitizeProviderMessage(message) {
  if (!message || typeof message !== 'string') return 'Unknown provider error';
  // Ensure no accidental bearer tokens or sk- keys are echoed back
  return message
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9\-_]{10,}|nvapi-[A-Za-z0-9\-_]{10,}|sk-or-[A-Za-z0-9\-_]{10,})\b/g, '[REDACTED]')
    .slice(0, 300);
}

export function createBaseProvider({
  id,
  name,
  baseURL,
  getApiKey,
  getExtraHeaders = () => ({}),
  normalizeModels,
}) {
  function requireApiKey() {
    const apiKey = getApiKey();
    if (!apiKey) {
      throw new AppError(
        `${name} API key is not configured on the server. Add it to server/.env to use ${name}.`,
        400,
        'MISSING_API_KEY'
      );
    }
    return apiKey;
  }

  function createSdkClient(apiKey) {
    return new OpenAI({
      apiKey,
      baseURL,
      defaultHeaders: getExtraHeaders(),
      timeout: DEFAULT_TIMEOUT_MS,
      maxRetries: 1,
    });
  }

  async function fetchModels() {
    const apiKey = requireApiKey();
    try {
      const response = await axios.get(`${baseURL}/models`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...getExtraHeaders(),
        },
        timeout: DEFAULT_TIMEOUT_MS,
      });

      const rawList = Array.isArray(response.data?.data)
        ? response.data.data
        : Array.isArray(response.data)
          ? response.data
          : [];

      const normalized = normalizeModels(rawList);
      const deduped = [];
      const seen = new Set();

      for (const item of normalized) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        deduped.push(item);
      }

      return deduped;
    } catch (error) {
      throw mapProviderError(error, name);
    }
  }

  async function sendChat({ model, messages, stream = false, onChunk, signal, temperature }) {
    const apiKey = requireApiKey();
    const client = createSdkClient(apiKey);

    const payload = {
      model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      ...(id === 'openrouter' ? { max_tokens: 2048 } : {}),
      ...(typeof temperature === 'number' ? { temperature } : {}),
    };

    if (stream && typeof onChunk === 'function') {
      try {
        const streamResponse = await client.chat.completions.create(
          { ...payload, stream: true },
          signal ? { signal } : undefined
        );

        let fullContent = '';
        let resolvedModel = model;

        for await (const chunk of streamResponse) {
          if (chunk?.model) resolvedModel = chunk.model;
          const delta = chunk?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullContent += delta;
            onChunk(delta);
          }
        }

        if (!fullContent.trim()) {
          throw new AppError(
            `${name} returned an empty response for model "${model}".`,
            502,
            'EMPTY_RESPONSE'
          );
        }

        return {
          provider: id,
          model: resolvedModel,
          content: fullContent,
          streamed: true,
        };
      } catch (error) {
        if (error?.name === 'AbortError' || signal?.aborted) {
          throw new AppError('Generation stopped by user.', 499, 'GENERATION_ABORTED');
        }
        const status = error?.status || error?.response?.status;
        const msg = String(error?.message || '');
        const isStreamingUnsupported =
          status === 400 && /stream/i.test(msg);

        if (!isStreamingUnsupported) {
          throw mapProviderError(error, name);
        }
        // Graceful fallback to non-streaming completion if model/provider rejects streaming
      }
    }

    try {
      const completion = await client.chat.completions.create(
        { ...payload, stream: false },
        signal ? { signal } : undefined
      );

      const content = completion?.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || !content.trim()) {
        throw new AppError(
          `${name} returned an empty response for model "${model}".`,
          502,
          'EMPTY_RESPONSE'
        );
      }

      if (typeof onChunk === 'function') {
        onChunk(content);
      }

      return {
        provider: id,
        model: completion?.model || model,
        content,
        usage: completion?.usage || null,
        streamed: false,
      };
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) {
        throw new AppError('Generation stopped by user.', 499, 'GENERATION_ABORTED');
      }
      throw mapProviderError(error, name);
    }
  }

  return {
    id,
    name,
    baseURL,
    isConfigured: () => Boolean(getApiKey()),
    fetchModels,
    sendChat,
  };
}
