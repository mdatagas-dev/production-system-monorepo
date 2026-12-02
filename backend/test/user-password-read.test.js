const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const prisma = require('../lib/prisma');
const users = require('../src/routes/users');

test('stored passwords are fetched individually by account managers without caching', async () => {
  const originalFind = prisma.users.findFirst;
  let result = { password: 'StoredPassword42!' };
  let reads = 0;
  prisma.users.findFirst = async ({ where, select }) => {
    reads++;
    assert.equal(where.deleted_at, null);
    assert.deepEqual(select, { password: true });
    return result;
  };
  const app = express();
  app.use((req, res, next) => { req.user = { roleuser: req.get('x-role'), depart: req.get('x-department') }; next(); });
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const read = (role, department = 'IT') => fetch(`http://127.0.0.1:${server.address().port}/users/password/11111111-1111-4111-8111-111111111111`, { headers: { 'x-role': role, 'x-department': department } });
  try {
    for (const role of ['', 'ENG', 'QC', 'ppc']) assert.equal((await read(role, 'ENG')).status, 403);
    assert.equal((await read('superuser', 'ENG')).status, 403);
    assert.equal(reads, 0);
    for (const role of ['admin', 'IT', 'superuser']) {
      const response = await read(role);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await response.json(), result);
    }
    result = { password: null };
    assert.deepEqual(await (await read('admin')).json(), { password: null });
    result = null;
    assert.equal((await read('admin')).status, 404);
    prisma.users.findFirst = async () => { throw new Error('Database unavailable'); };
    assert.equal((await read('admin')).status, 500);
  } finally {
    prisma.users.findFirst = originalFind;
    await new Promise(resolve => server.close(resolve));
  }
});
