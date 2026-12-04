const privilegedRoles = new Set([
  "authenticator",
  "dashboard_user",
  "postgres",
  "service_role",
  "supabase_admin",
  "supabase_auth_admin",
  "supabase_functions_admin",
  "supabase_read_only_user",
  "supabase_realtime_admin",
  "supabase_storage_admin",
]);

/** @param {string} username */
export function databaseRoleName(username) {
  try {
    return decodeURIComponent(username).split(".", 1)[0]?.toLowerCase() || null;
  } catch {
    return null;
  }
}

/** @param {string} username */
export function isPrivilegedDatabaseIdentity(username) {
  const role = databaseRoleName(username);
  return role === null || privilegedRoles.has(role);
}

/** @param {string} first @param {string} second */
export function sameDatabaseLoginIdentity(first, second) {
  const firstRole = databaseRoleName(first);
  const secondRole = databaseRoleName(second);
  return firstRole !== null && firstRole === secondRole;
}
