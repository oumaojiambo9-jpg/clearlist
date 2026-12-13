import Fastify from 'fastify';

export function createApp(checkDatabase: () => Promise<void>) {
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

  return app;
}
