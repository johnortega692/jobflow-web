import assert from "node:assert/strict";
import test from "node:test";
import { icbiForemanPatch, parseIcbiForemen, projectForemanContacts } from "./jobInfo.ts";
import { defaultJobInfo } from "../types/jobInfo.ts";

test("a saved single foreman still loads as one assignment", () => {
  const foremen = parseIcbiForemen(undefined, {
    id: "foreman-1",
    name: "Ana Lopez",
    email: "ana@example.com",
  });
  assert.deepEqual(foremen, [{ id: "foreman-1", name: "Ana Lopez", email: "ana@example.com" }]);
});

test("several foremen keep every name and email", () => {
  const patch = icbiForemanPatch([
    { id: "a", name: "Ana Lopez", email: "ana@example.com" },
    { id: "b", name: "Ben Ortiz", email: "ben@example.com" },
  ]);
  assert.equal(patch.icbi_foreman, "Ana Lopez, Ben Ortiz");
  assert.equal(patch.icbi_foreman_email, "ana@example.com, ben@example.com");
  assert.equal(patch.staff_foreman_id, "a");
  assert.equal(patch.icbi_foremen.length, 2);
});

test("contacts fall back to the single foreman fields", () => {
  const info = defaultJobInfo();
  info.icbi_foreman = "Ana Lopez";
  info.icbi_foreman_email = "ana@example.com";
  assert.deepEqual(projectForemanContacts(info), [
    { id: "", name: "Ana Lopez", email: "ana@example.com" },
  ]);
});
