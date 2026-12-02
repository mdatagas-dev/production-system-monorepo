const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const router = require('../src/routes/repair');

test('repair access requires both superuser role and QC department', async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.user = { depart: req.get('x-department'), roleuser: req.get('x-role') };
    next();
  });
  app.use('/repair', router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    for (const [department, role, expected] of [
      ['QC', 'user', 403], ['IT', 'admin', 403], ['IT', 'superuser', 403], ['QC', 'superuser', 400],
      ['IT', 'user', 403], ['', 'QC', 403], ['QC', 'ENG', 403], ['', 'Admin', 403], ['', '', 403],
    ]) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/repair`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-department': department, 'x-role': role }, body: '{}',
      });
      assert.equal(response.status, expected, `${department}/${role}`);
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
