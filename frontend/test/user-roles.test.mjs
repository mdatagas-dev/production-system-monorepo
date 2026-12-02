import test from 'node:test';
import assert from 'node:assert/strict';
import { userRole, canAccessMenu, accountRole, userDepartment, USER_ROLES } from '../src/lib/userRoles.mjs';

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


test('account roles and departments remain separate without changing effective access', () => {
  assert.deepEqual(USER_ROLES, ['superuser', 'user']);
  for (const department of ['ENG', 'IT', 'ppc', 'QC']) {
    const user = { roleuser: 'user', departement: department };
    assert.equal(accountRole(user), 'user');
    assert.equal(userDepartment(user), department);
    assert.equal(userRole(user), department.toLowerCase());
    assert.equal(canAccessMenu(user, [department.toLowerCase()]), true);
    assert.equal(canAccessMenu(user, ['admin']), false);
  }
  assert.equal(accountRole({ roleuser: 'superuser', departement: 'QC' }), 'superuser');
  assert.equal(canAccessMenu({ roleuser: 'superuser', departement: 'QC' }, ['admin']), true);
  assert.equal(userRole({ roleuser: 'user', departement: 'Warehouse' }), '');
  assert.equal(userDepartment({ roleuser: 'IT', departement: 'QC' }), 'IT');
});


test('QC navigation excludes general and repair menus', () => {
  for (const user of [{ roleuser: 'QC' }, { roleuser: 'user', departement: 'QC' }]) {
    assert.equal(canAccessMenu(user, 'all'), false);
    assert.equal(canAccessMenu(user, ['ppc', 'it', 'qc']), true);
    assert.equal(canAccessMenu(user, ['admin']), false);
    assert.equal(canAccessMenu(user, ['it']), false);
  }
  assert.equal(canAccessMenu({ roleuser: 'superuser', departement: 'QC' }, 'all'), true);
});
