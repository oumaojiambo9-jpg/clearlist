import { resolve } from 'node:path';
import { createApp } from './app.ts';
import { apiRoutes } from './auth.ts';
import { connectDatabase } from './database.ts';
import { bootstrapSuperadmin } from './superadmin.ts';

const production = process.argv.includes('--production');
const db = connectDatabase();
const app = createApp(async () => {
  await db.$queryRaw`SELECT 1`;
}, production ? resolve(import.meta.dirname, '../dist') : undefined);

app.register(apiRoutes, { prefix: '/api', db, secure: production });
app.addHook('onReady', async () => bootstrapSuperadmin(db, process.env));
app.addHook('onClose', async () => db.$disconnect());
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => app.close());
}

const address = await app.listen({ port: 3003, host: production ? '0.0.0.0' : '127.0.0.1' });
console.log(`Clearlist listening at ${address}`);
