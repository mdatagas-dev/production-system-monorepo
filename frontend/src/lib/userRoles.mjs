export const USER_ROLES = ["superuser", "user"];
const DEPARTMENT_ROLES = ["eng", "it", "ppc", "qc"];

export function accountRole(user) {
  const role = String(user?.roleuser || "").trim().toLowerCase();
  if (["admin", "superuser"].includes(role)) return "superuser";
  if (role === "user" || DEPARTMENT_ROLES.includes(role)) return "user";
  return "";
}

export function userDepartment(user) {
  const role = String(user?.roleuser || "").trim().toLowerCase();
  // Department-valued roles retain their effective access until migrated.
  if (DEPARTMENT_ROLES.includes(role)) return role === "ppc" ? "ppc" : role.toUpperCase();
  return String(user?.departement ?? user?.depart ?? "").trim();
}

export function userRole(user) {
  const role = accountRole(user);
  if (role === "superuser") return "admin";
  if (role === "user") {
    const department = userDepartment(user).toLowerCase();
    return DEPARTMENT_ROLES.includes(department) ? department : "";
  }
  return "";
}

export function canAccessMenu(user, departments, requiredRole) {
  const role = accountRole(user);
  if (!role || (requiredRole && role !== requiredRole)) return false;
  const department = userDepartment(user).toLowerCase();
  if (department === "qc") return !requiredRole && Array.isArray(departments) && departments.includes("qc");
  if (departments === "all") return true;
  if (departments.includes("admin")) return role === "superuser";
  return departments.includes(department);
}

export function canAccessPage(user, path) {
  if (path === "/auth/login") return true;
  if (userDepartment(user).toLowerCase() === "qc") return path === "/manage/scannings";
  if (path === "/dashboard" || path === "/system/changelogs" || path === "/display" || path.startsWith("/display/")) {
    return canAccessMenu(user, "all");
  }
  const pages = [
    ["/master/users", ["it"]],
    ["/master/models", ["eng"]],
    ["/master/lines", ["eng"]],
    ["/master/bomlists", ["eng"]],
    ["/master/uph", ["admin"]],
    ["/system/pins", ["it"]],
    ["/manage/scannings", ["ppc", "it", "qc"]],
    ["/manage/datascans", ["it"]],
    ["/manage/repairs", ["qc"], "superuser"],
  ];
  const rule = pages.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  if (!rule) return canAccessMenu(user, "all");
  if (rule[0] === "/manage/scannings" && userDepartment(user).toLowerCase() === "qc") return path === rule[0];
  return canAccessMenu(user, rule[1], rule[2]);
}
