import { resolve } from 'node:path';
import { createServer } from './server.ts';

const production = process.argv.includes('--production');
const app = createServer(production);
if (production) {
  const { default: fastifyStatic } = await import('@fastify/static');
  app.register(fastifyStatic, { root: resolve(import.meta.dirname, '../dist'), wildcard: false });
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => app.close());
}

const address = await app.listen({ port: 3003, host: production ? '0.0.0.0' : '127.0.0.1' });
console.log(`Clearlist listening at ${address}`);
