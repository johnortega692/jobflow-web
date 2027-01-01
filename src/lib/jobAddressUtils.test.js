import assert from "node:assert/strict";
import test from "node:test";
import { splitArchitectDirectoryAddress } from "./jobAddressUtils.ts";
test("saved architect address splits into street and city", () => {
    assert.deepEqual(splitArchitectDirectoryAddress("100 Montgomery St, Suite 200, San Francisco, CA 94104"), { street: "100 Montgomery St, Suite 200", cityStateZip: "San Francisco, CA 94104" });
    assert.deepEqual(splitArchitectDirectoryAddress("100 Montgomery St\nSan Francisco, CA 94104"), {
        street: "100 Montgomery St",
        cityStateZip: "San Francisco, CA 94104",
    });
    assert.deepEqual(splitArchitectDirectoryAddress("100 Montgomery St"), {
        street: "100 Montgomery St",
        cityStateZip: "",
    });
});
