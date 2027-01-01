import {
  TYPE_DEFAULT_CLASS,
  TEMPLATE_LABELS,
  defaultBudgetLibrary
} from "../types/budgetMaker.js";
import { budgetAutoPushKeywordEntries } from "./budgetAutoPushKeywords.js";
function autoPushRules() {
  return budgetAutoPushKeywordEntries().map((entry) => ({
    cost_code: entry.costCode,
    description_contains: entry.keywords,
    category_contains: entry.categoryKeywords
  }));
}
const AUTO_PUSH_RULES = autoPushRules();
function fmtCell(value) {
  if (value == null || value === "") return "";
  if (typeof value === "number") {
    if (Number.isInteger(value)) return String(value);
    return String(value);
  }
  return String(value);
}
function parseMoney(value) {
  const text = value.trim().replace(/\$/g, "").replace(/,/g, "");
  if (!text) return null;
  const n = parseFloat(text);
  return Number.isNaN(n) ? null : n;
}
function formatPct(part, whole) {
  if (whole <= 0) return "0%";
  return `${(part / whole * 100).toFixed(1)}%`;
}
function sumHours(lines) {
  return lines.reduce((s, row) => s + (row["Man Hours"] ?? 0), 0);
}
function formatCostCodeRecord(rec) {
  const code = fmtCell(rec.cost_code);
  const desc = fmtCell(rec.description);
  return desc ? `${code} - ${desc}` : code;
}
function stripParentheticals(text) {
  return text.replace(/\s*\([^)]*\)/g, "").replace(/\s{2,}/g, " ").replace(/\s+\/\s+/g, " / ").trim();
}
function costCodeRecordKey(rec) {
  return `${fmtCell(rec.cost_code)}|${fmtCell(rec.cost_class)}`;
}
function formatCostCode(code, lib, costClass) {
  const c = fmtCell(code);
  const cls = costClass != null ? fmtCell(costClass) : "";
  if (cls) {
    const exact = lib.cost_codes.find(
      (rec) => fmtCell(rec.cost_code) === c && fmtCell(rec.cost_class) === cls
    );
    if (exact) return formatCostCodeRecord(exact);
  }
  for (const rec of lib.cost_codes) {
    if (fmtCell(rec.cost_code) === c) {
      return formatCostCodeRecord(rec);
    }
  }
  return c;
}
function formatCostClassPart(costClass, lib, templateType) {
  const cls = fmtCell(costClass) || "?";
  let name = "";
  for (const rec of lib.cost_classes) {
    if (fmtCell(rec.cost_class) === cls) {
      name = fmtCell(rec.description);
      break;
    }
  }
  if (!name && templateType && TEMPLATE_LABELS[templateType]) {
    name = TEMPLATE_LABELS[templateType];
  }
  name = name.replace(/\s*\(class\s+\d+\)\s*$/i, "").trim();
  name = name.replace(new RegExp(`^class\\s*${cls}\\s*`, "i"), "").trim();
  return name ? `Class ${cls} ${name}` : `Class ${cls}`;
}
function bucketLabel(bucket, index, lib, opts) {
  const codePart = stripParentheticals(bucketCostCodeText(bucket, lib));
  const classPart = stripParentheticals(
    formatCostClassPart(bucket.cost_class, lib, bucket.template_type)
  );
  const showIndex = opts?.showIndex !== false;
  const base = showIndex ? `#${index + 1}: ${codePart} / ${classPart}` : `${codePart} / ${classPart}`;
  return stripParentheticals(base);
}
function codeType(rec) {
  return fmtCell(rec.type).toUpperCase();
}
function resolveCostClass(codeRec, templateType) {
  const raw = fmtCell(codeRec.cost_class);
  if (/^\d+$/.test(raw)) return raw;
  if (templateType) {
    if (templateType === "EQUIPMENT_RENTED") return TYPE_DEFAULT_CLASS.EQUIPMENT_RENTED;
    if (templateType in TYPE_DEFAULT_CLASS) return TYPE_DEFAULT_CLASS[templateType];
  }
  const ct = codeType(codeRec);
  if (ct in TYPE_DEFAULT_CLASS) return TYPE_DEFAULT_CLASS[ct];
  const m = raw.match(/\d+/);
  return m ? m[0] : "";
}
function parseCostClassChoices(raw) {
  const text = fmtCell(raw);
  if (/^\d+$/.test(text)) return null;
  const nums = [...text.toUpperCase().matchAll(/\d+/g)].map((m) => m[0]);
  const unique = [...new Set(nums)];
  return unique.length >= 2 ? unique : null;
}
function costClassOptionsForCode(lib, codeRec, templateType) {
  const all = lib.cost_classes.filter((c) => fmtCell(c.cost_class));
  if (!codeRec) return all;
  const choices = parseCostClassChoices(codeRec.cost_class);
  if (choices?.length) {
    const filtered = all.filter((c) => choices.includes(fmtCell(c.cost_class)));
    if (filtered.length) return filtered;
  }
  if (templateType === "EQUIPMENT" || templateType === "EQUIPMENT_RENTED") {
    const cls = templateType === "EQUIPMENT_RENTED" ? "5" : "4";
    const match = all.filter((c) => fmtCell(c.cost_class) === cls);
    if (match.length) return match;
  }
  return all;
}
function costCodesForTemplate(lib, templateType) {
  const codes = lib.cost_codes.filter((c) => fmtCell(c.cost_code));
  if (!templateType) return dedupeCostCodeRecords(codes);
  let filtered;
  if (templateType === "EQUIPMENT" || templateType === "EQUIPMENT_RENTED") {
    const wantClass = templateType === "EQUIPMENT_RENTED" ? "5" : "4";
    filtered = codes.filter((c) => {
      if (codeType(c) !== "EQUIPMENT") return false;
      if (parseCostClassChoices(c.cost_class)) return true;
      return resolveCostClass(c, null) === wantClass;
    });
  } else {
    filtered = codes.filter((c) => codeType(c) === templateType);
  }
  return dedupeCostCodeRecords(filtered);
}
function dedupeCostCodeRecords(codes) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const c of codes) {
    const key = costCodeRecordKey(c);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}
function dedupeCostCodesByCode(codes) {
  return dedupeCostCodeRecords(codes);
}
function dedupeCostClassesByClass(classes) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const c of classes) {
    const key = fmtCell(c.cost_class);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}
function makeBucketFromCode(codeRec, templateType) {
  const bucket = {
    cost_code: fmtCell(codeRec.cost_code),
    cost_class: resolveCostClass(codeRec, templateType)
  };
  if (templateType) bucket.template_type = templateType;
  else if (codeType(codeRec) in TYPE_DEFAULT_CLASS) bucket.template_type = codeType(codeRec);
  return bucket;
}
function costClassGlAcct(lib, costClass) {
  for (const rec of lib.cost_classes) {
    if (fmtCell(rec.cost_class) === fmtCell(costClass)) return fmtCell(rec.gl_acct);
  }
  return "";
}
function bucketCostCodeText(bucket, lib) {
  const code = fmtCell(bucket.cost_code).trim();
  const name = fmtCell(bucket.work_item).trim();
  if (name) return code ? `${code} - ${name}` : name;
  return formatCostCode(bucket.cost_code, lib, bucket.cost_class);
}
function workItemForBucket(bucket, lib) {
  const custom = fmtCell(bucket.work_item).trim();
  if (custom) return custom;
  const code = fmtCell(bucket.cost_code);
  const cls = fmtCell(bucket.cost_class);
  if (cls) {
    const exact = lib.cost_codes.find(
      (rec) => fmtCell(rec.cost_code) === code && fmtCell(rec.cost_class) === cls
    );
    if (exact) return fmtCell(exact.description) || code;
  }
  for (const rec of lib.cost_codes) {
    if (fmtCell(rec.cost_code) === code) return fmtCell(rec.description) || code;
  }
  return code;
}
function bucketIsMaterial(bucket, lib) {
  const templateType = fmtCell(bucket.template_type).toUpperCase();
  if (templateType === "MATERIALS") return true;
  const code = fmtCell(bucket.cost_code);
  for (const rec of lib.cost_codes) {
    if (fmtCell(rec.cost_code) === code) return codeType(rec) === "MATERIALS";
  }
  return fmtCell(bucket.cost_class) === TYPE_DEFAULT_CLASS.MATERIALS;
}
function bucketIsLabor(bucket, lib) {
  const templateType = fmtCell(bucket.template_type).toUpperCase();
  if (templateType === "LABOR") return true;
  const code = fmtCell(bucket.cost_code);
  for (const rec of lib.cost_codes) {
    if (fmtCell(rec.cost_code) === code) return codeType(rec) === "LABOR";
  }
  return fmtCell(bucket.cost_class) === TYPE_DEFAULT_CLASS.LABOR;
}
function bucketIsEquipment(bucket, lib) {
  const templateType = fmtCell(bucket.template_type).toUpperCase();
  if (templateType === "EQUIPMENT" || templateType === "EQUIPMENT_RENTED") return true;
  const code = fmtCell(bucket.cost_code);
  for (const rec of lib.cost_codes) {
    if (fmtCell(rec.cost_code) === code) return codeType(rec) === "EQUIPMENT";
  }
  const cls = fmtCell(bucket.cost_class);
  return cls === TYPE_DEFAULT_CLASS.EQUIPMENT || cls === TYPE_DEFAULT_CLASS.EQUIPMENT_RENTED;
}
function bucketShowsAmountOnFieldHoursExport(bucket, lib) {
  return bucketIsMaterial(bucket, lib) || bucketIsEquipment(bucket, lib);
}
function exportFooterText(budgetTotal, totalHours, unassignedTotal, userGrandTotal) {
  const parts = [
    `Total hours: ${totalHours.toLocaleString(void 0, { maximumFractionDigits: 1 })}`,
    `Budget total: $${budgetTotal.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    `Unassigned: $${unassignedTotal.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  ];
  if (userGrandTotal != null) {
    const profit = userGrandTotal - budgetTotal;
    parts.push(
      `Grand total: $${userGrandTotal.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `Profit & overhead: $${profit.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `Profit %: ${formatPct(profit, userGrandTotal)}`
    );
  }
  return parts.join("   |   ");
}
function parseCostCodeNumber(label) {
  const m = label.match(/^(\d+)/);
  return m ? m[1] : label.split(" - ")[0]?.trim() ?? label;
}
function costCodeNumberOnly(label) {
  return parseCostCodeNumber(label);
}
const FIELD_HOURS_EXCLUDED_COST_CODES = /* @__PURE__ */ new Set(["990"]);
function isExcludedFromFieldHoursTotal(costCode) {
  return FIELD_HOURS_EXCLUDED_COST_CODES.has(parseCostCodeNumber(costCode));
}
function parseHoursCell(hours) {
  if (!hours) return 0;
  const n = parseFloat(hours.replace(/,/g, ""));
  return Number.isNaN(n) ? 0 : n;
}
function parseAmountCell(amount) {
  if (!amount) return 0;
  const n = parseFloat(amount.replace(/[$,]/g, ""));
  return Number.isNaN(n) ? 0 : n;
}
function combineHoursExportRows(rows) {
  const order = [];
  const map = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const key = parseCostCodeNumber(row.costCode);
    const hoursNum = parseHoursCell(row.hours);
    const amountNum = parseAmountCell(row.amount);
    const existing = map.get(key);
    if (!existing) {
      order.push(key);
      map.set(key, {
        row: { ...row },
        hoursNum,
        amountNum,
        noteParts: row.notes ? [row.notes] : []
      });
      continue;
    }
    existing.hoursNum += hoursNum;
    existing.amountNum += amountNum;
    if (row.highlight990) existing.row.highlight990 = true;
    if (row.notes && !existing.noteParts.includes(row.notes)) {
      existing.noteParts.push(row.notes);
    }
  }
  return order.map((key) => {
    const { row, hoursNum, amountNum, noteParts } = map.get(key);
    return {
      ...row,
      hours: hoursNum ? hoursNum.toLocaleString(void 0, { maximumFractionDigits: 1 }) : "",
      amount: amountNum ? `$${amountNum.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "",
      notes: noteParts.join("; "),
      highlight990: isExcludedFromFieldHoursTotal(row.costCode)
    };
  });
}
function buildHoursExportRows(data, lib, options) {
  let rows = [];
  let totalHours = 0;
  let totalMaterial = 0;
  let supervisionHours = 0;
  data.buckets.forEach((bucket, i) => {
    if (bucket.hide_from_hours_pdf) return;
    const { amount, hours } = bucketMetrics(i, data.lines);
    if (data.hide_zero_amounts && amount === 0) return;
    const costCode = formatCostCode(bucket.cost_code, lib, bucket.cost_class);
    const showAmount = bucketShowsAmountOnFieldHoursExport(bucket, lib);
    const excluded = isExcludedFromFieldHoursTotal(bucket.cost_code);
    const notes = fmtCell(bucket.notes);
    if (showAmount) {
      totalMaterial += amount;
      rows.push({
        costCode,
        workItem: workItemForBucket(bucket, lib),
        hours: "",
        amount: amount ? `$${amount.toLocaleString(void 0, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "",
        notes,
        highlight990: excluded
      });
    } else {
      if (excluded) supervisionHours += hours;
      else totalHours += hours;
      rows.push({
        costCode,
        workItem: workItemForBucket(bucket, lib),
        hours: hours ? hours.toLocaleString(void 0, { maximumFractionDigits: 1 }) : "",
        amount: "",
        notes,
        highlight990: excluded
      });
    }
  });
  if (options?.combineByCostCode) {
    rows = combineHoursExportRows(rows);
  }
  return { rows, totalHours, totalMaterial, supervisionHours };
}
function activeLines(lines) {
  return lines.filter((l) => !l.Hidden);
}
function bucketMetrics(bucketIdx, lines) {
  const assigned = activeLines(lines).filter((l) => l.Bucket === String(bucketIdx));
  const amount = assigned.reduce((s, l) => s + (l.Amount ?? 0), 0);
  const hours = sumHours(assigned);
  return { lines: assigned.length, amount, hours };
}
function computeManpowerBudgetHours(buckets, lines, includeSupervision) {
  let fieldHours = 0;
  let supervisionHours = 0;
  buckets.forEach((bucket, i) => {
    const { hours } = bucketMetrics(i, lines);
    if (isExcludedFromFieldHoursTotal(bucket.cost_code)) {
      supervisionHours += hours;
    } else {
      fieldHours += hours;
    }
  });
  return {
    fieldHours,
    supervisionHours,
    pushHours: includeSupervision ? fieldHours + supervisionHours : fieldHours
  };
}
function bucketDisplay(bucketId, buckets, lib, opts) {
  if (!bucketId.trim()) return "";
  const idx = parseInt(bucketId, 10);
  if (Number.isNaN(idx) || idx < 0 || idx >= buckets.length) return bucketId;
  return bucketLabel(buckets[idx], idx, lib, opts);
}
function lineMatchesRule(line, rule) {
  const desc = line.Description.toLowerCase();
  const cat = line.Category.toLowerCase();
  for (const exact of rule.description_exact ?? []) {
    if (desc === exact.toLowerCase()) return true;
  }
  for (const kw of rule.description_contains ?? []) {
    if (desc.includes(kw.toLowerCase())) return true;
  }
  for (const kw of rule.category_contains ?? []) {
    if (cat.includes(kw.toLowerCase())) return true;
  }
  return false;
}
function bucketIndexForCostCode(buckets, costCode) {
  const idx = buckets.findIndex((b) => fmtCell(b.cost_code) === fmtCell(costCode));
  return idx >= 0 ? idx : null;
}
function autoPushBucketForLine(line, buckets, rules) {
  for (const rule of rules) {
    if (!lineMatchesRule(line, rule)) continue;
    const idx = bucketIndexForCostCode(buckets, rule.cost_code);
    if (idx != null) return idx;
  }
  return null;
}
function autoPushLines(lines, buckets, rules = autoPushRules()) {
  const codeToBuckets = /* @__PURE__ */ new Map();
  buckets.forEach((b, i) => {
    const code = b.cost_code.trim();
    if (!code) return;
    const list = codeToBuckets.get(code) ?? [];
    list.push(i);
    codeToBuckets.set(code, list);
  });
  let matchedRule = 0;
  let matchedCode = 0;
  const next = lines.map((line) => {
    if (line.Hidden || line.Bucket.trim()) return line;
    const ruleIdx = autoPushBucketForLine(line, buckets, rules);
    if (ruleIdx != null) {
      matchedRule++;
      return { ...line, Bucket: String(ruleIdx) };
    }
    const pdfCode = line["PDF Code"].trim();
    const options = codeToBuckets.get(pdfCode);
    if (options?.length === 1) {
      matchedCode++;
      return { ...line, Bucket: String(options[0]) };
    }
    return line;
  });
  return { lines: next, matchedRule, matchedCode };
}
function deleteBucketIndices(buckets, lines, deleteIndices) {
  const deleteSet = new Set(deleteIndices);
  const oldToNew = /* @__PURE__ */ new Map();
  let newIdx = 0;
  buckets.forEach((_, oldIdx) => {
    if (deleteSet.has(oldIdx)) return;
    oldToNew.set(String(oldIdx), String(newIdx));
    newIdx++;
  });
  const nextBuckets = buckets.filter((_, i) => !deleteSet.has(i));
  const nextLines = lines.map((line) => {
    const old = line.Bucket.trim();
    if (!old) return line;
    if (oldToNew.has(old)) return { ...line, Bucket: oldToNew.get(old) };
    if (deleteSet.has(parseInt(old, 10))) return { ...line, Bucket: "" };
    return line;
  });
  return { buckets: nextBuckets, lines: nextLines };
}
function bucketSnapshot(bucket) {
  const row = {
    cost_code: fmtCell(bucket.cost_code),
    cost_class: fmtCell(bucket.cost_class)
  };
  if (bucket.template_type) row.template_type = fmtCell(bucket.template_type);
  if (bucket.notes) row.notes = fmtCell(bucket.notes);
  if (bucket.work_item) row.work_item = fmtCell(bucket.work_item).trim();
  return row;
}
function savedTemplateNames(lib) {
  return lib.bucket_templates.map((t) => t.name).filter(Boolean);
}
function resolveDefaultTemplateName(lib) {
  const name = lib.default_bucket_template.trim();
  if (!name) return "";
  return savedTemplateNames(lib).includes(name) ? name : "";
}
function bucketsFromTemplate(lib, name) {
  const tpl = lib.bucket_templates.find((t) => t.name === name);
  if (!tpl?.buckets?.length) return null;
  return tpl.buckets.map(bucketSnapshot);
}
function defaultTemplateDraftPatch(lib) {
  const name = resolveDefaultTemplateName(lib);
  if (!name) return null;
  const buckets = bucketsFromTemplate(lib, name);
  if (!buckets) return null;
  return { buckets, loaded_template_name: name };
}
function normalizeLibrary(raw) {
  const base = defaultBudgetLibrary();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const o = raw;
  return {
    cost_codes: Array.isArray(o.cost_codes) ? o.cost_codes : [],
    cost_classes: Array.isArray(o.cost_classes) ? o.cost_classes : [],
    bucket_templates: Array.isArray(o.bucket_templates) ? o.bucket_templates : [],
    default_bucket_template: String(o.default_bucket_template ?? "")
  };
}
function computeSummaryMetrics(lines, grandTotalRaw) {
  const visible = activeLines(lines);
  const assigned = visible.filter((l) => l.Bucket.trim());
  const unassigned = visible.filter((l) => !l.Bucket.trim());
  return {
    budgetTotal: assigned.reduce((s, l) => s + (l.Amount ?? 0), 0),
    totalHours: sumHours(assigned),
    unassignedTotal: unassigned.reduce((s, l) => s + (l.Amount ?? 0), 0),
    userGrandTotal: parseMoney(grandTotalRaw)
  };
}
function combineSummaryRows(rows) {
  const order = [];
  const map = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const key = parseCostCodeNumber(row.costCode);
    const hoursNum = parseHoursCell(row.hours);
    const existing = map.get(key);
    if (!existing) {
      order.push(key);
      map.set(key, {
        ...row,
        hoursNum,
        noteParts: row.notes ? [row.notes] : []
      });
      continue;
    }
    existing.amount += row.amount;
    existing.hoursNum += hoursNum;
    if (row.notes && !existing.noteParts.includes(row.notes)) {
      existing.noteParts.push(row.notes);
    }
  }
  const budgetTotal = order.reduce((sum, key) => sum + (map.get(key)?.amount ?? 0), 0);
  return order.map((key, index) => {
    const entry = map.get(key);
    const { hoursNum, noteParts, ...row } = entry;
    return {
      ...row,
      bucketIdx: index,
      hours: hoursNum ? String(Math.trunc(hoursNum)) : "",
      pct: formatPct(row.amount, budgetTotal),
      notes: noteParts.join("; ")
    };
  });
}
function buildSummaryRows(buckets, lines, lib, hideZero, options) {
  const metrics = computeSummaryMetrics(lines, "");
  const budgetTotal = metrics.budgetTotal;
  const rows = [];
  buckets.forEach((bucket, i) => {
    const { amount, hours } = bucketMetrics(i, lines);
    if (hideZero && amount === 0) return;
    rows.push({
      bucketIdx: i,
      workItem: workItemForBucket(bucket, lib),
      costCode: bucketCostCodeText(bucket, lib),
      costClass: bucket.cost_class,
      glAcct: costClassGlAcct(lib, bucket.cost_class),
      hours: hours ? String(Math.trunc(hours)) : "",
      amount,
      pct: formatPct(amount, budgetTotal),
      notes: fmtCell(bucket.notes)
    });
  });
  if (options?.combineByCostCode) {
    return combineSummaryRows(rows);
  }
  return rows;
}
function appendBucketsUnique(buckets, newBuckets) {
  const bucketKey = (b) => `${fmtCell(b.cost_code)}|${fmtCell(b.cost_class)}`;
  const existing = new Set(buckets.map(bucketKey));
  let added = 0;
  const next = [...buckets];
  for (const b of newBuckets) {
    const key = bucketKey(b);
    if (existing.has(key)) continue;
    next.push(b);
    existing.add(key);
    added++;
  }
  return { buckets: next, added };
}
function applyLineSplit(lines, lineId, splits) {
  if (!splits.length) return lines;
  const pos = lines.findIndex((l) => l.id === lineId);
  if (pos < 0) return lines;
  const orig = lines[pos];
  const origAmount = orig.Amount ?? 0;
  const origHours = orig["Man Hours"] ?? 0;
  const newRows = splits.map((split) => {
    const amt = split.amount;
    const hrs = split.hours;
    let frac;
    if (origAmount > 0) frac = amt / origAmount;
    else if (origHours > 0) frac = hrs / origHours;
    else frac = 1 / splits.length;
    const qty = orig.Quantity;
    return {
      ...orig,
      id: crypto.randomUUID(),
      Quantity: qty != null ? qty * frac : null,
      Amount: amt,
      "Man Hours": hrs || null,
      Bucket: String(split.bucket_idx)
    };
  });
  return [...lines.slice(0, pos), ...newRows, ...lines.slice(pos + 1)];
}
export {
  AUTO_PUSH_RULES,
  FIELD_HOURS_EXCLUDED_COST_CODES,
  activeLines,
  appendBucketsUnique,
  applyLineSplit,
  autoPushLines,
  autoPushRules,
  bucketCostCodeText,
  bucketDisplay,
  bucketIsEquipment,
  bucketIsLabor,
  bucketIsMaterial,
  bucketLabel,
  bucketMetrics,
  bucketShowsAmountOnFieldHoursExport,
  bucketSnapshot,
  bucketsFromTemplate,
  buildHoursExportRows,
  buildSummaryRows,
  codeType,
  combineHoursExportRows,
  combineSummaryRows,
  computeManpowerBudgetHours,
  computeSummaryMetrics,
  costClassGlAcct,
  costClassOptionsForCode,
  costCodeNumberOnly,
  costCodeRecordKey,
  costCodesForTemplate,
  dedupeCostClassesByClass,
  dedupeCostCodeRecords,
  dedupeCostCodesByCode,
  defaultTemplateDraftPatch,
  deleteBucketIndices,
  exportFooterText,
  fmtCell,
  formatCostClassPart,
  formatCostCode,
  formatCostCodeRecord,
  formatPct,
  isExcludedFromFieldHoursTotal,
  makeBucketFromCode,
  normalizeLibrary,
  parseCostClassChoices,
  parseMoney,
  resolveCostClass,
  resolveDefaultTemplateName,
  savedTemplateNames,
  stripParentheticals,
  sumHours,
  workItemForBucket
};
