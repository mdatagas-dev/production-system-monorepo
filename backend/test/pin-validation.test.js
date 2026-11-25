const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pinRouter = require('../src/routes/pin');

test('PIN creation rejects invalid values before accessing the database', async () => {
  const app = express();
  app.use(express.json());
  app.use('/pin', pinRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    for (const pin of ['123456', 123456, '', '-1', '1.2', '1e3', 'abc', null, {}, undefined]) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/pin/post`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, date: '2026-11-17' }) });
      assert.equal(response.status, 400, JSON.stringify(pin));
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
});
