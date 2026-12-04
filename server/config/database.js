import dns from 'node:dns';
import mongoose from 'mongoose';
import { config } from './env.js';

let memoryServer = null;

function isSrvDnsError(error) {
  const msg = String(error?.message || '');
  return (
    /querySrv|queryTxt/i.test(msg) &&
    /ECONNREFUSED|ESERVFAIL|EREFUSED|ETIMEOUT|ENOTFOUND/i.test(msg)
  );
}

export async function connectDatabase(customUri) {
  const uri = customUri || config.mongoUri;
  const connectOptions = {
    serverSelectionTimeoutMS: 8000,
  };

  try {
    await mongoose.connect(uri, connectOptions);
    console.log(`[database] Connected to MongoDB (${mongoose.connection.host})`);
    return { mode: 'mongodb', uri };
  } catch (error) {
    // On Windows/certain networks, Node's c-ares resolver may default to 127.0.0.1 and fail SRV lookups for mongodb+srv://
    if (uri.startsWith('mongodb+srv://') && isSrvDnsError(error)) {
      console.warn(
        `[database] SRV DNS lookup failed via system DNS (${error.message}). Retrying with public DNS (8.8.8.8, 1.1.1.1)...`
      );
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      try {
        await mongoose.connect(uri, connectOptions);
        console.log(`[database] Connected to MongoDB (${mongoose.connection.host})`);
        return { mode: 'mongodb', uri };
      } catch (retryError) {
        error = retryError;
      }
    }

    if (config.allowInMemoryFallback && config.nodeEnv !== 'production') {
      console.warn(
        `[database] Local MongoDB unavailable (${error.message}). Starting in-memory MongoDB fallback because ALLOW_IN_MEMORY_FALLBACK=true.`
      );
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      const memUri = memoryServer.getUri();
      await mongoose.connect(memUri);
      console.log('[database] Connected to in-memory MongoDB fallback');
      return { mode: 'memory', uri: memUri };
    }

    throw new Error(
      `MongoDB connection failed: ${error.message}. Verify MONGODB_URI or ensure your MongoDB server is running.`
    );
  }
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
