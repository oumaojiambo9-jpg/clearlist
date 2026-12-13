import type { FastifyInstance, FastifyRequest } from 'fastify';
import { itemRoutes } from './items.ts';
import { Prisma } from './generated/prisma/client.ts';

interface Options {
  db: Prisma.TransactionClient;
  getOwner: (req: FastifyRequest) => Promise<string | undefined>;
}

const select = {
  id: true,
  name: true,
  _count: { select: { items: { where: { done: false } } } },
} as const;

function summary({ id, name, _count }: Prisma.ListGetPayload<{ select: typeof select }>) {
  return { id, name, openCount: _count.items };
}

function listName(body: unknown) {
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || !('name' in body)) return;
  if (typeof body.name !== 'string' || body.name.includes('\0')) return;
  return body.name.trim();
}

const missing = { error: 'List not found.' };
const invalid = { error: 'Provide only a non-empty list name.' };

export async function listRoutes(app: FastifyInstance, { db, getOwner }: Options) {
  app.decorateRequest('ownerId', '');
  app.addHook('preHandler', async (req, reply) => {
    const ownerId = await getOwner(req);
    if (!ownerId) return reply.code(401).send({ error: 'Please sign in.' });
    if (Object.keys(req.query as object).length || (req.method === 'DELETE' && req.body !== undefined)) {
      return reply.code(400).send({ error: 'Unexpected parameters.' });
    }
    const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
    const { id, itemId } = req.params as { id?: string; itemId?: string };
    if (id !== undefined && !uuid.test(id)) return reply.code(404).send(missing);
    if (itemId !== undefined && !uuid.test(itemId)) return reply.code(404).send({ error: 'Item not found.' });
    req.setDecorator('ownerId', ownerId);
  });

  app.register(itemRoutes, { prefix: '/:id/items', db });

  app.get('/', async (req) => {
    const rows = await db.list.findMany({
      where: { ownerId: req.getDecorator<string>('ownerId') },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select,
    });
    return rows.map(summary);
  });

  app.post('/', async (req, reply) => {
    const name = listName(req.body);
    if (!name) return reply.code(400).send(invalid);
    const list = await db.list.create({ data: { ownerId: req.getDecorator<string>('ownerId'), name }, select });
    return reply.code(201).send(summary(list));
  });

  type ById = { Params: { id: string } };
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    app.route<ById>({
      method,
      url: '/:id',
      async handler(req, reply) {
        const { id } = req.params;
        const where = { id, ownerId: req.getDecorator<string>('ownerId') };
        if (method === 'DELETE') {
          const { count } = await db.list.deleteMany({ where });
          return count ? reply.code(204).send() : reply.code(404).send(missing);
        }
        if (method === 'PATCH') {
          const name = listName(req.body);
          if (!name) return reply.code(400).send(invalid);
          try {
            return summary(await db.list.update({ where, data: { name }, select }));
          } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
              return reply.code(404).send(missing);
            }
            throw error;
          }
        }
        const list = await db.list.findUnique({ where, select });
        return list ? summary(list) : reply.code(404).send(missing);
      },
    });
  }
}
