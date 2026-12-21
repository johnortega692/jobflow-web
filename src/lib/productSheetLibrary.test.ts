import assert from "node:assert/strict";
import test from "node:test";
import {
  isLibrarySheetPath,
  libraryProductGroups,
  libraryProductGroupsMatching,
  libraryStoragePath,
  matchingLibrarySheets,
  sha256Hex,
  type ProductSheetLibraryRow,
} from "./productSheetLibrary.ts";

const rows: ProductSheetLibraryRow[] = [
  {
    id: "1",
    kind: "sds",
    manufacturer: "PPG",
    product: "Speedhide",
    finish_type: "Eggshell",
    filename: "PPG - Speedhide - Eggshell - SDS.pdf",
    storage_path: "library/abc.pdf",
    content_hash: "a".repeat(64),
  },
  {
    id: "2",
    kind: "product_data",
    manufacturer: "Sherwin-Williams",
    product: "ProMar 200",
    finish_type: "",
    filename: "SW ProMar.pdf",
    storage_path: "library/def.pdf",
    content_hash: "b".repeat(64),
  },
];

test("library paths stay out of a job folder", () => {
  assert.equal(isLibrarySheetPath("library/abc.pdf"), true);
  assert.equal(isLibrarySheetPath("job/section/sds.pdf"), false);
  assert.equal(libraryStoragePath("abc"), "library/abc.pdf");
});

test("library search uses the manufacturer and product already typed", () => {
  assert.deepEqual(
    matchingLibrarySheets(rows, { manufacturer: "ppg", product: "speed" }).map((row) => row.id),
    ["1"],
  );
  assert.deepEqual(
    matchingLibrarySheets(rows, { manufacturer: "", product: "" }).map((row) => row.id),
    [],
  );
  assert.deepEqual(
    matchingLibrarySheets(rows, { manufacturer: "SW", product: "ProMar" }).map((row) => row.id),
    ["2"],
  );
  assert.deepEqual(
    matchingLibrarySheets(
      [
        ...rows,
        {
          ...rows[0],
          id: "3",
          finish_type: "Flat",
          filename: "PPG - Speedhide - Flat - SDS.pdf",
        },
        {
          ...rows[0],
          id: "4",
          finish_type: "",
          filename: "PPG - Speedhide - SDS.pdf",
        },
      ],
      { manufacturer: "ppg", product: "speed", finish_type: "Flat" },
    ).map((row) => row.id),
    ["3", "4", "1"],
  );
});

test("library products group the saved sheets for one finish", () => {
  const groups = libraryProductGroups([
    ...rows,
    {
      ...rows[0]!,
      id: "3",
      kind: "product_data",
      filename: "PPG - Speedhide - Eggshell.pdf",
      storage_path: "library/ghi.pdf",
      content_hash: "c".repeat(64),
    },
  ]);
  assert.deepEqual(
    groups.map((group) => ({
      product: group.product,
      finish: group.finish_type,
      kinds: group.sheets.map((sheet) => sheet.kind),
    })),
    [
      { product: "Speedhide", finish: "Eggshell", kinds: ["product_data", "sds"] },
      { product: "ProMar 200", finish: "", kinds: ["product_data"] },
    ],
  );
  assert.deepEqual(
    libraryProductGroupsMatching(groups, "speed eggshell").map((group) => group.product),
    ["Speedhide"],
  );
});

test("the same PDF bytes hash to the same library key", async () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  assert.equal(await sha256Hex(bytes), await sha256Hex(bytes));
  assert.equal((await sha256Hex(bytes)).length, 64);
});
