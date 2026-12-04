import { describe, expect, it } from "vitest";
import { readSmtpConfiguration } from "./smtp-config.mjs";

const customProvider = {
  SMTP_HOST: "smtp.custom.example.test",
  SMTP_PORT: "587",
  SMTP_SECURE: "false",
  SMTP_USER: "account@example.test",
  SMTP_PASSWORD: "test-only-password",
  FEEDBACK_FROM_EMAIL: "no-reply@example.test",
};

describe("SMTP environment configuration", () => {
  it("accepts custom STARTTLS provider settings", () => {
    expect(readSmtpConfiguration(customProvider)).toMatchObject({
      missing: [],
      invalid: [],
      config: {
        host: "smtp.custom.example.test",
        port: 587,
        secure: false,
        user: "account@example.test",
        from: "no-reply@example.test",
      },
    });
  });

  it("accepts implicit TLS settings", () => {
    expect(readSmtpConfiguration({
      ...customProvider,
      SMTP_PORT: "465",
      SMTP_SECURE: "true",
    })).toMatchObject({
      missing: [],
      invalid: [],
      config: { port: 465, secure: true },
    });
  });

  it("rejects malformed hosts, ports, TLS modes, and sender addresses", () => {
    const result = readSmtpConfiguration({
      ...customProvider,
      SMTP_HOST: "https://smtp.example.test",
      SMTP_PORT: "0",
      SMTP_SECURE: "maybe",
      FEEDBACK_FROM_EMAIL: "not-an-email",
    });
    expect(result.config).toBeNull();
    expect(result.invalid).toEqual(expect.arrayContaining([
      expect.stringContaining("SMTP_HOST"),
      expect.stringContaining("SMTP_PORT"),
      expect.stringContaining("SMTP_SECURE"),
      expect.stringContaining("FEEDBACK_FROM_EMAIL"),
    ]));
  });

  it("rejects placeholder SMTP identities", () => {
    const result = readSmtpConfiguration({
      ...customProvider,
      SMTP_HOST: "YOUR_SMTP_HOST",
      SMTP_USER: "YOUR_SMTP_USERNAME",
      FEEDBACK_FROM_EMAIL: "no-reply@YOUR_VERIFIED_DOMAIN",
    });

    expect(result.config).toBeNull();
    expect(result.invalid).toEqual(expect.arrayContaining([
      expect.stringContaining("SMTP_HOST"),
      expect.stringContaining("SMTP_USER"),
      expect.stringContaining("FEEDBACK_FROM_EMAIL"),
    ]));
  });

  it("reports missing setting names without returning credential values", () => {
    const result = readSmtpConfiguration({});

    expect(result.missing).toEqual(expect.arrayContaining([
      "SMTP_HOST",
      "SMTP_PASSWORD",
      "FEEDBACK_FROM_EMAIL",
    ]));
    expect(result.config).toBeNull();
  });
});
