import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';

export function createApp(checkDatabase: () => Promise<void>, webRoot?: string) {
  const app = Fastify();

  app.get('/api/health', async (_, reply) => {
    reply.header('Cache-Control', 'no-store');
    try {
      await checkDatabase();
      return { status: 'ok' };
    } catch {
      return reply.code(503).send({ status: 'unavailable' });
    }
  });

  if (webRoot) {
    app.register(fastifyStatic, { root: webRoot, wildcard: false });
  }

  return app;
}
