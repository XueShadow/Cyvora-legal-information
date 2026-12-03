import { readFile } from "node:fs/promises";

const files = [
  "src/content/site-pages.ts",
  "src/app/[...slug]/page.tsx",
  "src/components/page-content.tsx",
];
const combined = (await Promise.all(files.map((file) => readFile(file, "utf8")))).join("\n");
const publicationRaw = await readFile("src/content/legal-publication.json", "utf8");
let publication;
try {
  publication = JSON.parse(publicationRaw);
} catch {
  console.error("Legal publication gate failed: registry is invalid JSON.");
  process.exit(1);
}

const checks = [
  ["draft policy banner", combined.includes("Draft — not legally approved.")],
  ["draft effective-date disclosure", combined.includes("No effective date or approved policy version has been")],
  ["legal metadata noindex", combined.includes("index: false") && combined.includes("follow: false")],
];

const failures = checks.filter(([, passed]) => !passed);
for (const [slug, metadata] of Object.entries(publication)) {
  if (!metadata || typeof metadata !== "object") {
    failures.push([`registry entry ${slug}`, false]);
    continue;
  }
  const status = metadata.publicationStatus;
  if (!["draft", "published"].includes(status)) {
    failures.push([`${slug} publicationStatus`, false]);
  }
  if (!metadata.version || typeof metadata.version !== "string") {
    failures.push([`${slug} version`, false]);
  }
  if (status === "published" && (!metadata.effectiveDate || !metadata.review)) {
    failures.push([`${slug} published approval metadata`, false]);
  }
  if (status === "draft" && (metadata.effectiveDate || metadata.review)) {
    failures.push([`${slug} draft approval metadata`, false]);
  }
}
if (failures.length) {
  for (const [name] of failures) console.error(`Legal draft gate failed: ${name}`);
  process.exit(1);
}

console.log("Legal draft gate passed: policy pages remain draft and non-indexable.");
