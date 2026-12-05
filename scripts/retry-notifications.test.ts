import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/database-tls.mjs", () => ({
  loadDatabaseTlsOptions: vi.fn((
    certificatePath: string | undefined,
    hostname: string,
    allowSystemCaFallback = false,
  ) => {
    if (!certificatePath && !allowSystemCaFallback) return { state: "missing" };
    return {
      state: "configured",
      options: {
        rejectUnauthorized: true,
        servername: hostname,
      },
    };
  }),
}));

import {
  resolveNotificationWorkerConfiguration,
  startNotificationWorker,
} from "./notification-worker-startup.mjs";

function databaseUrl(username: string, host: string, password = "fixture") {
  const url = new URL(`postgresql://${host}:5432/postgres`);
  url.username = username;
  url.password = password;
  return url.toString();
}

function stagingEnvironment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "production" as const,
    DEPLOYMENT_ENV: "staging",
    DATABASE_WORKER_URL: databaseUrl(
      "cyvora_worker_login.stagingref",
      "stage-db.example.test",
    ),
    DATABASE_WORKER_SSL: "true",
    DATABASE_SSL_CA_CERT_PATH: "/etc/secrets/staging-ca.crt",
    NOTIFICATION_WORKER_STAGE: "staging",
    NOTIFICATION_WORKER_NON_DELIVERY: "true",
    NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    NOTIFICATION_WORKER_STAGING_DATABASE_HOST: "stage-db.example.test",
    NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF: "stagingref",
    ...overrides,
  };
}

function productionEnvironment(overrides: Record<string, string> = {}) {
  return {
    NODE_ENV: "production" as const,
    DEPLOYMENT_ENV: "production",
    DATABASE_WORKER_URL: databaseUrl(
      "cyvora_worker_login.srpbpmbnfqkpaqijycqw",
      "aws-1-ap-south-1.pooler.supabase.com",
    ),
    DATABASE_WORKER_SSL: "true",
    DATABASE_SSL_CA_CERT_PATH: "",
    NOTIFICATION_WORKER_STAGE: "production",
    NOTIFICATION_WORKER_NON_DELIVERY: "false",
    NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    SMTP_HOST: "smtp.example.test",
    SMTP_PORT: "465",
    SMTP_SECURE: "true",
    SMTP_USER: "smtp-user",
    SMTP_PASSWORD: "smtp-fixture",
    FEEDBACK_FROM_EMAIL: "no-reply@example.test",
    ...overrides,
  };
}

function createStartupMocks() {
  const pool = {
    query: vi.fn(),
    end: vi.fn().mockResolvedValue(undefined),
  };
  const transporter = {
    close: vi.fn(),
    sendMail: vi.fn(),
  };
  const createPool = vi.fn(() => pool);
  const createTransporter = vi.fn(() => transporter);
  const runWorker = vi.fn().mockResolvedValue(0);
  const installShutdownHandlers = vi.fn(() => vi.fn());
  const logger = { error: vi.fn() };
  return {
    pool,
    transporter,
    createPool,
    createTransporter,
    runWorker,
    installShutdownHandlers,
    logger,
  };
}

describe("notification worker startup configuration", () => {
  it("requires the worker URL and never falls back to the application URL", () => {
    const result = resolveNotificationWorkerConfiguration({
      NODE_ENV: "test",
      DATABASE_URL: databaseUrl("cyvora_app_login", "stage-db.example.test"),
    });

    expect(result.configuration).toBeNull();
    expect(result.errors).toEqual(["DATABASE_WORKER_URL is not configured."]);
  });

  it("requires the worker TLS flag and rejects insecure URL options", () => {
    const disabled = resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_WORKER_SSL: "false",
    }));
    expect(disabled.configuration).toBeNull();
    expect(disabled.errors).toContain("DATABASE_WORKER_SSL must be true.");

    const insecureUrl = new URL(stagingEnvironment().DATABASE_WORKER_URL);
    insecureUrl.searchParams.set("sslmode", "no-verify");
    const insecure = resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_WORKER_URL: insecureUrl.toString(),
    }));
    expect(insecure.configuration).toBeNull();
    expect(insecure.errors[0]).toContain("dedicated worker login identity");
  });

  it("requires a CA certificate path in production", () => {
    const result = resolveNotificationWorkerConfiguration(productionEnvironment());

    expect(result.configuration).toBeNull();
    expect(result.errors).toEqual([
      "DATABASE_SSL_CA_CERT_PATH is missing or invalid.",
    ]);
  });

  it("rejects a worker URL that shares the application login identity", () => {
    const workerUrl = databaseUrl(
      "cyvora_worker_login.stagingref",
      "stage-db.example.test",
    );
    const result = resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_URL: workerUrl,
      DATABASE_WORKER_URL: workerUrl,
    }));

    expect(result.configuration).toBeNull();
    expect(result.errors[0]).toContain("dedicated worker login identity");
  });

  it("accepts explicit production settings with strict TLS and a dedicated worker identity", () => {
    const result = resolveNotificationWorkerConfiguration(productionEnvironment({
      DATABASE_SSL_CA_CERT_PATH: "/etc/secrets/prod-ca.crt",
    }));

    expect(result.errors).toEqual([]);
    expect(result.configuration?.mode).toBe("delivery");
    expect(result.configuration?.tlsOptions.rejectUnauthorized).toBe(true);
    expect(result.configuration?.tlsOptions.servername)
      .toBe("aws-1-ap-south-1.pooler.supabase.com");
    expect(result.configuration?.smtpConfiguration?.user).toBe("smtp-user");
  });

  it("rejects contradictory NODE_ENV before constructing worker configuration", () => {
    const result = resolveNotificationWorkerConfiguration(productionEnvironment({
      NODE_ENV: "development",
    }));

    expect(result.configuration).toBeNull();
    expect(result.errors).toEqual([
      "Notification worker mode configuration is invalid.",
    ]);
  });

  it("rejects malformed SMTP settings without returning credential values", () => {
    const result = resolveNotificationWorkerConfiguration(productionEnvironment({
      DATABASE_SSL_CA_CERT_PATH: "/etc/secrets/prod-ca.crt",
      SMTP_HOST: "smtp.example.test/path",
      SMTP_PASSWORD: "private-fixture",
    }));

    expect(result.configuration).toBeNull();
    expect(result.errors.join(" ")).toContain("SMTP configuration is invalid");
    expect(result.errors.join(" ")).not.toContain("private-fixture");
  });

  it("rejects wrong worker ports, databases, project references, and cross-environment endpoints", () => {
    const wrongPort = new URL(stagingEnvironment().DATABASE_WORKER_URL);
    wrongPort.port = "5433";
    expect(resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_WORKER_URL: wrongPort.toString(),
    })).configuration).toBeNull();

    const wrongDatabase = new URL(stagingEnvironment().DATABASE_WORKER_URL);
    wrongDatabase.pathname = "/wrong_database";
    expect(resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_WORKER_URL: wrongDatabase.toString(),
    })).configuration).toBeNull();

    expect(resolveNotificationWorkerConfiguration(stagingEnvironment({
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.srpbpmbnfqkpaqijycqw",
        "aws-1-ap-south-1.pooler.supabase.com",
      ),
    })).configuration).toBeNull();

    expect(resolveNotificationWorkerConfiguration(productionEnvironment({
      DATABASE_WORKER_URL: databaseUrl(
        "cyvora_worker_login.stagingref",
        "stage-db.example.test",
      ),
      DEPLOYMENT_ENV: "staging",
      NOTIFICATION_WORKER_STAGE: "staging",
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    })).configuration).toBeNull();
  });

  it("keeps staging non-delivery independent of SMTP configuration", () => {
    const result = resolveNotificationWorkerConfiguration(stagingEnvironment({
      SMTP_HOST: "",
      SMTP_PASSWORD: "",
    }));

    expect(result.errors).toEqual([]);
    expect(result.configuration?.mode).toBe("non_delivery");
    expect(result.configuration?.smtpConfiguration).toBeNull();
  });

  it("does not construct database or email dependencies when validation fails", async () => {
    const mocks = createStartupMocks();
    const exitCode = await startNotificationWorker({
      environment: stagingEnvironment({
        NOTIFICATION_WORKER_STAGE: "unknown",
      }),
      createPool: mocks.createPool,
      createTransporter: mocks.createTransporter,
      runWorker: mocks.runWorker,
      installShutdownHandlers: mocks.installShutdownHandlers,
      logger: mocks.logger,
    });

    expect(exitCode).toBe(2);
    expect(mocks.createPool).not.toHaveBeenCalled();
    expect(mocks.createTransporter).not.toHaveBeenCalled();
    expect(mocks.runWorker).not.toHaveBeenCalled();
    expect(mocks.installShutdownHandlers).not.toHaveBeenCalled();
    expect(mocks.pool.query).not.toHaveBeenCalled();
    expect(mocks.transporter.sendMail).not.toHaveBeenCalled();
  });

  it("selects staging non-delivery without constructing an email transport", async () => {
    const mocks = createStartupMocks();
    const exitCode = await startNotificationWorker({
      environment: stagingEnvironment(),
      createPool: mocks.createPool,
      createTransporter: mocks.createTransporter,
      runWorker: mocks.runWorker,
      installShutdownHandlers: mocks.installShutdownHandlers,
      logger: mocks.logger,
    });

    expect(exitCode).toBe(0);
    expect(mocks.createPool).toHaveBeenCalledOnce();
    expect(mocks.createTransporter).not.toHaveBeenCalled();
    expect(mocks.runWorker).toHaveBeenCalledWith(expect.objectContaining({
      mode: "non_delivery",
    }));
    expect(mocks.installShutdownHandlers).toHaveBeenCalledOnce();
  });
});
