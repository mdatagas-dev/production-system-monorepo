const { accountRole, userDepartment } = require('./user-role');

function canAccessApi(user, baseUrl, path, method, query = {}) {
  const role = accountRole(user);
  if (!role) return false;
  const department = userDepartment(user).toLowerCase();
  const isRead = ['GET', 'HEAD'].includes(method);
  const route = path.toLowerCase().replace(/\/+$/, '') || '/';
  const module = baseUrl.toLowerCase();
  const scanningDepartment = ['it', 'ppc'].includes(department);
  if (department === 'qc') {
    return isRead && ((module === '/registscan' && route === '/') || (module === '/rdps' && route === '/history'));
  }
  switch (module) {
    case '/users':
      return department === 'it' || (isRead && route === '/' && !!user.id && query.keyword === user.id);
    case '/model':
      return department === 'eng' || (isRead && (scanningDepartment || role === 'superuser'));
    case '/bomlist':
      return department === 'eng' || (isRead && scanningDepartment);
    case '/line':
      return department === 'eng' || isRead;
    case '/meta':
      return isRead;
    case '/uph':
      return role === 'superuser';
    case '/pin':
      return department === 'it' || (scanningDepartment && method === 'POST' && route === '/compare');
    case '/registscan':
      return scanningDepartment || (department === 'qc' && isRead && route === '/');
    case '/rdps':
      if (['/total-po-scan', '/export-scan-history', '/export-odf-po-detail'].includes(route)) return isRead && department === 'it';
      return (isRead && route === '/dashboard') || scanningDepartment || (department === 'qc' && isRead && route === '/history');
    case '/repair':
      return department === 'qc' && role === 'superuser';
    default:
      return false;
  }
}

module.exports = { canAccessApi };
