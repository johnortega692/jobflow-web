/**
 * Upsert Wolf-Gordon Scuffmaster colors into JobFlow's canonical public/json/paint_colors.json,
 * then copy that catalog into Field Tools. Re-running updates existing Wolf-Gordon rows by
 * color number and does not duplicate them.
 *
 * Usage:
 *   node scripts/import-wolf-gordon-colors.mjs
 *   node scripts/import-wolf-gordon-colors.mjs path/to/colors.csv
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { syncPaintColors } from "./sync-paint-colors.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = resolve(root, "public/json/paint_colors.json");
const csvPath = resolve(root, process.argv[2] || "scripts/data/wolf-gordon-scuffmaster-colors.csv");
const catalogKey = "WolfGordon";

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  const header = rows[0] ?? [];
  return rows
    .slice(1)
    .filter((entry) => entry.some((value) => value.trim()))
    .map((entry) => Object.fromEntries(header.map((key, index) => [key, entry[index] ?? ""])));
}

function normalizeHex(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return null;
  const hex = value.startsWith("#") ? value : `#${value}`;
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    throw new Error(`Invalid hex_approx "${raw}"`);
  }
  return hex.toUpperCase();
}

function entryFromRow(row) {
  const number = String(row.color_number ?? "").trim();
  const name = String(row.finish ?? "").trim();
  if (!number) throw new Error("CSV row is missing color_number");
  if (!name) throw new Error(`CSV row ${number} is missing finish`);
  return {
    number,
    name,
    hex: normalizeHex(row.hex_approx),
  };
}

function formatEntry(entry, trailingComma) {
  const hexLine = entry.hex == null ? '      "hex": null' : `      "hex": ${JSON.stringify(entry.hex)}`;
  return [
    "    {",
    `      "number": ${JSON.stringify(entry.number)},`,
    `      "name": ${JSON.stringify(entry.name)},`,
    hexLine,
    trailingComma ? "    }," : "    }",
  ].join("\r\n");
}

function formatWolfGordonBlock(entries) {
  const body = entries.map((entry, index) => formatEntry(entry, index < entries.length - 1)).join("\r\n");
  return `  "${catalogKey}": [\r\n${body}\r\n  ]`;
}

const csvRows = parseCsv(readFileSync(csvPath, "utf8"));
if (csvRows.length !== 258) {
  throw new Error(`Expected 258 Wolf-Gordon rows, got ${csvRows.length}`);
}

const incoming = csvRows.map(entryFromRow);
const incomingNumbers = incoming.map((entry) => entry.number);
if (new Set(incomingNumbers).size !== incoming.length) {
  throw new Error("CSV has duplicate color_number values");
}

const original = readFileSync(catalogPath, "utf8");
const catalog = JSON.parse(original);
const existing = Array.isArray(catalog[catalogKey]) ? catalog[catalogKey] : [];
const byNumber = new Map(existing.map((entry) => [String(entry.number), entry]));

let added = 0;
let updated = 0;
for (const entry of incoming) {
  if (byNumber.has(entry.number)) updated += 1;
  else added += 1;
  byNumber.set(entry.number, entry);
}

const nextEntries = incoming.map((entry) => byNumber.get(entry.number));
for (const entry of existing) {
  if (!incomingNumbers.includes(String(entry.number))) nextEntries.push(entry);
}

const block = formatWolfGordonBlock(nextEntries);
let nextText;
if (original.includes(`"${catalogKey}"`)) {
  const start = original.indexOf(`  "${catalogKey}": [`);
  const end = original.indexOf("\r\n  ]", start);
  if (start < 0 || end < 0) throw new Error("Could not find the existing WolfGordon catalog block");
  nextText = `${original.slice(0, start)}${block}${original.slice(end + "\r\n  ]".length)}`;
} else {
  if (!original.endsWith("\r\n  ]\r\n}")) {
    throw new Error("paint_colors.json ending was not the expected CRLF catalog close");
  }
  nextText = `${original.slice(0, -"\r\n}".length)},\r\n${block}\r\n}`;
}

const parsed = JSON.parse(nextText);
const wolf = parsed[catalogKey];
if (!Array.isArray(wolf) || wolf.length !== nextEntries.length) {
  throw new Error("WolfGordon catalog write did not round-trip");
}
const numbers = wolf.map((entry) => entry.number);
if (new Set(numbers).size !== numbers.length) {
  throw new Error("WolfGordon catalog has duplicate color numbers after import");
}

writeFileSync(catalogPath, nextText);
const sync = syncPaintColors();
console.log(
  JSON.stringify(
    {
      csvRows: csvRows.length,
      added,
      updated,
      wolfGordonCount: wolf.length,
      nullHex: wolf.filter((entry) => entry.hex == null).map((entry) => entry.number),
      sync,
    },
    null,
    2,
  ),
);
