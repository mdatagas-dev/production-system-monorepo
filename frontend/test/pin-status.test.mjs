import test from 'node:test';
import assert from 'node:assert/strict';
import { pinStatus } from '../src/lib/pinStatus.mjs';

test('PIN validity matches the backend WIB calendar date and midnight boundary', () => {
  const pin = '2026-11-17T00:00:00.000Z';
  assert.equal(pinStatus(pin, '2026-11-16T16:59:59Z'), 'scheduled');
  assert.equal(pinStatus(pin, '2026-11-16T17:00:00Z'), 'active');
  assert.equal(pinStatus(pin, '2026-11-17T16:59:59Z'), 'active');
  assert.equal(pinStatus(pin, '2026-11-17T17:00:00Z'), 'expired');
  for (const date of [null, '', 'invalid']) assert.equal(pinStatus(date), 'unknown');
});
