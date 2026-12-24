import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  defaultProjectsListColumnVisibility,
  hiddenProjectsListColumnCount,
  toggleProjectsListColumn,
} from "./projectListColumns.ts";

describe("projectListColumns", () => {
  it("starts with every optional column visible", () => {
    const visibility = defaultProjectsListColumnVisibility();
    assert.equal(hiddenProjectsListColumnCount(visibility), 0);
    assert.equal(visibility.cor, true);
    assert.equal(visibility.attention, true);
    assert.equal(visibility.followups, true);
    assert.equal(visibility.start, true);
  });

  it("toggles one optional column without changing the others", () => {
    const next = toggleProjectsListColumn(defaultProjectsListColumnVisibility(), "cor");
    assert.equal(next.cor, false);
    assert.equal(next.attention, true);
    assert.equal(hiddenProjectsListColumnCount(next), 1);
  });
});
