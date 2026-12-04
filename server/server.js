import { config } from './config/env.js';
import { connectDatabase } from './config/database.js';
import { createApp } from './app.js';

async function startServer() {
  try {
    await connectDatabase();
    const app = createApp();

    app.listen(config.port, () => {
      console.log(`[server] Running on http://localhost:${config.port} (${config.nodeEnv})`);
    });
  } catch (error) {
    console.error('[server] Startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
