const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcrypt');
const prisma = require('../lib/prisma');
const users = require('../src/routes/users');

test('password reset authorizes account managers and only changes the hash', async () => {
  const original = prisma.users.update;
  let writes = [];
  prisma.users.update = async (args) => { writes.push(args); if (args.where.id.startsWith('00000000')) throw { code: 'P2025' }; return { id: args.where.id }; };
  const app = express();
  app.use((req, res, next) => { req.user = { roleuser: req.get('x-role') }; next(); });
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const id = '11111111-1111-4111-8111-111111111111';
  const reset = (role, target = id) => fetch(`http://127.0.0.1:${server.address().port}/users/reset-password/${target}`, { method: 'POST', headers: { 'x-role': role } });
  try {
    for (const role of ['ENG', 'QC', 'ppc', '']) assert.equal((await reset(role)).status, 403);
    assert.equal(writes.length, 0);
    assert.equal((await reset('Admin', 'invalid')).status, 400);
    for (const role of ['Admin', 'IT']) {
      const response = await reset(role);
      assert.equal(response.status, 200);
      const saved = writes.at(-1);
      assert.deepEqual(Object.keys(saved.data), ['hash']);
      assert.equal(await bcrypt.compare('Minimal8@', saved.data.hash), true);
      assert.equal('hash' in await response.json(), false);
    }
    assert.equal((await reset('Admin', '00000000-0000-4000-8000-000000000000')).status, 404);
  } finally {
    prisma.users.update = original;
    await new Promise(resolve => server.close(resolve));
  }
});
