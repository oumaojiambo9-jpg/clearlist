import { createApp } from './app.ts';
import { apiRoutes } from './auth.ts';
import { connectDatabase } from './database.ts';
import { bootstrapSuperadmin } from './superadmin.ts';

export function createServer(secure: boolean, webRoot?: string) {
  const db = connectDatabase();
  const app = createApp(async () => {
    await db.$queryRaw`SELECT 1`;
  }, webRoot);
  app.register(apiRoutes, { prefix: '/api', db, secure });
  app.addHook('onReady', async () => bootstrapSuperadmin(db, process.env));
  app.addHook('onClose', async () => db.$disconnect());
  return app;
}
