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

export const APP_DATABASE_LOGIN_ROLE = "cyvora_app_login";
export const WORKER_DATABASE_LOGIN_ROLE = "cyvora_worker_login";

/** @param {string} value @returns {string | null} */
export function normalizePostgresUrlForVerifiedTls(value) {
  const parsed = new URL(value);
  const sslModes = parsed.searchParams.getAll("sslmode").map((mode) => mode.toLowerCase());
  const sslOptions = parsed.searchParams.getAll("ssl").map((option) => option.toLowerCase());

  if (sslModes.some((mode) => !["require", "verify-full"].includes(mode)) ||
      sslOptions.some((option) => !["1", "true"].includes(option)) ||
      [
        "uselibpqcompat",
        "sslrootcert",
        "sslcert",
        "sslkey",
        "sslpassword",
        "sslnegotiation",
      ].some((parameter) => parsed.searchParams.has(parameter))) {
    return null;
  }

  parsed.searchParams.delete("sslmode");
  parsed.searchParams.delete("ssl");
  return parsed.toString();
}

/** @param {string} username */
export function databaseRoleName(username) {
  try {
    const parts = decodeURIComponent(username).toLowerCase().split(".");
    if (!parts[0] || parts.length > 2 || (parts.length === 2 && !parts[1])) {
      return null;
    }
    return parts[0];
  } catch {
    return null;
  }
}

/** @param {string} username @param {string} expectedRole */
export function isExpectedDatabaseLoginRole(username, expectedRole) {
  return databaseRoleName(username) === expectedRole;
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
