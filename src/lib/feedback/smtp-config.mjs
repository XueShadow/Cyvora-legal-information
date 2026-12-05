import { isIP } from "node:net";

const requiredVariables = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_SECURE",
  "SMTP_USER",
  "SMTP_PASSWORD",
  "FEEDBACK_FROM_EMAIL",
];

function hasControlCharacters(value) {
  return /[\u0000-\u001f\u007f]/.test(value);
}

function isValidHost(host) {
  if (!host || host.length > 253 || /[\s/\\@]/.test(host)) return false;
  if (isIP(host)) return true;

  const hostname = host.endsWith(".") ? host.slice(0, -1) : host;
  return hostname.length > 0 && hostname.split(".").every((label) =>
    label.length <= 63 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label),
  );
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function looksLikePlaceholder(value) {
  return /YOUR_|CHANGE_ME|PLACEHOLDER|<[^>]+>/i.test(value);
}

export function readSmtpConfiguration(environment) {
  const missing = requiredVariables.filter((name) =>
    !environment[name]?.trim(),
  );
  const invalid = [];
  const host = environment.SMTP_HOST?.trim() ?? "";
  const portRaw = environment.SMTP_PORT?.trim() ?? "";
  const secureRaw = environment.SMTP_SECURE?.trim().toLowerCase() ?? "";
  const user = environment.SMTP_USER?.trim() ?? "";
  const password = environment.SMTP_PASSWORD ?? "";
  const from = environment.FEEDBACK_FROM_EMAIL?.trim() ?? "";

  if (host && (!isValidHost(host) || hasControlCharacters(host))) {
    invalid.push("SMTP_HOST must be a hostname or IP address without a URL scheme or path.");
  }
  if (host && looksLikePlaceholder(host)) {
    invalid.push("SMTP_HOST still contains a placeholder value.");
  }
  if (portRaw && (
    !/^\d+$/.test(portRaw) ||
    !Number.isInteger(Number(portRaw)) ||
    Number(portRaw) < 1 ||
    Number(portRaw) > 65535
  )) {
    invalid.push("SMTP_PORT must be an integer from 1 to 65535.");
  }
  if (secureRaw && !["true", "false"].includes(secureRaw)) {
    invalid.push("SMTP_SECURE must be true or false.");
  }
  if (user && (hasControlCharacters(user) || looksLikePlaceholder(user))) {
    invalid.push("SMTP_USER must not contain control characters or placeholders.");
  }
  if (password && hasControlCharacters(password)) {
    invalid.push("SMTP_PASSWORD must not contain control characters.");
  }
  if (password && looksLikePlaceholder(password)) {
    invalid.push("SMTP_PASSWORD still contains a placeholder value.");
  }
  if (from && (
    !isEmail(from) ||
    hasControlCharacters(from) ||
    looksLikePlaceholder(from)
  )) {
    invalid.push("FEEDBACK_FROM_EMAIL must be a valid, non-placeholder email address.");
  }

  if (missing.length || invalid.length) {
    return { missing, invalid, config: null };
  }

  return {
    missing,
    invalid,
    config: {
      host,
      port: Number(portRaw),
      secure: secureRaw === "true",
      user,
      password,
      from,
    },
  };
}
