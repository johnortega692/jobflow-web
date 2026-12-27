/**
 * Keep Field Tools on the same color catalog as JobFlow.
 * JobFlow public/json is the canonical source.
 *
 * Usage:
 *   node scripts/sync-paint-colors.mjs
 *   node scripts/sync-paint-colors.mjs --check
 *   node scripts/sync-paint-colors.mjs --if-present
 */
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const jobflowRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const fieldToolsRoot = resolve(jobflowRoot, "../field-tools");
const files = ["paint_colors.json", "pantone_ral_colors.json"];
const checkOnly = process.argv.includes("--check");
const ifPresent = process.argv.includes("--if-present");

function catalogPath(root, file) {
  return resolve(root, "public/json", file);
}

function readBytes(path) {
  return readFileSync(path);
}

export function syncPaintColors({ check = false } = {}) {
  if (!existsSync(fieldToolsRoot)) {
    if (ifPresent) return [];
    throw new Error(`Field Tools folder not found at ${fieldToolsRoot}`);
  }

  const results = [];
  for (const file of files) {
    const source = catalogPath(jobflowRoot, file);
    const dest = catalogPath(fieldToolsRoot, file);
    if (!existsSync(source)) throw new Error(`Missing canonical catalog ${source}`);
    if (!existsSync(dest)) throw new Error(`Missing Field Tools catalog ${dest}`);

    const sourceBytes = readBytes(source);
    const destBytes = readBytes(dest);
    const same = sourceBytes.equals(destBytes);
    if (!same && !check) copyFileSync(source, dest);
    const after = check || same ? destBytes : readBytes(dest);
    results.push({
      file,
      copied: !same && !check,
      matched: sourceBytes.equals(after),
      sourceBytes: sourceBytes.length,
      destBytes: after.length,
    });
  }

  const mismatched = results.filter((row) => !row.matched);
  if (mismatched.length) {
    throw new Error(
      `Color catalogs are out of sync: ${mismatched.map((row) => row.file).join(", ")}. Run node scripts/sync-paint-colors.mjs`,
    );
  }
  return results;
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const results = syncPaintColors({ check: checkOnly });
  console.log(JSON.stringify({ check: checkOnly, results }, null, 2));
}
