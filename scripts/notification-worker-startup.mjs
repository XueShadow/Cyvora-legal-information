import { readSmtpConfiguration } from "./smtp-config.mjs";
import {
  WORKER_DATABASE_LOGIN_ROLE,
  isExpectedDatabaseLoginRole,
  isPrivilegedDatabaseIdentity,
  matchesDatabaseEndpoint,
  normalizePostgresUrlForVerifiedTls,
  sameDatabaseLoginIdentity,
} from "../src/lib/database-identity.mjs";
import { loadDatabaseTlsOptions } from "../src/lib/database-tls.mjs";
import {
  installWorkerShutdownHandlers,
  resolveNotificationWorkerMode,
  runNotificationWorker,
} from "./notification-worker-lifecycle.mjs";
import {
  APPROVED_DATABASE_NAME,
  APPROVED_DATABASE_PORT,
  PRODUCTION_DATABASE_HOST,
  PRODUCTION_DATABASE_PROJECT_REF,
} from "../src/lib/deployment-policy.mjs";

/**
 * @typedef {{
 *   mode: "non_delivery",
 *   verifiedDatabaseUrl: string,
 *   tlsOptions: import("node:tls").ConnectionOptions,
 *   smtpConfiguration: null
 * } | {
 *   mode: "delivery",
 *   verifiedDatabaseUrl: string,
 *   tlsOptions: import("node:tls").ConnectionOptions,
 *   smtpConfiguration: NonNullable<ReturnType<typeof readSmtpConfiguration>["config"]>
 * }} WorkerStartupConfiguration
 */

/**
 * @param {NodeJS.ProcessEnv} environment
 * @returns {{ configuration: WorkerStartupConfiguration | null, errors: string[] }}
 */
export function resolveNotificationWorkerConfiguration(environment = process.env) {
  const databaseUrl = environment.DATABASE_WORKER_URL?.trim();
  if (!databaseUrl) {
    return {
      configuration: null,
      errors: ["DATABASE_WORKER_URL is not configured."],
    };
  }

  const mode = resolveNotificationWorkerMode(environment);
  if (!mode) {
    return {
      configuration: null,
      errors: ["Notification worker mode configuration is invalid."],
    };
  }

  let verifiedDatabaseUrl;
  try {
    const parsed = new URL(databaseUrl);
    verifiedDatabaseUrl = normalizePostgresUrlForVerifiedTls(databaseUrl);
    if (!["postgres:", "postgresql:"].includes(parsed.protocol) ||
        !parsed.hostname || !parsed.username || !parsed.password ||
        !parsed.pathname.slice(1) || verifiedDatabaseUrl === null) {
      throw new Error("Invalid");
    }
    if (isPrivilegedDatabaseIdentity(parsed.username) ||
        !isExpectedDatabaseLoginRole(parsed.username, WORKER_DATABASE_LOGIN_ROLE)) {
      throw new Error("Unexpected identity");
    }
    const applicationUrl = environment.DATABASE_URL?.trim();
    if (applicationUrl &&
        sameDatabaseLoginIdentity(new URL(applicationUrl).username, parsed.username)) {
      throw new Error("Shared identity");
    }
    const staging = mode === "non_delivery";
    const expectedHost = staging
      ? environment.NOTIFICATION_WORKER_STAGING_DATABASE_HOST?.trim()
      : PRODUCTION_DATABASE_HOST;
    const expectedProjectRef = staging
      ? environment.NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF?.trim()
      : PRODUCTION_DATABASE_PROJECT_REF;
    if (!expectedHost || !expectedProjectRef ||
        !matchesDatabaseEndpoint(parsed, {
          host: expectedHost,
          projectRef: expectedProjectRef,
          port: APPROVED_DATABASE_PORT,
          database: APPROVED_DATABASE_NAME,
        })) {
      throw new Error("Unexpected endpoint");
    }
  } catch {
    return {
      configuration: null,
      errors: [
        "DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity.",
      ],
    };
  }

  if (environment.DATABASE_WORKER_SSL !== "true") {
    return {
      configuration: null,
      errors: ["DATABASE_WORKER_SSL must be true."],
    };
  }

  const tlsConfiguration = loadDatabaseTlsOptions(
    environment.DATABASE_SSL_CA_CERT_PATH,
    new URL(verifiedDatabaseUrl).hostname,
    environment.NODE_ENV === "development" || environment.NODE_ENV === "test",
  );
  if (tlsConfiguration.state !== "configured") {
    return {
      configuration: null,
      errors: ["DATABASE_SSL_CA_CERT_PATH is missing or invalid."],
    };
  }

  if (mode === "non_delivery") {
    return {
      configuration: {
        mode,
        verifiedDatabaseUrl,
        tlsOptions: tlsConfiguration.options,
        smtpConfiguration: null,
      },
      errors: [],
    };
  }

  const smtpConfiguration = readSmtpConfiguration(environment);
  if (smtpConfiguration.missing.length) {
    return {
      configuration: null,
      errors: [
        `Notification retry is missing SMTP configuration: ${smtpConfiguration.missing.join(", ")}.`,
      ],
    };
  }
  if (smtpConfiguration.invalid.length || !smtpConfiguration.config) {
    return {
      configuration: null,
      errors: [
        "Notification retry SMTP configuration is invalid.",
        ...smtpConfiguration.invalid.map((message) => `- ${message}`),
      ],
    };
  }

  return {
    configuration: {
      mode,
      verifiedDatabaseUrl,
      tlsOptions: tlsConfiguration.options,
      smtpConfiguration: smtpConfiguration.config,
    },
    errors: [],
  };
}

/**
 * @param {object} options
 * @param {NodeJS.ProcessEnv} [options.environment]
 * @param {(configuration: import("pg").PoolConfig) => Pick<import("pg").Pool, "query" | "end">} options.createPool
 * @param {(configuration: NonNullable<ReturnType<typeof readSmtpConfiguration>["config"]>) => Pick<import("nodemailer").Transporter, "sendMail" | "close">} options.createTransporter
 * @param {typeof runNotificationWorker} [options.runWorker]
 * @param {typeof installWorkerShutdownHandlers} [options.installShutdownHandlers]
 * @param {Pick<Console, "error">} [options.logger]
 */
export async function startNotificationWorker({
  environment = process.env,
  createPool,
  createTransporter,
  runWorker = runNotificationWorker,
  installShutdownHandlers = installWorkerShutdownHandlers,
  logger = console,
}) {
  const result = resolveNotificationWorkerConfiguration(environment);
  if (!result.configuration) {
    for (const error of result.errors) logger.error(error);
    return 2;
  }

  const { mode, verifiedDatabaseUrl, tlsOptions, smtpConfiguration } =
    result.configuration;
  const transporter = mode === "non_delivery"
    ? { close() {} }
    : createTransporter(smtpConfiguration);
  const pool = createPool({
    connectionString: verifiedDatabaseUrl,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    ssl: tlsOptions,
  });
  const removeShutdownHandlers = installShutdownHandlers();
  try {
    return await runWorker({ pool, transporter, mode, environment });
  } finally {
    removeShutdownHandlers();
  }
}
