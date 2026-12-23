import test from 'node:test';
import assert from 'node:assert/strict';
import { collectScanErrors } from '../src/lib/scanValidation.mjs';

const registration = { sn: 'SN1234', sn_motor: 'MT1234', pcb_idu: 'PC1234' };

test('collects both rejected components while keeping a valid SN out of the errors', () => {
  const errors = collectScanErrors({ sn: 'SN1234', sn_motor: 'XXXXXX', pcb_idu: 'YYYYYY' }, registration);
  assert.equal(errors.length, 2);
  assert.deepEqual(errors, ['PCB IDU salah', 'Motor salah']);
});

test('collects carton and BOM failures together without duplicate messages', () => {
  const errors = collectScanErrors(
    { sn: 'SN1234', sn_carton: 'SN1235', sn_motor: 'MT1234', pcb_idu: 'PC1234' },
    { ...registration, sn_carton: 'SN1234' },
    [{ sn_motor: 'OTHER', pcb_idu: 'OTHER' }, { sn_motor: 'OTHER' }],
  );
  assert.equal(errors.length, 3);
  assert(errors.some(error => error.includes('SN CARTON')));
  assert(errors.some(error => error.includes('bomlist sn_motor')));
  assert(errors.some(error => error.includes('bomlist pcb_idu')));
});

test('accepts valid scans and ignores unconfigured fields', () => {
  assert.deepEqual(collectScanErrors({ ...registration, frame_pcb: 'wrong' }, { ...registration, frame_pcb: '-' }), []);
});

test('reports each invalid component once even when it also fails the BOM check', () => {
  const errors = collectScanErrors(
    { sn: 'SN1234', sn_motor: 'XXXXXX', pcb_idu: 'YYYYYY' }, registration,
    [{ sn_motor: 'MT', pcb_idu: 'PC' }],
  );
  assert.equal(errors.length, 2);
});

test('reports missing and incorrect length fields together', () => {
  const errors = collectScanErrors({ sn: 'SN1234', pcb_idu: 'PC' }, registration);
  assert.equal(errors.length, 2);
  assert(errors.some(error => error.includes('sn_motor wajib')));
  assert(errors.some(error => error.includes('Panjang pcb_idu')));
});

test('preserves rework case normalization', () => {
  assert.deepEqual(collectScanErrors({ sn: 'sn1234' }, { sn: 'SN1234', is_rework: true }), []);
});
