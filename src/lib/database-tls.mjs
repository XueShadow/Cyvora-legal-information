import { readFileSync } from "node:fs";
import { X509Certificate } from "node:crypto";
import {
  checkServerIdentity,
  createSecureContext,
} from "node:tls";
import { isAbsolute } from "node:path";

/**
 * @typedef {import("node:tls").ConnectionOptions} ConnectionOptions
 * @typedef {{ state: "configured"; options: ConnectionOptions } | { state: "missing" | "invalid" }} DatabaseTlsResult
 */

/**
 * @param {string | undefined} certificatePath
 * @param {string} hostname
 * @param {boolean} allowSystemCaFallback
 * @returns {DatabaseTlsResult}
 */
export function loadDatabaseTlsOptions(
  certificatePath,
  hostname,
  allowSystemCaFallback = false,
) {
  if (!hostname.trim()) return { state: "invalid" };

  if (!certificatePath?.trim()) {
    if (!allowSystemCaFallback) return { state: "missing" };
    return {
      state: "configured",
      options: {
        checkServerIdentity,
        minVersion: "TLSv1.2",
        rejectUnauthorized: true,
        servername: hostname,
      },
    };
  }
  if (!isAbsolute(certificatePath)) return { state: "invalid" };

  try {
    const ca = readFileSync(certificatePath, "utf8");
    const certificate = new X509Certificate(ca);
    const now = Date.now();
    if (
      !certificate.ca ||
      now < Date.parse(certificate.validFrom) ||
      now > Date.parse(certificate.validTo)
    ) {
      return { state: "invalid" };
    }
    createSecureContext({ ca, minVersion: "TLSv1.2" });
    return {
      state: "configured",
      options: {
        ca,
        checkServerIdentity,
        minVersion: "TLSv1.2",
        rejectUnauthorized: true,
        servername: hostname,
      },
    };
  } catch {
    return { state: "invalid" };
  }
}
