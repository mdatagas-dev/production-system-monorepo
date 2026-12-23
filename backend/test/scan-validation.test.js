const test = require('node:test');
const assert = require('node:assert/strict');
const { validateScan } = require('../lib/scan-validation');

const registration = { sn: 'SN1234', sn_motor: 'MT1234', pcb_idu: 'PC1234' };

test('rejects all invalid components in one validation error', () => {
  assert.throws(() => validateScan({ sn: 'SN1234', sn_motor: 'XXXXXX', pcb_idu: 'YYYYYY' }, registration), error => {
    assert.equal(error.status, 400);
    const errors = error.message.split('\n');
    assert.equal(errors.length, 2);
    assert.deepEqual(errors, ['Motor salah', 'PCB IDU salah']);
    return true;
  });
});

test('missing fields do not prevent remaining fields from being checked', () => {
  assert.throws(() => validateScan({ sn: 'SN1234', pcb_idu: 'PC' }, registration), error => {
    assert.match(error.message, /sn_motor wajib/);
    assert.match(error.message, /Panjang pcb_idu/);
    return true;
  });
});

test('valid scans, unconfigured fields, and rework samples retain their behavior', () => {
  assert.doesNotThrow(() => validateScan(registration, { ...registration, frame_pcb: '-' }));
  assert.doesNotThrow(() => validateScan({ sn: 'SN1234' }, { sn: 'sn1234', is_rework: true }));
  assert.throws(() => validateScan({}, { sn: '-' }), /minimal satu/);
  assert.throws(() => validateScan({ sn: 'SN!234' }, { sn: 'SN1234' }), /karakter tidak valid/);
});
