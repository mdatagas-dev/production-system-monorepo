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

export function canAccessMenu(user, roles) {
  const role = userRole(user);
  if (role === "qc") return Array.isArray(roles) && roles.includes("qc");
  return role === "admin" || roles === "all" || roles.includes(role);
}
