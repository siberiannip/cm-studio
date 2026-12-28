import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const WEB_DIR = path.join(ROOT, "apps", "web");
const SHARED_DIR = path.join(ROOT, "packages", "shared");
const DATA_DIR = path.join(WEB_DIR, "src", "data", "furniture");
const DATA_ONLY = process.argv.includes("--data-only");

const TSC_BIN = path.join(ROOT, "node_modules", "typescript", "bin", "tsc");
const VITE_BIN = path.join(ROOT, "node_modules", "vite", "bin", "vite.js");
const VITEST_BIN = path.join(ROOT, "node_modules", "vitest", "vitest.mjs");

function runNodeScript(entryPath, args, cwd = ROOT, extraEnv = {}) {
  const result = spawnSync(process.execPath, [entryPath, ...args], {
    cwd,
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  if (result.error) {
    throw result.error;
  }
  return result.status ?? 1;
}

console.log("Building @cm-studio/shared...");
if (runNodeScript(TSC_BIN, ["-p", path.join(SHARED_DIR, "tsconfig.json")]) !== 0) {
  process.exit(1);
}

const sharedEntryUrl = pathToFileURL(path.join(SHARED_DIR, "dist", "index.js")).href;
const { furnitureItemSchema } = await import(sharedEntryUrl);

const errors = [];

function err(file, message) {
  errors.push(`[${file}] ${message}`);
}

function validateFurnitureData() {
  if (!existsSync(DATA_DIR)) {
    console.log("INFO: apps/web/src/data/furniture not found (0 data files checked).");
    return;
  }

  const files = readdirSync(DATA_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const seenIds = new Set();
  const seenSlugs = new Set();

  for (const file of files) {
    const fullPath = path.join(DATA_DIR, file);
    let data;
    try {
      data = JSON.parse(readFileSync(fullPath, "utf8"));
    } catch (e) {
      err(file, `Invalid JSON: ${e instanceof Error ? e.message : String(e)}`);
      continue;
    }

    const parsed = furnitureItemSchema.safeParse(data);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const issuePath = issue.path.length > 0 ? issue.path.join(".") : "(root)";
        err(file, `${issuePath}: ${issue.message}`);
      }
      continue;
    }

    if (seenIds.has(parsed.data.id)) {
      err(file, `duplicate id "${parsed.data.id}" across catalog`);
    } else {
      seenIds.add(parsed.data.id);
    }

    if (seenSlugs.has(parsed.data.slug)) {
      err(file, `duplicate slug "${parsed.data.slug}" across catalog`);
    } else {
      seenSlugs.add(parsed.data.slug);
    }
  }

  console.log(`Checked ${files.length} furniture data file(s) with @cm-studio/shared schema.`);
}

validateFurnitureData();

if (errors.length > 0) {
  console.error(`\nData verification failed with ${errors.length} error(s):`);
  for (const message of errors) {
    console.error(`  - ${message}`);
  }
  process.exit(1);
}

if (!DATA_ONLY) {
  console.log("Running typecheck for @cm-studio/web...");
  if (runNodeScript(TSC_BIN, ["-p", path.join(WEB_DIR, "tsconfig.json"), "--noEmit"]) !== 0) {
    process.exit(1);
  }
  console.log("Running vite build for @cm-studio/web...");
  if (runNodeScript(VITE_BIN, ["build"], WEB_DIR) !== 0) {
    process.exit(1);
  }
  console.log("Running tests for @cm-studio/web...");
  if (runNodeScript(VITEST_BIN, ["run"], WEB_DIR) !== 0) {
    process.exit(1);
  }
}

console.log("Verify passed.");
