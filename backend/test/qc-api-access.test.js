const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/index');
const redis = require('../src/config/redis');
const prisma = require('../lib/prisma');

test('authenticated QC requests cannot access other modules or production APIs', async () => {
  const originalGet = redis.get;
  const originalQuery = prisma.$queryRawUnsafe;
  let session = { id: 'qc-user', roleuser: 'user', depart: 'QC' };
  redis.get = async () => JSON.stringify(session);
  prisma.$queryRawUnsafe = async sql => sql.includes('COUNT(id)') ? [{ count: 0 }] : [];
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const headers = { Cookie: 'session_id=qc-test', 'Content-Type': 'application/json' };
  try {
    for (const role of [{ roleuser: 'user', depart: 'QC' }, { roleuser: 'QC' }]) {
      session = { id: 'qc-user', ...role };
      for (const path of ['/users', '/users/password/test', '/model', '/line', '/bomlist', '/uph', '/pin', '/meta/categories', '/repair', '/rdps/dashboard', '/rdps/scan', '/rdps/export-scan-history', '/registscan/checkregist']) {
        assert.equal((await fetch(base + path, { headers })).status, 403, path);
      }
      assert.equal((await fetch(`${base}/registscan`, { headers, method: 'POST', body: '{}' })).status, 403);
      assert.equal((await fetch(`${base}/registscan?is_rework=true`, { headers })).status, 200);
    }
  } finally {
    redis.get = originalGet;
    prisma.$queryRawUnsafe = originalQuery;
    await new Promise(resolve => server.close(resolve));
  }
});
