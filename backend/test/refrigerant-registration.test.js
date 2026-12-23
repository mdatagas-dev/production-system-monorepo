const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const prisma = require('../lib/prisma');
const router = require('../src/routes/rgscan');
const { SCAN_FIELDS } = require('../lib/scan-validation');

test('create and edit refrigerant registrations preserve configured samples and accept SN-only input', async () => {
  const originals = [];
  const stub = (model, method, value) => {
    originals.push([prisma[model], method, prisma[model][method]]);
    prisma[model][method] = value;
  };
  let persisted;
  stub('model', 'findFirst', async () => ({ model: 'AC01', unit_type: 'ODU' }));
  stub('bomlist', 'findMany', async () => [{ id: 'bom' }] );
  stub('registscan', 'findUnique', async () => ({ id: 'registration', is_rework: false, use_scale: false }));
  for (const method of ['create', 'update']) {
    stub('registscan', method, async ({ data }) => { persisted = data; return data; });
  }
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.user = { departement: 'IT' }; next(); });
  app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const body = {
      model: 'AC01', unit_type: 'ODU', order_number: 'ORDER', po_number: 'PO',
      subline: 'LINE ODU REFRIGERANT', userid: 'operator', use_scale: false,
      ...Object.fromEntries(SCAN_FIELDS.map(key => [key, 'SN1234'])),
    };
    for (const [method, path, status] of [['POST', '/post', 201], ['PUT', '/edit/registration', 200]]) {
      const request = data => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
      });
      assert.equal((await request(body)).status, status);
      assert.equal(persisted.sn, 'SN1234');
      for (const key of SCAN_FIELDS) assert.equal(persisted[key], 'SN1234');
      const snOnly = { ...body };
      for (const key of SCAN_FIELDS.filter(key => key !== 'sn')) delete snOnly[key];
      assert.equal((await request(snOnly)).status, status);
      assert.equal(persisted.sn, 'SN1234');
      for (const key of SCAN_FIELDS.filter(key => key !== 'sn')) assert.equal(persisted[key], '');
      assert.equal((await request({ ...snOnly, sn: '', sn_motor: 'MT1234' })).status, status);
      assert.equal(persisted.sn_motor, 'MT1234');
    }
  } finally {
    for (const [model, method, original] of originals) model[method] = original;
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
});
