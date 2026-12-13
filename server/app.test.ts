import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from './app.ts';

test('health tracks database availability without exposing connection errors', async (t) => {
  let online = false;
  const app = createApp(async () => {
    if (!online) throw new Error('private connection details');
  });
  t.after(() => app.close());
  const failure = await app.inject('/api/health');
  assert.equal(failure.statusCode, 503);
  assert.deepEqual(failure.json(), { status: 'unavailable' });
  online = true;
  const success = await app.inject('/api/health');
  assert.equal(success.statusCode, 200);
  assert.deepEqual(success.json(), { status: 'ok' });
  const missing = await app.inject('/api/missing');
  assert.equal(missing.statusCode, 404);
  assert.match(missing.headers['content-type']!, /application\/json/);
});
