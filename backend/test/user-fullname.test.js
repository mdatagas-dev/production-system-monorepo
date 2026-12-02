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
  prisma.users.create = async ({ data, omit }) => {
    saved = data;
    assert.deepEqual(omit, { hash: true, password: true });
    return { id: 'mock', fullname: data.fullname };
  };
  const app = express();
  app.use(express.json());
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/users/regist`;
  try {
    for (const fullname of [undefined, '', ' ', 'a'.repeat(256)]) {
      const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'test-password', roleuser: 'user', departement: 'IT', fullname }) });
      assert.equal(result.status, 400);
    }
    for (const password of [undefined, null, '', ' ', 123]) {
      const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password, roleuser: 'user', departement: 'IT', fullname: 'Operator' }) });
      assert.equal(result.status, 400);
      assert.equal((await result.json()).error, 'Password wajib diisi');
    }
    for (const fields of [
      { roleuser: 'IT', departement: 'IT' },
      { roleuser: 'user', departement: '' },
      { roleuser: 'user', departement: ' ' },
      { roleuser: 'user', departement: undefined },
      { roleuser: 'user', departement: 'a'.repeat(256) },
    ]) {
      const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'test-password', fullname: 'Operator', ...fields }) });
      assert.equal(result.status, 400);
    }
    const result = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'test-password', roleuser: 'user', departement: 'IT', fullname: ' Operator Produksi ', section: 'Support' }) });
    assert.equal(result.status, 201);
    assert.equal(saved.fullname, 'Operator Produksi');
    assert.equal(saved.section, 'Support');
    assert.equal(saved.username, 'operator');
    assert.equal(saved.roleuser, 'user');
    assert.equal(saved.departement, 'IT');
    assert.equal(await bcrypt.compare('test-password', saved.hash), true);
    assert.equal(saved.password, 'test-password');
    assert.equal('email' in saved, false);
  } finally {
    prisma.users.findFirst = originalFind;
    prisma.users.create = originalCreate;
    await new Promise(resolve => server.close(resolve));
  }
});

test('editing synchronizes both passwords and preserves them when blank', async () => {
  const originalFind = prisma.users.findFirst;
  const originalUnique = prisma.users.findUnique;
  const originalUpdate = prisma.users.update;
  let current = { hash: await bcrypt.hash('OldPassword42!', 10), password: 'OldPassword42!' };
  prisma.users.findFirst = async () => null;
  prisma.users.findUnique = async () => current;
  prisma.users.update = async ({ data, omit }) => {
    assert.deepEqual(omit, { hash: true, password: true });
    current = data;
    return { id: 'mock', username: data.username };
  };
  const app = express();
  app.use(express.json());
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const update = (password, fields = {}) => fetch(`http://127.0.0.1:${server.address().port}/users/update/11111111-1111-4111-8111-111111111111`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'operator', fullname: 'Operator', roleuser: 'user', departement: 'IT', password, ...fields }),
  });
  try {
    for (const password of [undefined, '', ' ']) {
      assert.equal((await update(password)).status, 201);
      assert.equal(current.password, 'OldPassword42!');
      assert.equal(await bcrypt.compare('OldPassword42!', current.hash), true);
    }
    const response = await update('NewPassword42!');
    assert.equal(response.status, 201);
    assert.equal(current.password, 'NewPassword42!');
    assert.equal(current.roleuser, 'user');
    assert.equal(current.departement, 'IT');
    assert.equal(await bcrypt.compare('NewPassword42!', current.hash), true);
    const body = await response.json();
    assert.equal('password' in body.result, false);
    assert.equal('hash' in body.result, false);
    assert.equal((await update('', { roleuser: 'superuser', departement: ' ENG ', section: '' })).status, 201);
    assert.equal(current.roleuser, 'superuser');
    assert.equal(current.section, '');
    assert.equal(current.departement, 'ENG');
    assert.equal(current.password, 'NewPassword42!');
  } finally {
    prisma.users.findFirst = originalFind;
    prisma.users.findUnique = originalUnique;
    prisma.users.update = originalUpdate;
    await new Promise(resolve => server.close(resolve));
  }
});
