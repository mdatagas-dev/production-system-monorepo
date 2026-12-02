const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const bcrypt = require('bcrypt');
const prisma = require('../lib/prisma');
const redis = require('../src/config/redis');
const login = require('../src/routes/login');
const auth = require('../middlewares/auth');
const { userRole } = require('../lib/user-role');

test('login and authenticated sessions preserve separate role and department values', async () => {
  const originals = { find: prisma.users.findFirst, get: redis.get, set: redis.set, del: redis.del };
  let stored;
  prisma.users.findFirst = async () => ({ id: 'user-1', username: 'operator', hash: await bcrypt.hash('TestPassword42!', 10), roleuser: 'user', departement: 'QC' });
  redis.get = async key => key.startsWith('session:') ? stored : null;
  redis.set = async (key, value) => { stored = value; };
  redis.del = async () => 1;
  const app = express();
  app.use(express.json());
  app.use('/auth', login);
  app.use('/registscan', auth,  (req, res) => res.json({ ...req.user, access: userRole(req.user) }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const response = await fetch(`${url}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'operator', password: 'TestPassword42!' }) });
    assert.equal(response.status, 200);
    const { user } = await response.json();
    assert.equal(user.roleuser, 'user');
    assert.equal(user.depart, 'QC');
    assert.equal(JSON.parse(stored).roleuser, 'user');
    const session = await fetch(`${url}/registscan`, { headers: { Cookie: 'session_id=test' } });
    assert.equal(session.status, 200);
    const body = await session.json();
    assert.equal(body.roleuser, 'user');
    assert.equal(body.depart, 'QC');
    assert.equal(body.access, 'qc');
  } finally {
    prisma.users.findFirst = originals.find;
    redis.get = originals.get;
    redis.set = originals.set;
    redis.del = originals.del;
    await new Promise(resolve => server.close(resolve));
  }
});
