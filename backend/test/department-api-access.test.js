const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const auth = require('../middlewares/auth');
const redis = require('../src/config/redis');

const cases = [
  ['GET', '/users', ['it']], ['POST', '/users/regist', ['it']],
  ['PUT', '/users/update/other', ['it']], ['DELETE', '/users/delete/other', ['it']],
  ['GET', '/users/password/other', ['it']],
  ['POST', '/model/post', ['eng']], ['PUT', '/model/edit/other', ['eng']],
  ['DELETE', '/model/delete/other', ['eng']], ['POST', '/model/upload', ['eng']],
  ['POST', '/line/post', ['eng']], ['DELETE', '/line/other', ['eng']],
  ['POST', '/bomlist/post', ['eng']], ['PUT', '/bomlist/edit/other', ['eng']],
  ['DELETE', '/bomlist/delete/other', ['eng']],
  ['GET', '/model', ['eng', 'it', 'ppc'], ['qc', 'warehouse']],
  ['GET', '/bomlist', ['eng', 'it', 'ppc']],
  ['GET', '/line', ['eng', 'it', 'ppc', 'warehouse'], ['qc']],
  ['GET', '/meta/categories', ['eng', 'it', 'ppc', 'warehouse'], ['qc']],
  ['GET', '/uph', [], ['eng', 'it', 'ppc', 'qc', 'warehouse']],
  ['POST', '/uph/post', [], ['eng', 'it', 'ppc', 'qc', 'warehouse']],
  ['DELETE', '/uph/delete/other', [], ['eng', 'it', 'ppc', 'qc', 'warehouse']],
  ['GET', '/pin', ['it']], ['POST', '/pin/post', ['it']], ['DELETE', '/pin/delete/other', ['it']],
  ['POST', '/pin/compare', ['it', 'ppc']],
  ['GET', '/registscan', ['it', 'ppc', 'qc']],
  ['GET', '/registscan/checkregist', ['it', 'ppc']],
  ['POST', '/registscan/post', ['it', 'ppc']], ['PUT', '/registscan/edit/other', ['it', 'ppc']],
  ['DELETE', '/registscan/delete/other', ['it', 'ppc']],
  ['GET', '/rdps/history', ['it', 'ppc', 'qc']], ['GET', '/rdps/scan', ['it', 'ppc']],
  ['GET', '/rdps/export-scan-history', ['it', 'ppc']], ['GET', '/rdps/export-odf-po-detail', ['it', 'ppc']],
  ['GET', '/rdps/total-po-scan', ['it', 'ppc']], ['POST', '/rdps/post', ['it', 'ppc']],
  ['POST', '/rdps/weight-check', ['it', 'ppc']], ['PUT', '/rdps/edit/other', ['it', 'ppc']],
  ['DELETE', '/rdps/delete/other', ['it', 'ppc']],
  ['GET', '/rdps/dashboard', ['eng', 'it', 'ppc', 'warehouse'], ['qc']],
  ['GET', '/repair', [], ['qc']], ['POST', '/repair', [], ['qc']],
];

test('API middleware enforces departments independently of superuser role', async () => {
  const originalGet = redis.get;
  let user;
  redis.get = async () => JSON.stringify(user);
  const app = express();
  for (const module of ['/users', '/model', '/line', '/bomlist', '/meta', '/uph', '/pin', '/registscan', '/rdps', '/repair']) {
    app.use(module, auth, (req, res) => res.json({ reachedHandler: true }));
  }
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Cookie: 'session_id=test' };
  try {
    for (const roleuser of ['user', 'superuser']) {
      for (const department of ['eng', 'it', 'ppc', 'qc', 'warehouse']) {
        user = { id: 'self-id', roleuser, depart: department.toUpperCase() };
        for (const [method, path, departments, additionalSuperuserDepartments = []] of cases) {
          const allowed = departments.includes(department) || (roleuser === 'superuser' && additionalSuperuserDepartments.includes(department));
          const response = await fetch(base + path, { method, headers });
          assert.equal(response.status, allowed ? 200 : 403, `${roleuser}/${department} ${method} ${path}`);
        }
        for (const path of ['/users?keyword=self-id', '/users?keyword=other-id']) {
          const allowed = department === 'it' || (department !== 'qc' || roleuser === 'superuser') && path.endsWith('self-id');
          assert.equal((await fetch(base + path, { headers })).status, allowed ? 200 : 403, `${roleuser}/${department} ${path}`);
        }
      }
    }
    user = { id: 'self-id', roleuser: 'unknown', depart: 'IT' };
    assert.equal((await fetch(base + '/users', { headers })).status, 403);
    assert.equal((await fetch(base + '/users')).status, 401);
  } finally {
    redis.get = originalGet;
    await new Promise(resolve => server.close(resolve));
  }
});

test('non-IT profile refresh is limited to the signed-in user in the database query', async () => {
  const prisma = require('../lib/prisma');
  const originals = { get: redis.get, list: prisma.users.findMany, count: prisma.users.count };
  const id = '11111111-1111-4111-8111-111111111111';
  redis.get = async () => JSON.stringify({ id, roleuser: 'user', depart: 'ENG' });
  let reads = 0;
  prisma.users.findMany = async ({ where, omit }) => {
    reads++;
    assert.equal(where.id, id);
    assert.equal(where.deleted_at, null);
    assert.deepEqual(omit, { hash: true, password: true });
    return [{ id, fullname: 'Engineer', roleuser: 'user', departement: 'ENG' }];
  };
  prisma.users.count = async ({ where }) => { assert.equal(where.id, id); return 1; };
  const app = express();
  app.use('/users', auth, require('../src/routes/users'));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Cookie: 'session_id=test' };
  try {
    assert.equal((await fetch(`${base}/users?keyword=${id}`, { headers })).status, 200);
    assert.equal(reads, 1);
    for (const path of ['/users', '/users?keyword=other-id', `/users/password/${id}`]) {
      assert.equal((await fetch(base + path, { headers })).status, 403);
    }
    assert.equal(reads, 1);
  } finally {
    redis.get = originals.get;
    prisma.users.findMany = originals.list;
    prisma.users.count = originals.count;
    await new Promise(resolve => server.close(resolve));
  }
});
