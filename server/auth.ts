import { createHash, randomBytes } from 'node:crypto';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import argon2 from 'argon2';
import { identifierError, loginBodyLimit, minPasswordLength } from './config.ts';
import { hashPassword } from './password.ts';
import { listRoutes } from './lists.ts';
import type { FastifyInstance } from 'fastify';
import { Prisma } from './generated/prisma/client.ts';

const lifetime = 7 * 24 * 60 * 60;

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

interface Options {
  db: Prisma.TransactionClient;
  secure: boolean;
}

export async function apiRoutes(app: FastifyInstance, { db, secure }: Options) {
  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
    keyGenerator(request) {
      const client = request.headers['x-vercel-forwarded-for'];
      return process.env.VERCEL === '1' && typeof client === 'string' ? client : request.ip;
    },
  });
  const name = secure ? '__Host-clearlist' : 'clearlist';
  const flags = { path: '/', httpOnly: true, sameSite: 'lax', secure } as const;
  const dummyHash = await hashPassword(randomBytes(32));

  app.addHook('onRequest', async (req, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (req.method === 'GET' || req.method === 'HEAD') return;
    const origin = (secure ? 'https://' : 'http://') + req.host;
    if (req.headers.origin !== origin) {
      return reply.code(403).send({ error: 'Request origin rejected.' });
    }
  });

  app.setErrorHandler((err: Error & { statusCode?: number }, _, reply) => {
    if (err.statusCode === 429) {
      return reply.code(429).send({ error: 'Too many attempts. Try again in a minute.' });
    }
    if (err.statusCode && err.statusCode < 500) {
      return reply.code(err.statusCode).send({ error: 'Invalid request.' });
    }
    return reply.code(503).send({ error: 'Service unavailable. Please retry.' });
  });

  for (const action of ['signup', 'login']) {
    app.post<{ Body: { identifier?: unknown; password?: unknown } }>('/auth/' + action, {
      bodyLimit: loginBodyLimit,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    }, async (req, reply) => {
      const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fieldErrors: { identifier?: string; password?: string } = {};
      fieldErrors.identifier = identifierError(identifier);
      if (!password) fieldErrors.password = 'Enter your password.';
      else if (action === 'signup' && password.length < minPasswordLength) fieldErrors.password = `Use at least ${minPasswordLength} characters.`;
      if (fieldErrors.identifier || fieldErrors.password) {
        return reply.code(400).send({ fieldErrors });
      }

      const normalizedIdentifier = identifier.toLowerCase();
      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + lifetime * 1000);
      const session = { tokenHash: digest(token), expiresAt };
      let user: { id: string; identifier: string };
      if (action === 'signup') {
        const passwordHash = await hashPassword(password);
        try {
          user = await db.user.create({
            data: { identifier, normalizedIdentifier, passwordHash, sessions: { create: session } },
            select: { id: true, identifier: true },
          });
        } catch (error) {
          if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
          return reply.code(409).send({
            fieldErrors: { identifier: 'This email or username is already registered.' },
          });
        }
      } else {
        const account = await db.user.findUnique({ where: { normalizedIdentifier } });
        const valid = await argon2.verify(account?.passwordHash ?? dummyHash, password);
        if (!account || !valid) {
          return reply.code(401).send({ error: 'Incorrect email/username or password.' });
        }
        await db.session.create({ data: { ...session, userId: account.id } });
        user = account;
      }
      reply.setCookie(name, token, { ...flags, maxAge: lifetime });
      return { userId: user.id, identifier: user.identifier, expiresAt: expiresAt.getTime() };
    });
  }

  function readSession(token?: string) {
    if (!token) return null;
    return db.session.findUnique({
      where: { tokenHash: digest(token), expiresAt: { gt: new Date() } },
      select: { userId: true, expiresAt: true, user: { select: { identifier: true } } },
    });
  }

  app.register(listRoutes, {
    prefix: '/lists',
    db,
    getOwner: async (req) => (await readSession(req.cookies[name]))?.userId,
  });

  app.get('/auth/session', async (req, reply) => {
    const session = await readSession(req.cookies[name]);
    if (!session) return reply.code(401).send({ error: 'Please sign in.' });
    return { userId: session.userId, identifier: session.user.identifier, expiresAt: session.expiresAt.getTime() };
  });

  app.post('/auth/logout', async (req, reply) => {
    const token = req.cookies[name];
    if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
    return reply.clearCookie(name, flags).code(204).send();
  });
}
