import assert from "node:assert/strict";
import test from "node:test";
import { openEmailCompose } from "./paintVendorEmail.ts";

function stubWindow(open: (url: string) => { opener: object | null } | null) {
  const previous = globalThis.window;
  globalThis.window = { open } as unknown as Window & typeof globalThis;
  return () => {
    globalThis.window = previous;
  };
}

test("Gmail compose opens one tab with the vendor in To and the crew in Cc", () => {
  const opened: string[] = [];
  const popup = { opener: {} };
  const restore = stubWindow((url) => {
    opened.push(url);
    return popup;
  });
  try {
    const result = openEmailCompose(
      ["vendor@example.com"],
      ["super@example.com", "foreman@example.com"],
      "Brushouts 1151",
      "",
    );
    assert.equal(result.ok, true);
    assert.equal(opened.length, 1);
    assert.match(opened[0]!, /^https:\/\/mail\.google\.com\/mail\/\?/);
    assert.match(opened[0]!, /vendor%40example\.com|vendor@example\.com/);
    assert.match(opened[0]!, /super%40example\.com|super@example\.com/);
    assert.match(opened[0]!, /foreman%40example\.com|foreman@example\.com/);
    assert.equal(popup.opener, null);
    assert.equal(result.warning, undefined);
  } finally {
    restore();
  }
});

test("a blocked Gmail tab falls back to one mailto", () => {
  const opened: string[] = [];
  const restore = stubWindow((url) => {
    opened.push(url);
    if (opened.length === 1) return null;
    return { opener: {} };
  });
  try {
    const result = openEmailCompose(["vendor@example.com"], ["super@example.com"], "Brushouts", "");
    assert.equal(result.ok, true);
    assert.equal(opened.length, 2);
    assert.match(opened[0]!, /^https:\/\/mail\.google\.com\/mail\/\?/);
    assert.match(opened[1]!, /^mailto:/);
    assert.match(result.warning ?? "", /Pop-up blocked/);
  } finally {
    restore();
  }
});
