import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addPaintSpecSection,
  emptyPaintItem,
  normalizePaintSubmittal,
  paintItemSpecIndex,
  paintItemSpecSection,
  paintSpecAssignment,
  paintSpecAutoLabel,
  paintSpecShowFloor,
  removePaintSpecSection,
  setPaintSpecAutoLabel,
  setPaintSpecShowFloor,
} from "../types/tradeDocuments.ts";

describe("paint spec sections", () => {
  it("keeps more than two CSI sections and maps legacy secondary rows", () => {
    let draft = normalizePaintSubmittal({
      spec_section: "09 91 23 - Interior Painting",
      spec_section_secondary: "09 91 13 - Exterior Painting",
      items: [
        { ...emptyPaintItem(), color: "Cold Foam", spec_scope: "primary" },
        { ...emptyPaintItem(), color: "Iron Ore", spec_scope: "secondary" },
      ],
    });
    draft = addPaintSpecSection(draft, "09 96 00 - High-Performance Coatings");
    assert.equal(draft.spec_sections?.length, 3);
    assert.equal(paintItemSpecIndex(draft.items[1]!, 3), 1);
    assert.equal(paintItemSpecSection(draft.items[1]!, draft), "09 91 13 - Exterior Painting");
    const legacySecondary = normalizePaintSubmittal({
      spec_sections: ["09 91 23 - Interior Painting", "09 91 13 - Exterior Painting"],
      items: [{ ...emptyPaintItem(), color: "Iron Ore", spec_scope: "secondary" }],
    });
    assert.equal(paintItemSpecIndex(legacySecondary.items[0]!, 2), 1);
  });

  it("moves rows off a removed third section", () => {
    let draft = normalizePaintSubmittal({
      spec_sections: [
        "09 91 23 - Interior Painting",
        "09 91 13 - Exterior Painting",
        "09 96 00 - High-Performance Coatings",
      ],
      items: [{ ...emptyPaintItem(), color: "Safety Yellow", ...paintSpecAssignment(2) }],
    });
    const removed = removePaintSpecSection(draft, 2, { confirmed: true });
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.equal(removed.draft.spec_sections?.length, 2);
    assert.equal(paintItemSpecIndex(removed.draft.items[0]!, 2), 0);
  });

  it("keeps Location and Auto-label separate on each spec table", () => {
    let draft = normalizePaintSubmittal({
      spec_sections: ["09 91 23 - Interior Painting", "09 91 13 - Exterior Painting"],
      show_floor: true,
      auto_label: false,
      items: [
        { ...emptyPaintItem(), color: "Cold Foam", label: "PT-1", ...paintSpecAssignment(0) },
        { ...emptyPaintItem(), color: "Iron Ore", label: "PT-2", ...paintSpecAssignment(1) },
      ],
    });
    assert.equal(paintSpecShowFloor(draft, 0), true);
    assert.equal(paintSpecShowFloor(draft, 1), false);
    draft = setPaintSpecShowFloor(draft, 1, true);
    draft = setPaintSpecAutoLabel(draft, 1, true);
    assert.equal(paintSpecShowFloor(draft, 1), true);
    assert.equal(paintSpecAutoLabel(draft, 0), false);
    assert.equal(paintSpecAutoLabel(draft, 1), true);
    assert.equal(draft.items[0]?.label, "PT-1");
    assert.equal(draft.items[1]?.label, "A");
    draft = addPaintSpecSection(draft, "09 96 00 - High-Performance Coatings");
    assert.equal(paintSpecShowFloor(draft, 2), false);
    assert.equal(paintSpecAutoLabel(draft, 2), false);
  });
});
