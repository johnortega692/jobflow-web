import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeImportedPaintItems, type PaintScheduleDraftPayload } from "./paintScheduleAdd.ts";
import { emptyPaintItem, normalizePaintSubmittal } from "../types/tradeDocuments.ts";

function payload(items: PaintScheduleDraftPayload["items"], sections = ["09 91 23 - Interior Painting"]): PaintScheduleDraftPayload {
  return { sections, items };
}

describe("paint schedule add", () => {
  it("appends new items with the draft ids and skips ids already on the submittal", () => {
    const current = normalizePaintSubmittal({
      spec_section: "09 91 23 - Interior Painting",
      items: [{ ...emptyPaintItem(), id: "keep-1", label: "P-1", color: "White" }],
    });
    const result = mergeImportedPaintItems(
      current,
      payload([
        {
          id: "keep-1",
          label: "P-1",
          manufacturer: "BM",
          color: "White",
          product: "Aura",
          sheen: "eggshell",
          surfaces: "",
          specIndex: 0,
        },
        {
          id: "new-2",
          label: "P-2",
          manufacturer: "BM",
          color: "Gray",
          product: "Aura",
          sheen: "eggshell",
          surfaces: "walls",
          specIndex: 0,
        },
      ]),
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.alreadyPresentIds, ["keep-1"]);
    assert.deepEqual(result.addedIds, ["new-2"]);
    assert.equal(result.next.items.filter((item) => item.id === "keep-1").length, 1);
    assert.equal(result.next.items.some((item) => item.id === "new-2" && item.color === "Gray"), true);
  });

  it("blocks add when a second edit already used the same label", () => {
    const current = normalizePaintSubmittal({
      spec_section: "09 91 23 - Interior Painting",
      items: [{ ...emptyPaintItem(), label: "P-15", color: "White" }],
    });
    const result = mergeImportedPaintItems(
      current,
      payload([
        {
          id: "draft-15",
          label: "P-15",
          manufacturer: "BM",
          color: "Gray",
          product: "",
          sheen: "flat",
          surfaces: "",
          specIndex: 0,
        },
      ]),
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.reason, "duplicate");
  });

  it("blocks add when the latest submittal is locked and does not invent a revision", () => {
    const current = normalizePaintSubmittal({
      issue_status: "issued",
      revision_number: 2,
      spec_section: "09 91 23 - Interior Painting",
      items: [{ ...emptyPaintItem(), label: "P-1", color: "White" }],
    });
    const result = mergeImportedPaintItems(
      current,
      payload([
        {
          id: "draft-2",
          label: "P-2",
          manufacturer: "BM",
          color: "Gray",
          product: "",
          sheen: "flat",
          surfaces: "",
          specIndex: 0,
        },
      ]),
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.reason, "locked");
    assert.equal(current.revision_number, 2);
  });

  it("adds a new spec section from the draft without dropping existing items", () => {
    const current = normalizePaintSubmittal({
      spec_section: "09 91 23 - Interior Painting",
      items: [{ ...emptyPaintItem(), label: "P-1", color: "White" }],
    });
    const result = mergeImportedPaintItems(
      current,
      payload(
        [
          {
            id: "ext-1",
            label: "E-1",
            manufacturer: "SW",
            color: "Black",
            product: "",
            sheen: "flat",
            surfaces: "",
            specIndex: 1,
          },
        ],
        ["09 91 23 - Interior Painting", "09 91 13 - Exterior Painting"],
      ),
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.next.spec_sections?.includes("09 91 13 - Exterior Painting"), true);
    assert.equal(result.next.items.some((item) => item.id === "ext-1" && item.spec_index === 1), true);
    assert.equal(result.next.items.some((item) => item.label === "P-1"), true);
  });
});
