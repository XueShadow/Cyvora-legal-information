import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scriptPath = fileURLToPath(new URL("./retry-notifications.mjs", import.meta.url));
const databaseUrl = (user: string, password: string) =>
  ["postgres", "ql://", user, ":", password, "@db.example.test:5432/cyvora"].join("");

function runWorker(environment: Record<string, string>) {
  const safeSystemEnvironment = Object.fromEntries(
    ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]
      .filter((name) => process.env[name])
      .map((name) => [name, process.env[name] as string]),
  );
  return spawnSync(process.execPath, [scriptPath], {
    encoding: "utf8",
    env: { ...safeSystemEnvironment, NODE_ENV: "test", ...environment },
  });
}

describe("notification worker startup requirements", () => {
  it("does not fall back to the application database URL", () => {
    const result = runWorker({
      DATABASE_URL: databaseUrl("cyvora_app_login", "fixture"),
      DATABASE_WORKER_URL: "",
      DATABASE_WORKER_SSL: "true",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("DATABASE_WORKER_URL is not configured");
    expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
  });

  it("rejects worker database connections without TLS", () => {
    const result = runWorker({
      DATABASE_WORKER_URL: databaseUrl("cyvora_worker_login", "fixture"),
      DATABASE_WORKER_SSL: "false",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("DATABASE_WORKER_SSL must be true");
    expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
  });

  it.each([
    ["sslmode=disable", "DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity."],
    ["ssl=false", "DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity."],
    ["sslrootcert=%2Ftmp%2Froot.crt", "DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity."],
  ])("rejects insecure or unsupported TLS URL option %s", (option, message) => {
    const result = runWorker({
      DATABASE_WORKER_URL: `${databaseUrl("cyvora_worker_login", "fixture")}?${option}`,
      DATABASE_WORKER_SSL: "true",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain(message);
    expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
  });

  it("rejects a privileged Supabase pooler identity before connecting", () => {
    const result = runWorker({
      DATABASE_WORKER_URL: databaseUrl("service_role.projectref", "fixture"),
      DATABASE_WORKER_SSL: "true",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("DATABASE_WORKER_URL is invalid or does not use the dedicated worker login identity.");
    expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
  });

  it("rejects the worker NOLOGIN shell instead of a dedicated login identity", () => {
    const result = runWorker({
      DATABASE_WORKER_URL: databaseUrl("cyvora_website_worker_login", "fixture"),
      DATABASE_WORKER_SSL: "true",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("dedicated worker login identity");
    expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
  });

  it("rejects malformed custom SMTP configuration without printing credentials", () => {
    const result = runWorker({
      DATABASE_WORKER_URL: databaseUrl("cyvora_worker_login", "fixture"),
      DATABASE_WORKER_SSL: "true",
      SMTP_HOST: "smtp.custom.example.test/path",
      SMTP_PORT: "587",
      SMTP_SECURE: "false",
      SMTP_USER: "custom-smtp-user",
      SMTP_PASSWORD: "private-fixture",
      FEEDBACK_FROM_EMAIL: "no-reply@example.test",
    });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("SMTP_HOST");
    expect(result.stderr).not.toContain("private-fixture");
  });
});
