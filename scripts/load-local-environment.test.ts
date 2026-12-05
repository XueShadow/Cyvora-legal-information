import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const loaderPath = fileURLToPath(new URL("./load-local-environment.mjs", import.meta.url));
const loaderUrl = pathToFileURL(loaderPath).href;
function connectionUrl(username: string, password: string) {
  const url = new URL("postgresql://db.example.test:5432/postgres");
  url.username = username;
  url.password = password;
  return url.toString();
}

const probe = `
  import { loadLocalEnvironment } from ${JSON.stringify(loaderUrl)};
  loadLocalEnvironment(process.cwd());
  const app = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  const worker = process.env.DATABASE_WORKER_URL
    ? new URL(process.env.DATABASE_WORKER_URL)
    : null;
  console.log(JSON.stringify({
    appRole: app ? decodeURIComponent(app.username).split(".")[0] : "",
    workerRole: worker ? decodeURIComponent(worker.username).split(".")[0] : "",
    appTls: process.env.DATABASE_SSL === "true",
    workerTls: process.env.DATABASE_WORKER_SSL === "true",
    sameIdentity: app && worker &&
      decodeURIComponent(app.username).split(".")[0] ===
        decodeURIComponent(worker.username).split(".")[0],
  }));
`;

function runProbe(
  directory: string,
  nodeEnv: "development" | "production" | "test",
) {
  const safeSystemEnvironment = Object.fromEntries(
    ["PATH", "SystemRoot", "WINDIR", "TEMP", "TMP"]
      .filter((name) => process.env[name])
      .map((name) => [name, process.env[name] as string]),
  );
  return spawnSync(process.execPath, ["--input-type=module", "-e", probe], {
    cwd: directory,
    encoding: "utf8",
    env: { ...safeSystemEnvironment, NODE_ENV: nodeEnv },
  });
}

describe("local environment loading", () => {
  it("loads distinct application and worker settings from .env.local", () => {
    const directory = mkdtempSync(join(tmpdir(), "cyvora-env-loader-"));
    writeFileSync(
      join(directory, ".env.local"),
      [
        `DATABASE_URL=${connectionUrl("cyvora_app_login", "app-fixture")}`,
        "DATABASE_SSL=true",
        `DATABASE_WORKER_URL=${connectionUrl("cyvora_worker_login", "worker-fixture")}`,
        "DATABASE_WORKER_SSL=true",
      ].join("\n"),
    );

    try {
      const result = runProbe(directory, "development");
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout)).toEqual({
        appRole: "cyvora_app_login",
        workerRole: "cyvora_worker_login",
        appTls: true,
        workerTls: true,
        sameIdentity: false,
      });
      expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not load local environment files in production", () => {
    const directory = mkdtempSync(join(tmpdir(), "cyvora-env-loader-"));
    writeFileSync(
      join(directory, ".env.local"),
      `DATABASE_WORKER_URL=${connectionUrl("cyvora_worker_login", "worker-fixture")}`,
    );

    try {
      const result = runProbe(directory, "production");
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('"workerRole":""');
      expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not load local environment files in tests", () => {
    const directory = mkdtempSync(join(tmpdir(), "cyvora-env-loader-"));
    writeFileSync(
      join(directory, ".env.local"),
      `DATABASE_WORKER_URL=${connectionUrl("cyvora_worker_login", "worker-fixture")}`,
    );

    try {
      const result = runProbe(directory, "test");
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('"workerRole":""');
      expect(`${result.stdout}${result.stderr}`).not.toContain("fixture");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
