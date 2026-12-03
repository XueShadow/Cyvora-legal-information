import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const ignoredDirectories = new Set([".git", ".next", "node_modules", "test-results", "playwright-report"]);
const textExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".mdx", ".yml", ".yaml", ".env", ".example", ".mjs"]);
const patterns = [
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, "private key"],
  [/(?:SUPABASE|GITHUB|SMTP|UPSTASH)[A-Z0-9_]*(?:KEY|TOKEN|PASSWORD)\s*=\s*[A-Za-z0-9+/=_-]{20,}/i, "likely credential assignment"],
  [/service_role["'=:\s]+eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/i, "Supabase service-role JWT"],
];

async function scan(directory) {
  const findings = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirectories.has(entry.name)) {
        findings.push(...await scan(path.join(directory, entry.name)));
      }
      continue;
    }
    if (entry.name === ".env.example" || entry.name === ".env.local") continue;
    if (!textExtensions.has(path.extname(entry.name).toLowerCase()) && !entry.name.startsWith(".env")) continue;
    const absolute = path.join(directory, entry.name);
    const content = await readFile(absolute, "utf8");
    for (const [pattern, label] of patterns) {
      if (pattern.test(content)) {
        findings.push(`${path.relative(root, absolute)}: ${label}`);
      }
    }
  }
  return findings;
}

const findings = await scan(root);
if (findings.length > 0) {
  console.error("Potential secrets detected:");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}
console.log("Secret scan found no known private-key or credential patterns.");
