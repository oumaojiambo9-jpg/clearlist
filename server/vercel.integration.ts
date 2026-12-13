import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { connectDatabase } from './database.ts';

test('function handles secure sessions and nested API requests', async (t) => {
  const db = connectDatabase();
  const identifier = 'deployment-test-' + randomUUID();
  process.env.SUPERADMIN_USERNAME = '';
  process.env.SUPERADMIN_PASSWORD = '';
  process.env.VERCEL = '1';
  const { default: handler } = await import('../api/index.ts');
  const server = createServer(handler);
  t.after(async () => {
    server.close();
    try {
      await db.user.deleteMany({ where: { normalizedIdentifier: identifier } });
    } finally {
      await db.$disconnect();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = 'http://127.0.0.1:' + address.port;
  let cookie = '';
  const request = (method: string, path: string, payload?: object) => fetch(base + '/api/' + path, {
    method,
    headers: {
      origin: base.replace('http:', 'https:'),
      cookie,
      ...(payload && { 'Content-Type': 'application/json' }),
    },
    body: JSON.stringify(payload),
  });

  const [health, anonymous] = await Promise.all([request('GET', 'health'), request('GET', 'lists')]);
  assert.equal(health.status, 200);
  assert.equal(anonymous.status, 401);
  const signup = await request('POST', 'auth/signup', { identifier, password: randomUUID() });
  assert.equal(signup.status, 200);
  const header = signup.headers.get('set-cookie');
  assert.ok(header);
  assert.ok(header.startsWith('__Host-clearlist=') && header.includes('Secure') && header.includes('HttpOnly'));
  cookie = header.split(';')[0];
  const list = await request('POST', 'lists', { name: 'Shopping' });
  assert.equal(list.status, 201);
  const path = 'lists/' + (await list.json()).id + '/items';
  const item = await request('POST', path, { text: 'Coffee' });
  assert.equal(item.status, 201);
  const target = path + '/' + (await item.json()).id;
  assert.equal((await request('PATCH', target, { done: true })).status, 200);
  assert.equal((await (await request('GET', target)).json()).done, true);
  assert.equal((await request('DELETE', target)).status, 204);
  assert.equal((await request('POST', 'auth/logout')).status, 204);
  assert.equal((await request('GET', path)).status, 401);
  assert.equal((await request('GET', 'missing')).status, 404);
  for (let i = 0; i < 10; i++) await request('POST', 'auth/login', {});
  assert.equal((await request('POST', 'auth/login', {})).status, 429);
  const independent = await fetch(base + '/api/auth/login', {
    method: 'POST',
    headers: {
      origin: base.replace('http:', 'https:'),
      'x-vercel-forwarded-for': '192.0.2.1',
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  assert.equal(independent.status, 400);
});
