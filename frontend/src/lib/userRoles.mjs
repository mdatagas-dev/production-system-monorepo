export const USER_ROLES = ["admin", "ENG", "IT", "ppc", "QC"];

export function userRole(user) {
  const role = String(user?.roleuser || "").trim().toLowerCase();
  if (["admin", "superuser"].includes(role)) return "admin";
  if (["eng", "it", "ppc", "qc"].includes(role)) return role;
  // Preserve access for accounts created before department-based roles.
  if (role === "user") {
    const legacyRole = String(user?.depart ?? user?.departement ?? "").trim().toLowerCase();
    return ["eng", "it", "ppc", "qc"].includes(legacyRole) ? legacyRole : "";
  }
  return "";
}

export function canAccessMenu(user, roles) {
  const role = userRole(user);
  return role === "admin" || roles === "all" || roles.includes(role);
}
