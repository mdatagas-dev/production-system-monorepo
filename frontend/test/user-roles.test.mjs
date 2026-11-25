import test from 'node:test';
import assert from 'node:assert/strict';
import { userRole, canAccessMenu } from '../src/lib/userRoles.mjs';

test('Admin can open every menu and department roles keep their own access', () => {
  for (const role of ['Admin', 'admin', 'superuser']) {
    assert.equal(canAccessMenu({ roleuser: role }, ['eng']), true);
    assert.equal(canAccessMenu({ roleuser: role }, ['admin']), true);
  }
  for (const role of ['ENG', 'IT', 'ppc', 'QC']) {
    assert.equal(userRole({ roleuser: role, depart: 'other' }), role.toLowerCase());
    assert.equal(canAccessMenu({ roleuser: role }, [role.toLowerCase()]), true);
    assert.equal(canAccessMenu({ roleuser: role }, ['admin']), false);
  }
  assert.equal(canAccessMenu({ roleuser: 'ENG', depart: 'QC' }, ['qc']), false);
  assert.equal(canAccessMenu({ roleuser: 'user', depart: 'ENG' }, ['eng']), true);
  assert.equal(canAccessMenu({ roleuser: 'unknown' }, ['it']), false);
});
