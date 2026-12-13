import type { FastifyInstance } from 'fastify';
import { Prisma } from './generated/prisma/client.ts';

const fields = { id: true, listId: true, text: true, done: true, createdAt: true } as const;
const missing = { error: 'Item not found.' };
const missingList = { error: 'List not found.' };

function change(body: unknown) {
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1) return;
  if ('done' in body && typeof body.done === 'boolean') return { done: body.done };
  if ('text' in body && typeof body.text === 'string' && !body.text.includes('\0')) {
    const text = body.text.trim();
    if (text) return { text };
  }
}

type Collection = { Params: { id: string } };
type Single = { Params: { id: string; itemId: string } };

export async function itemRoutes(app: FastifyInstance, { db }: { db: Prisma.TransactionClient }) {
  app.get<Collection>('/', async (req, reply) => {
    const list = await db.list.findUnique({
      where: { id: req.params.id, ownerId: req.getDecorator<string>('ownerId') },
      select: {
        items: {
          select: fields,
          orderBy: [{ done: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
    return list ? list.items : reply.code(404).send(missingList);
  });

  app.post<Collection>('/', async (req, reply) => {
    const data = change(req.body);
    if (!data?.text) return reply.code(400).send({ error: 'Enter item text.' });
    const connect = { id: req.params.id, ownerId: req.getDecorator<string>('ownerId') };
    try {
      const item = await db.item.create({
        data: { text: data.text, list: { connect } },
        select: fields,
      });
      return reply.code(201).send(item);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return reply.code(404).send(missingList);
      }
      throw error;
    }
  });

  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    app.route<Single>({
      method,
      url: '/:itemId',
      async handler(req, reply) {
        const where = {
          id: req.params.itemId,
          listId: req.params.id,
          list: { ownerId: req.getDecorator<string>('ownerId') },
        };
        if (method === 'DELETE') {
          const { count } = await db.item.deleteMany({ where });
          return count ? reply.code(204).send() : reply.code(404).send(missing);
        }
        if (method === 'PATCH') {
          const data = change(req.body);
          if (!data) return reply.code(400).send({ error: 'Provide item text or a completion state.' });
          const [updated] = await db.item.updateManyAndReturn({ where, data, select: fields });
          return updated ?? reply.code(404).send(missing);
        }
        const item = await db.item.findUnique({ where, select: fields });
        return item ?? reply.code(404).send(missing);
      },
    });
  }
}
