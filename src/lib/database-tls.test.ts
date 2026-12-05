import { X509Certificate } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rootCertificates } from "node:tls";
import { afterEach, describe, expect, it } from "vitest";
import { loadDatabaseTlsOptions } from "./database-tls.mjs";

let directory: string | undefined;

afterEach(() => {
  if (directory) rmSync(directory, { recursive: true, force: true });
  directory = undefined;
});

function writeCertificate(contents: string) {
  directory = mkdtempSync(join(tmpdir(), "cyvora-database-tls-"));
  const certificatePath = join(directory, "supabase-root.crt");
  writeFileSync(certificatePath, contents);
  return certificatePath;
}

describe("database TLS configuration", () => {
  it("fails closed when the required certificate path is missing", () => {
    expect(loadDatabaseTlsOptions(undefined, "db.example.test")).toEqual({
      state: "missing",
    });
  });

  it("fails closed when the certificate is invalid", () => {
    const certificatePath = writeCertificate("not a PEM certificate");
    expect(loadDatabaseTlsOptions(certificatePath, "db.example.test")).toEqual({
      state: "invalid",
    });
  });

  it("fails closed when the configured certificate file does not exist", () => {
    const certificatePath = join(tmpdir(), "cyvora-missing-database-ca.crt");
    expect(loadDatabaseTlsOptions(certificatePath, "db.example.test")).toEqual({
      state: "invalid",
    });
  });

  it("rejects relative certificate paths", () => {
    expect(loadDatabaseTlsOptions("certs/root.crt", "db.example.test")).toEqual({
      state: "invalid",
    });
  });

  it("creates strict TLS options from a valid CA certificate", () => {
    const ca = rootCertificates.find((pem) => {
      const certificate = new X509Certificate(pem);
      const now = Date.now();
      return certificate.ca &&
        Date.parse(certificate.validFrom) <= now &&
        Date.parse(certificate.validTo) >= now;
    });
    if (!ca) throw new Error("No valid system CA certificate is available for this test.");

    const certificatePath = writeCertificate(ca);
    const result = loadDatabaseTlsOptions(certificatePath, "db.example.test");
    expect(result.state).toBe("configured");
    if (result.state !== "configured") throw new Error("TLS configuration was not created.");
    expect(result.options).toEqual(expect.objectContaining({
      ca,
      checkServerIdentity: expect.any(Function),
      minVersion: "TLSv1.2",
      rejectUnauthorized: true,
      servername: "db.example.test",
    }));
  });

  it("allows strict system trust fallback only when explicitly permitted", () => {
    const result = loadDatabaseTlsOptions(undefined, "db.example.test", true);
    expect(result.state).toBe("configured");
    if (result.state !== "configured") throw new Error("TLS fallback was not configured.");
    expect(result.options).toEqual(expect.objectContaining({
      checkServerIdentity: expect.any(Function),
      minVersion: "TLSv1.2",
      rejectUnauthorized: true,
      servername: "db.example.test",
    }));
    expect(result.options.ca).toBeUndefined();
  });
});
