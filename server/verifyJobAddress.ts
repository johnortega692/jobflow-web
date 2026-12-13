import { censusQueries, compareJobAddress, suggestionsFromCensusBody, type AddressCheck, type JobAddressInput, type VerifiedAddress } from "../src/lib/jobAddressVerify.js";

const USER_AGENT = "JobFlow/1.0 (address check)";

async function censusMatches(query: string, street: string): Promise<VerifiedAddress[]> {
  const url = new URL("https://geocoding.geo.census.gov/geocoder/locations/onelineaddress");
  url.searchParams.set("address", query);
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("format", "json");
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Could not check that address.");
  return suggestionsFromCensusBody(await response.json(), street);
}

export async function lookupJobAddress(input: JobAddressInput): Promise<AddressCheck> {
  const street = input.street.trim();
  if (!street) {
    return { status: "none", suggestions: [], message: "Enter a street address first." };
  }
  const queries = censusQueries(input);
  if (!queries.length) {
    return { status: "none", suggestions: [], message: "Add a city or ZIP so the check can find the address." };
  }
  const found: VerifiedAddress[] = [];
  for (const query of queries) {
    const matches = await censusMatches(query, street);
    found.push(...matches);
    if (found.length) break;
  }
  return compareJobAddress(input, found);
}
