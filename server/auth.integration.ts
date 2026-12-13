import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import test from 'node:test';
import Fastify from 'fastify';
import { apiRoutes } from './auth.ts';
import { connectDatabase } from './database.ts';
import { bootstrapSuperadmin } from './superadmin.ts';

test('superadmin bootstrap preserves the original password across restarts', async (t) => {
  const db = connectDatabase();
  const app = Fastify();
  const identifier = 'admin-' + randomUUID();
  const password = randomUUID();
  const env = { SUPERADMIN_USERNAME: identifier, SUPERADMIN_PASSWORD: password };
  const where = { normalizedIdentifier: identifier };
  app.register(apiRoutes, { db, secure: false });
  t.after(async () => {
    await app.close();
    try {
      await db.user.deleteMany({ where });
    } finally {
      await db.$disconnect();
    }
  });
  await Promise.all([bootstrapSuperadmin(db, env), bootstrapSuperadmin(db, env)]);
  const user = await db.user.findUniqueOrThrow({ where });
  assert.equal(user.isSuperadmin, true);
  assert.match(user.passwordHash, /^\$argon2id\$/);
  const replacement = randomUUID();
  await bootstrapSuperadmin(db, {
    SUPERADMIN_USERNAME: identifier.toUpperCase(),
    SUPERADMIN_PASSWORD: replacement,
  });
  assert.deepEqual(await db.user.findUniqueOrThrow({ where }), user);
  const login = (password: string) => app.inject({
    method: 'POST',
    url: '/auth/login',
    headers: { host: 'localhost:4003', origin: 'http://localhost:4003' },
    payload: { identifier, password },
  });
  assert.equal((await login(password)).statusCode, 200);
  assert.equal((await login(replacement)).statusCode, 401);
});

test('account and session lifecycle', async (t) => {
  const db = connectDatabase();
  const app = Fastify();
  const identifier = 'clearlist-' + randomUUID();
  const password = randomUUID();
  const credentials = { identifier, password, isSuperadmin: true };
  app.register(apiRoutes, { db, secure: true });
  t.after(async () => {
    await app.close();
    try {
      await db.user.deleteMany({ where: { normalizedIdentifier: identifier } });
    } finally {
      await db.$disconnect();
    }
  });

  const headers = { host: 'clearlist.test', origin: 'https://clearlist.test' };
  const post = (url: string, payload: object, cookie = '') =>
    app.inject({ method: 'POST', url: '/auth' + url, payload, headers: { ...headers, cookie } });
  const read = (cookie: string) => app.inject({ url: '/auth/session', headers: { cookie } });
  assert.equal((await read('')).statusCode, 401);
  const foreign = await app.inject({ method: 'POST', url: '/auth/signup', headers: { ...headers, origin: 'https://other.test' }, payload: credentials });
  assert.equal(foreign.statusCode, 403);
  const empty = await post('/signup', {});
  assert.equal(empty.statusCode, 400);
  assert.deepEqual(Object.keys(empty.json().fieldErrors), ['identifier', 'password']);
  assert.equal((await post('/signup', { identifier, password: 'abc' })).statusCode, 400);

  const signup = await post('/signup', credentials);
  assert.equal(signup.statusCode, 200, signup.body);
  assert.deepEqual(Object.keys(signup.json()).sort(), ['expiresAt', 'identifier', 'userId']);
  const cookie = signup.cookies[0];
  assert.ok(cookie.httpOnly && cookie.secure);
  assert.equal(cookie.sameSite, 'Lax');
  assert.equal(cookie.maxAge, 604800);
  const first = cookie.name + '=' + cookie.value;
  const user = await db.user.findUniqueOrThrow({ where: { normalizedIdentifier: identifier }, include: { sessions: true } });
  assert.equal(user.isSuperadmin, false);
  await assert.rejects(bootstrapSuperadmin(db, {
    SUPERADMIN_USERNAME: identifier,
    SUPERADMIN_PASSWORD: randomUUID(),
  }), /regular account/);
  assert.match(user.passwordHash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  assert.equal(user.sessions[0].tokenHash, createHash('sha256').update(cookie.value).digest('hex'));
  assert.deepEqual((await read(first)).json(), signup.json());
  const alternate = { identifier: ' ' + identifier.toUpperCase() + ' ', password };
  assert.equal((await post('/signup', alternate)).statusCode, 409);
  const wrong = await post('/login', { identifier, password: 'wrong' });
  assert.equal(wrong.statusCode, 401);
  assert.deepEqual(wrong.json(), (await post('/login', { identifier: randomUUID(), password })).json());

  const login = await post('/login', alternate);
  assert.equal(login.statusCode, 200);
  const second = cookie.name + '=' + login.cookies[0].value;
  assert.notEqual(second, first);
  assert.equal((await read(second)).json().userId, user.id);
  assert.equal((await post('/logout', {}, first)).statusCode, 204);
  assert.equal((await read(first)).statusCode, 401);
  assert.equal((await read(second)).statusCode, 200);
  await db.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
  assert.equal((await read(second)).statusCode, 401);
  for (let i = 0; i < 10; i++) await post('/login', {});
  assert.equal((await post('/login', {})).statusCode, 429);
});
