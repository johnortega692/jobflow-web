import assert from "node:assert/strict";
import test from "node:test";
import { compareJobAddress, suggestionsFromCensusBody } from "./jobAddressVerify.ts";

const censusBody = {
  result: {
    addressMatches: [
      {
        addressComponents: {
          zip: "94086",
          streetName: "WASHINGTON",
          city: "SUNNYVALE",
          preDirection: "W",
          state: "CA",
          suffixType: "AVE",
          fromAddress: "200",
          toAddress: "298",
        },
      },
    ],
  },
};

test("a wrong ZIP becomes a suggestion for the matched street", () => {
  const suggestions = suggestionsFromCensusBody(censusBody, "220 West Washington Ave.");
  const check = compareJobAddress(
    { street: "220 West Washington Ave.", city: "Sunnyvale", state: "CA", zip: "94066" },
    suggestions,
  );
  assert.equal(check.status, "suggest");
  assert.equal(check.suggestions[0]?.label, "220 W Washington Ave, Sunnyvale, CA 94086");
});

test("the same street, city, state, and ZIP counts as a match", () => {
  const suggestions = suggestionsFromCensusBody(censusBody, "220 W Washington Ave");
  const check = compareJobAddress(
    { street: "220 West Washington Avenue", city: "Sunnyvale", state: "California", zip: "94086" },
    suggestions,
  );
  assert.equal(check.status, "match");
});
