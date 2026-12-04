import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const DEFAULT_INSECURE_SECRET = 'replace_with_secure_random_secret';

export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number(process.env.PORT) || 5000;
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai_model_platform';
  const rawJwtSecret = process.env.JWT_SECRET || '';
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const allowInMemoryFallback = process.env.ALLOW_IN_MEMORY_FALLBACK === 'true';

  if (nodeEnv === 'production' && (!rawJwtSecret || rawJwtSecret === DEFAULT_INSECURE_SECRET)) {
    throw new Error('JWT_SECRET must be set to a secure random value in production.');
  }

  const jwtSecret =
    rawJwtSecret && rawJwtSecret !== DEFAULT_INSECURE_SECRET
      ? rawJwtSecret
      : 'dev_only_fallback_jwt_secret_change_me_in_env';

  if (nodeEnv !== 'test' && (!rawJwtSecret || rawJwtSecret === DEFAULT_INSECURE_SECRET)) {
    console.warn(
      '[config] Warning: JWT_SECRET is not configured with a custom secret. Using development fallback secret.'
    );
  }

  const normalizeKey = (val, placeholder) => {
    if (!val || typeof val !== 'string') return '';
    const trimmed = val.trim();
    if (!trimmed || trimmed === placeholder) return '';
    return trimmed;
  };

  return {
    nodeEnv,
    port,
    mongoUri,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    clientUrl,
    allowInMemoryFallback,
    providerKeys: {
      openai: normalizeKey(process.env.OPENAI_API_KEY, 'your_openai_api_key'),
      nvidia: normalizeKey(process.env.NVIDIA_API_KEY, 'your_nvidia_api_key'),
      openrouter: normalizeKey(process.env.OPENROUTER_API_KEY, 'your_openrouter_api_key'),
    },
  };
}

export const config = getEnvConfig();
