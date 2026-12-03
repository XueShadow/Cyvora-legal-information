import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const git = spawnSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8" });
if (git.status !== 0) {
  console.error("Secret scan could not enumerate Git-tracked files.");
  process.exit(1);
}

let allowlist = [];
try {
  const raw = await readFile(path.join(root, ".secret-scan-allowlist.json"), "utf8");
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) allowlist = parsed.filter((item) => typeof item === "string");
} catch (error) {
  if (error?.code !== "ENOENT") {
    console.error("Secret scan allowlist is invalid.");
    process.exit(1);
  }
}

const textExtensions = new Set([
  ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".mdx",
  ".yml", ".yaml", ".toml", ".xml", ".properties", ".env", ".example",
]);
const patterns = [
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, "private key"],
  [/(?:postgres(?:ql)?):\/\/[^:\s/@]+:[^@\s]+@[^\s]+/i, "database URL with embedded credentials"],
  [/gh[pousr]_[A-Za-z0-9]{20,}/, "GitHub credential"],
  [/Bearer\s+[A-Za-z0-9._-]{32,}/i, "Bearer token"],
  [/(?:SMTP_PASSWORD|GITHUB_API_TOKEN|UPSTASH_REDIS_REST_TOKEN)\s*=\s*[A-Za-z0-9+/=_-]{20,}/i, "credential assignment"],
];

const findings = [];
for (const file of git.stdout.split("\0").filter(Boolean)) {
  if (allowlist.includes(file)) continue;
  const extension = path.extname(file).toLowerCase();
  if (!textExtensions.has(extension) && !path.basename(file).startsWith(".env")) continue;
  let content;
  try {
    content = await readFile(path.join(root, file), "utf8");
  } catch {
    continue;
  }
  for (const [pattern, label] of patterns) {
    if (pattern.test(content)) {
      findings.push(`${file}: ${label}`);
    }
  }
}

if (findings.length > 0) {
  console.error("Potential secrets detected:");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}
console.log("Secret scan found no credible credentials in Git-tracked text files.");
