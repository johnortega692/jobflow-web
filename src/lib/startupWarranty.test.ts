import assert from "node:assert/strict";
import test from "node:test";
import { defaultJobInfo } from "../types/jobInfo.ts";
import {
  applyCustomGcStartupItems,
  itemNeedsAttention,
  parseStartupItems,
  patchWarrantyItem,
  startupItemsProgress,
  WARRANTY_ITEM_ID,
  warrantyItem,
} from "./projectStartupItems.ts";
import { collectOtherAttentionAlerts } from "./startupSiteReadyDigest.ts";
import type { ProjectForm } from "../types/database.ts";

test("warranty stays on standby and out of the digest until a timer is set", () => {
  const storedOff = parseStartupItems({
    version: 2,
    items: [{ id: WARRANTY_ITEM_ID, enabled: false, complete: false, dueDate: null }],
  });
  const warranty = warrantyItem(storedOff);
  assert.equal(warranty?.enabled, true);
  assert.equal(warranty?.label, "Warranty");
  assert.equal(itemNeedsAttention(warranty!, defaultJobInfo()), false);

  const before = startupItemsProgress(storedOff);
  const custom = applyCustomGcStartupItems(storedOff);
  assert.equal(warrantyItem(custom)?.enabled, true);

  const timed = patchWarrantyItem(storedOff, { dueDate: "2026-12-20", complete: false }, "Ada");
  const timedWarranty = warrantyItem(timed);
  assert.equal(timedWarranty?.dueDate, "2026-12-20");
  assert.equal(itemNeedsAttention(timedWarranty!, defaultJobInfo()), true);
  assert.equal(startupItemsProgress(timed).total, before.total);

  const jobInfo = { ...defaultJobInfo(), start_date: "12/01/2026" };
  function digestIds(state: typeof storedOff): string[] {
    const project = {
      id: "00000000-0000-4000-8000-000000000001",
      job_number: "100",
      job_name: "Warranty job",
      job_address: "",
      job_address2: "",
      contractor: "",
      architect: "",
      owner: "",
      jobInfo,
      data: { startup_items: state },
    } as unknown as ProjectForm;
    return collectOtherAttentionAlerts([project]).flatMap((alert) => alert.items.map((item) => item.id));
  }

  assert.equal(digestIds(storedOff).includes(WARRANTY_ITEM_ID), false);
  assert.equal(digestIds(timed).includes(WARRANTY_ITEM_ID), true);

  const done = patchWarrantyItem(timed, { complete: true }, "Ada");
  assert.equal(digestIds(done).includes(WARRANTY_ITEM_ID), false);
  assert.equal(itemNeedsAttention(warrantyItem(done)!, jobInfo), false);
});
