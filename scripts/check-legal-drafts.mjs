import { readFile } from "node:fs/promises";

const files = [
  "src/content/site-pages.ts",
  "src/app/[...slug]/page.tsx",
  "src/components/page-content.tsx",
];
const combined = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");

const checks = [
  ["draft policy banner", combined.includes("Draft — not legally approved.")],
  ["draft effective-date disclosure", combined.includes("No effective date or approved policy version has been")],
  ["legal metadata noindex", combined.includes("index: false") && combined.includes("follow: false")],
];

const failures = checks.filter(([, passed]) => !passed);
if (failures.length) {
  for (const [name] of failures) console.error(`Legal draft gate failed: ${name}`);
  process.exit(1);
}

console.log("Legal draft gate passed: policy pages remain draft and non-indexable.");
