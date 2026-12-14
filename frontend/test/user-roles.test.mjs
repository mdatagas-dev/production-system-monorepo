import test from 'node:test';
import assert from 'node:assert/strict';
import { userRole, canAccessMenu, canAccessPage, accountRole, userDepartment, USER_ROLES } from '../src/lib/userRoles.mjs';

test('roles and departments remain separate, including legacy accounts', () => {
  assert.deepEqual(USER_ROLES, ['superuser', 'user']);
  for (const department of ['ENG', 'IT', 'ppc', 'QC']) {
    const user = { roleuser: 'user', departement: department };
    assert.equal(accountRole(user), 'user');
    assert.equal(userDepartment(user), department);
    assert.equal(userRole(user), department.toLowerCase());
    assert.equal(userRole({ roleuser: department, depart: 'other' }), department.toLowerCase());
  }
  assert.equal(accountRole({ roleuser: 'admin' }), 'superuser');
  assert.equal(userRole({ roleuser: 'superuser', departement: 'QC' }), 'admin');
});

test('superusers follow their department menus and only gain UPH through their role', () => {
  for (const roleuser of ['user', 'superuser']) {
    for (const department of ['eng', 'it', 'ppc', 'qc']) {
      const user = { roleuser, departement: department };
      assert.equal(canAccessMenu(user, ['admin']), roleuser === 'superuser' && department !== 'qc');
      assert.equal(canAccessMenu(user, ['eng']), department === 'eng');
      assert.equal(canAccessMenu(user, ['it']), department === 'it');
      assert.equal(canAccessMenu(user, ['ppc', 'it', 'qc']), department !== 'eng');
      assert.equal(canAccessMenu(user, ['qc'], 'superuser'), false);
      assert.equal(canAccessMenu(user, 'all'), department !== 'qc');
      assert.equal(canAccessPage(user, '/master/models/create'), department === 'eng');
      assert.equal(canAccessPage(user, '/master/users'), department === 'it');
      assert.equal(canAccessPage(user, '/manage/datascans'), department === 'it');
      assert.equal(canAccessPage(user, '/master/uph'), roleuser === 'superuser' && department !== 'qc');
      assert.equal(canAccessPage(user, '/manage/scannings/scan/test'), ['it', 'ppc'].includes(department));
      assert.equal(canAccessPage(user, '/manage/repairs'), false);
    }
  }
  assert.equal(canAccessMenu({ roleuser: 'unknown', depart: 'IT' }, ['it']), false);
  assert.equal(canAccessPage({ roleuser: 'QC' }, '/dashboard'), false);
});
