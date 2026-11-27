import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { registerEventListeners } from './events/index.js';
import { ensureAdminAccount } from './services/bootstrap.service.js';
import { seedDemoData } from './services/demoData.service.js';
import { logger } from './utils/logger.js';

async function start() {
  await connectDatabase();
  registerEventListeners();
  await ensureAdminAccount();
  if (env.seedDemoData) {
    const seeded = await seedDemoData();
    if (seeded) logger.info(`Demo data created: ${seeded.users} users, ${seeded.tickets} tickets`);
  }

  const server = createApp().listen(env.port, () => {
    logger.info(`API listening on port ${env.port} (${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', reason);
});

start().catch((error) => {
  logger.error(`Failed to start server: ${error.message}`);
  process.exit(1);
});
