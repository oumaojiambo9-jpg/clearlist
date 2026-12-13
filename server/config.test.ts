import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseUrl, superadminCredentials } from './config.ts';

test('database configuration requires a named PostgreSQL database', () => {
  for (const value of [undefined, '', 'http://localhost/db', 'postgres://localhost/']) {
    assert.throws(() => databaseUrl(value), /DATABASE_URL/);
  }
  const url = 'postgresql://localhost/clearlist';
  assert.equal(databaseUrl(url), url);
});

test('superadmin configuration requires a complete login or no credentials', () => {
  assert.equal(superadminCredentials({}), null);
  assert.equal(superadminCredentials({ SUPERADMIN_USERNAME: '', SUPERADMIN_PASSWORD: '' }), null);
  assert.throws(() => superadminCredentials({ SUPERADMIN_USERNAME: 'admin' }), /SUPERADMIN_PASSWORD/);
  assert.throws(() => superadminCredentials({ SUPERADMIN_PASSWORD: 'password' }), /SUPERADMIN_USERNAME/);
  assert.throws(() => superadminCredentials({ SUPERADMIN_USERNAME: 'admin', SUPERADMIN_PASSWORD: 'short' }));
  assert.deepEqual(superadminCredentials({ SUPERADMIN_USERNAME: ' Admin ', SUPERADMIN_PASSWORD: ' pass word ' }), {
    identifier: 'Admin', normalizedIdentifier: 'admin', password: ' pass word ',
  });
});
