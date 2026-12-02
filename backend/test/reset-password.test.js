const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const users = require('../src/routes/users');

test('the removed password reset endpoint returns 404', async () => {
  const app = express();
  app.use('/users', users);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/users/reset-password/11111111-1111-4111-8111-111111111111`, { method: 'POST' });
    assert.equal(response.status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
