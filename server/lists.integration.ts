import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { apiRoutes } from './auth.ts';
import { connectDatabase } from './database.ts';

test('lists and items persist across sessions and enforce ownership on every operation', async (t) => {
  const db = connectDatabase();
  const app = Fastify();
  app.register(apiRoutes, { prefix: '/api', db, secure: false });
  const identifiers = [randomUUID(), randomUUID()];
  t.after(async () => {
    await app.close();
    try {
      await db.user.deleteMany({ where: { normalizedIdentifier: { in: identifiers } } });
    } finally {
      await db.$disconnect();
    }
  });

  const headers = { host: 'localhost:4003', origin: 'http://localhost:4003' };
  const password = randomUUID();
  async function signIn(identifier: string, action = 'signup') {
    const response = await app.inject({
      method: 'POST', url: '/api/auth/' + action, headers, payload: { identifier, password },
    });
    assert.equal(response.statusCode, 200, response.body);
    return { id: response.json().userId, cookie: 'clearlist=' + response.cookies[0].value };
  }
  const alice = await signIn(identifiers[0]);
  const bob = await signIn(identifiers[1]);
  function request(cookie: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path = '', payload?: object) {
    return app.inject({ method, url: '/api/lists' + path, headers: { ...headers, cookie }, payload });
  }

  assert.equal((await request('', 'GET')).statusCode, 401);
  assert.deepEqual((await request(alice.cookie, 'GET')).json(), []);
  const same = { name: 'Groceries' };
  const create = await request(alice.cookie, 'POST', '', { name: ' Groceries ' });
  assert.equal(create.statusCode, 201, create.body);
  const { id } = create.json();
  const path = '/' + id;
  assert.deepEqual(create.json(), { id, name: same.name, openCount: 0 });
  const other = await request(bob.cookie, 'POST', '', same);
  assert.equal(other.statusCode, 201);
  const second = await request(alice.cookie, 'POST', '', { name: 'Errands' });
  assert.equal(second.statusCode, 201);
  for (const payload of [{ name: ' ' }, { name: 1 }, { ...same, ownerId: bob.id }, { ...same, userId: bob.id }]) {
    assert.equal((await request(alice.cookie, 'POST', '', payload)).statusCode, 400);
    assert.equal((await request(alice.cookie, 'PATCH', path, payload)).statusCode, 400);
  }
  assert.equal((await request(bob.cookie, 'GET', '?ownerId=' + alice.id)).statusCode, 400);
  assert.equal((await request(bob.cookie, 'DELETE', path, { ownerId: alice.id })).statusCode, 400);
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    const payload = method === 'PATCH' ? { name: 'Changed' } : undefined;
    const denied = await request(bob.cookie, method, path, payload);
    const absent = await request(bob.cookie, method, '/' + randomUUID(), payload);
    assert.equal(denied.statusCode, 404);
    assert.equal(absent.statusCode, 404);
    assert.deepEqual(denied.json(), absent.json());
    assert.equal((await request('', method, path, payload)).statusCode, 401);
  }
  assert.deepEqual((await request(bob.cookie, 'GET')).json(), [other.json()]);
  assert.deepEqual((await request(alice.cookie, 'GET', path)).json(), create.json());
  const collection = path + '/items';
  const device = await signIn(identifiers[0], 'login');
  const readItems = async () => (await request(device.cookie, 'GET', collection)).json();
  assert.deepEqual(await readItems(), []);
  for (const cookie of ['', bob.cookie]) {
    const status = cookie ? 404 : 401;
    assert.equal((await request(cookie, 'GET', collection)).statusCode, status);
    assert.equal((await request(cookie, 'POST', collection, { text: 'Private' })).statusCode, status);
  }
  const add = async (text: string) => {
    const response = await request(alice.cookie, 'POST', collection, { text });
    assert.equal(response.statusCode, 201, response.body);
    return response.json();
  };
  const milk = await add(' Milk ');
  const bread = await add('Bread');
  assert.equal(milk.text, 'Milk');
  const item = collection + '/' + milk.id;
  for (const body of [{ text: ' ' }, { done: 'false' }, { text: 'x', listId: other.json().id }, { ownerId: alice.id }]) {
    assert.equal((await request(alice.cookie, 'POST', collection, body)).statusCode, 400);
    assert.equal((await request(alice.cookie, 'PATCH', item, body)).statusCode, 400);
  }
  for (const method of ['GET', 'PATCH', 'DELETE'] as const) {
    const payload = method === 'PATCH' ? { done: true } : undefined;
    assert.equal((await request('', method, item, payload)).statusCode, 401);
    for (const target of [item, '/' + other.json().id + '/items/' + milk.id]) {
      const denied = await request(bob.cookie, method, target, payload);
      assert.equal(denied.statusCode, 404);
      assert.deepEqual(denied.json(), { error: 'Item not found.' });
    }
    const wrongList = '/' + second.json().id + '/items/' + milk.id;
    assert.equal((await request(alice.cookie, method, wrongList, payload)).statusCode, 404);
  }
  assert.deepEqual(await readItems(), [milk, bread]);
  const edited = await request(device.cookie, 'PATCH', item, { text: ' Oat milk ' });
  assert.equal(edited.json().text, 'Oat milk');
  assert.deepEqual((await request(alice.cookie, 'GET', item)).json(), edited.json());
  const mark = (done: boolean) => request(alice.cookie, 'PATCH', item, { done });
  await mark(true);
  const completed = await mark(true);
  assert.deepEqual(await readItems(), [bread, { ...edited.json(), done: true }]);
  assert.equal(completed.json().done, true);
  await mark(false);
  assert.deepEqual(await readItems(), [edited.json(), bread]);
  assert.equal((await request(device.cookie, 'GET', path)).json().openCount, 2);
  assert.equal((await request(device.cookie, 'DELETE', item)).statusCode, 204);
  assert.equal((await request(alice.cookie, 'GET', item)).statusCode, 404);
  assert.deepEqual(await readItems(), [bread]);
  const rename = await request(alice.cookie, 'PATCH', path, { name: ' Weekly ' });
  assert.deepEqual(rename.json(), { id, name: 'Weekly', openCount: 1 });
  assert.deepEqual((await request(device.cookie, 'GET')).json(), [rename.json(), second.json()]);
  assert.equal((await request(device.cookie, 'DELETE', path)).statusCode, 204);
  assert.equal(await db.item.count({ where: { listId: id } }), 0);
  assert.deepEqual((await request(alice.cookie, 'GET')).json(), [second.json()]);
  assert.equal((await request(alice.cookie, 'DELETE', '/' + second.json().id)).statusCode, 204);
  assert.deepEqual((await request(device.cookie, 'GET')).json(), []);
  await db.session.updateMany({ where: { userId: alice.id }, data: { expiresAt: new Date(0) } });
  assert.equal((await request(device.cookie, 'POST', '', same)).statusCode, 401);
});
