import axios from 'axios';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'nexusai_token';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export async function streamChatRequest({
  provider,
  model,
  messages,
  conversationId,
  signal,
  onChunk,
  onDone,
}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const response = await fetch(`${API_BASE_URL}/ai/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      provider,
      model,
      messages,
      conversationId,
      stream: true,
    }),
    signal,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let errorMsg = `Request failed (${response.status})`;
    try {
      const errJson = await response.json();
      if (errJson?.message) errorMsg = errJson.message;
    } catch {
      // Ignore JSON parse failure
    }
    throw new Error(errorMsg);
  }

  // Fallback if server returned standard JSON instead of SSE
  if (!contentType.includes('text/event-stream')) {
    const json = await response.json();
    const content = json?.data?.message?.content || '';
    if (content && onChunk) onChunk(content);
    if (onDone) onDone(json?.data || { content, provider, model, conversationId });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const event of events) {
      const lines = event.split('\n');
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const raw = line.slice(5).trim();
        if (!raw) continue;
        const parsed = JSON.parse(raw);

        if (parsed.type === 'chunk' && parsed.content) {
          onChunk?.(parsed.content);
        } else if (parsed.type === 'done') {
          onDone?.(parsed);
        } else if (parsed.type === 'error') {
          throw new Error(parsed.message || 'Streaming error occurred.');
        }
      }
    }
  }
}
