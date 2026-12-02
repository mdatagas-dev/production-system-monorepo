const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcrypt');
const prisma = require('../lib/prisma');
const users = require('../src/routes/users');

test('account creation validates and stores full name without an email', async () => {
  const originalFind = prisma.users.findFirst;
  const originalCreate = prisma.users.create;
  let saved;
  prisma.users.findFirst = async () => null;
  prisma.users.create = async ({ data }) => { saved = data; return { id: 'mock', fullname: data.fullname }; };
  const app = express();
  app.use(express.json());
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/users/regist`;
  try {
    for (const fullname of [undefined, '', ' ', 'a'.repeat(256)]) {
      const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'test-password', roleuser: 'IT', fullname }) });
      assert.equal(result.status, 400);
    }
    for (const password of [undefined, null, '', ' ', 123]) {
      const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password, roleuser: 'IT', fullname: 'Operator' }) });
      assert.equal(result.status, 400);
      assert.equal((await result.json()).error, 'Password wajib diisi');
    }
    const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'test-password', roleuser: 'IT', fullname: ' Operator Produksi ' }) });
    assert.equal(result.status, 201);
    assert.equal(saved.fullname, 'Operator Produksi');
    assert.equal(saved.username, 'operator');
    assert.equal(await bcrypt.compare('test-password', saved.hash), true);
    assert.equal('password' in saved, false);
    assert.equal('email' in saved, false);
  } finally {
    prisma.users.findFirst = originalFind;
    prisma.users.create = originalCreate;
    await new Promise(resolve => server.close(resolve));
  }
});
