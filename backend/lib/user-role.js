const USER_ROLES = ["superuser", "user"];
const DEPARTMENT_ROLES = ["eng", "it", "ppc", "qc"];

function accountRole(user) {
  const role = String(user?.roleuser || "").trim().toLowerCase();
  if (["admin", "superuser"].includes(role)) return "superuser";
  if (role === "user" || DEPARTMENT_ROLES.includes(role)) return "user";
  return "";
}

function userDepartment(user) {
  const role = String(user?.roleuser || "").trim().toLowerCase();
  // Department-valued roles retain their effective access until migrated.
  if (DEPARTMENT_ROLES.includes(role)) return role === "ppc" ? "ppc" : role.toUpperCase();
  return String(user?.departement ?? user?.depart ?? "").trim();
}

function userRole(user) {
  const role = accountRole(user);
  if (role === "superuser") return "admin";
  if (role === "user") {
    const department = userDepartment(user).toLowerCase();
    return DEPARTMENT_ROLES.includes(department) ? department : "";
  }
  return "";
}

module.exports = { userRole, accountRole, userDepartment, USER_ROLES };
