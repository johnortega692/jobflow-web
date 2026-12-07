import assert from "node:assert/strict";
import test from "node:test";
import {
  corLogMoney,
  corLogShortDate,
  corLogStatusLabel,
  fieldChangeKind,
  formatCorNumber,
  nextCorSequence,
  prepareCorSave,
  type CorDraft,
} from "./corLog.ts";

const draft: CorDraft = {
  description: "Level 4 primer",
  area: "Level 4",
  amountRequested: "1200",
  hours: "18.5",
  dateSent: "2026-11-01",
  sits: "pending",
  coNumber: "",
  approvedAmount: "",
  approvalDate: "",
  hideStop: false,
  isTag: false,
};

test("COR numbers are COR001, COR002, and do not refill a gap", () => {
  assert.equal(formatCorNumber(1), "COR001");
  assert.equal(formatCorNumber(12), "COR012");
  assert.equal(nextCorSequence([]), 1);
  assert.equal(nextCorSequence([1, 3]), 4);
});

test("a pending row drops any decision and still shows as pending", () => {
  const saved = prepareCorSave({ ...draft, sits: "pending", coNumber: "12" }, null);
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.equal(saved.fields.outcome, null);
  assert.equal(saved.fields.co_number, "");
  assert.equal(saved.fields.hours, 18.5);
  assert.equal(saved.fields.is_tag, false);
  assert.equal(
    fieldChangeKind({
      outcome: saved.fields.outcome,
      stopClearedAt: saved.fields.stop_cleared_at,
    }),
    "pending",
  );
});

test("an approval shows on Field Tools before the CO number is filled in", () => {
  const saved = prepareCorSave({ ...draft, sits: "approved", coNumber: "  " }, null);
  assert.equal(saved.ok, true);
  if (!saved.ok) return;
  assert.equal(
    fieldChangeKind({
      outcome: saved.fields.outcome,
      stopClearedAt: null,
    }),
    "approved",
  );
});

test("an approval with a CO number stays approved", () => {
  assert.equal(
    fieldChangeKind({ outcome: "approved_as_noted", stopClearedAt: null }),
    "approved",
  );
});

test("a rejection stays visible until the crew clears it", () => {
  const open = prepareCorSave({ ...draft, sits: "rejected" }, null);
  assert.equal(open.ok, true);
  if (!open.ok) return;
  assert.equal(open.fields.co_number, "");
  assert.equal(open.fields.stop_cleared_at, null);
  assert.equal(
    fieldChangeKind({ outcome: "rejected", stopClearedAt: open.fields.stop_cleared_at }),
    "rejected",
  );

  const cleared = prepareCorSave({ ...draft, sits: "rejected", hideStop: true }, "2026-11-02T00:00:00.000Z");
  assert.equal(cleared.ok, true);
  if (!cleared.ok) return;
  assert.equal(cleared.fields.stop_cleared_at, "2026-11-02T00:00:00.000Z");
  assert.equal(
    fieldChangeKind({ outcome: "void", stopClearedAt: cleared.fields.stop_cleared_at }),
    null,
  );
});

test("the log PDF status and amount follow the printed log", () => {
  assert.equal(corLogStatusLabel({ outcome: null }), "Pending");
  assert.equal(corLogStatusLabel({ outcome: "rejected" }), "Rejected");
  assert.equal(corLogStatusLabel({ outcome: "void" }), "Rejected");
  assert.equal(corLogStatusLabel({ outcome: "approved" }), "Approved");
  assert.equal(corLogStatusLabel({ outcome: "approved_as_noted" }), "Approved");
  assert.equal(corLogStatusLabel({ outcome: null, isTag: true }), "Work complete.\nWaiting on payment.");
  assert.equal(corLogStatusLabel({ outcome: "approved", isTag: true }), "Approved");
  assert.equal(corLogMoney(10692), "10,692.00");
  assert.equal(corLogMoney(null), "");
  assert.equal(corLogShortDate("2026-08-03"), "08/03/26");
});
