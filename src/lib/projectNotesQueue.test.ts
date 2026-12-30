import assert from "node:assert/strict";
import test from "node:test";
import { compareDeferredNotes } from "./projectNotes.ts";

test("still-waiting notes sort below the rest, oldest deferral first", () => {
  const open = { deferred_at: null };
  const first = { deferred_at: "2026-12-30T16:00:00.000Z" };
  const second = { deferred_at: "2026-12-30T16:05:00.000Z" };
  assert.equal(compareDeferredNotes(open, first) < 0, true);
  assert.equal(compareDeferredNotes(first, open) > 0, true);
  assert.equal(compareDeferredNotes(first, second) < 0, true);
  assert.equal(compareDeferredNotes(second, first) > 0, true);
  assert.equal(compareDeferredNotes(open, { deferred_at: null }), 0);
});
