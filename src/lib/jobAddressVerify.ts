import { usStateAbbrev } from "./jobAddressUtils.js";

export type JobAddressInput = {
  street: string;
  city: string;
  state: string;
  zip: string;
};

export type VerifiedAddress = {
  street: string;
  city: string;
  state: string;
  zip: string;
  label: string;
};

export type AddressCheck = {
  status: "match" | "suggest" | "none";
  suggestions: VerifiedAddress[];
  message: string;
};

const STREET_WORDS: Record<string, string> = {
  NORTH: "N",
  SOUTH: "S",
  EAST: "E",
  WEST: "W",
  NORTHEAST: "NE",
  NORTHWEST: "NW",
  SOUTHEAST: "SE",
  SOUTHWEST: "SW",
  AVENUE: "AVE",
  STREET: "ST",
  ROAD: "RD",
  DRIVE: "DR",
  BOULEVARD: "BLVD",
  LANE: "LN",
  COURT: "CT",
  PLACE: "PL",
  CIRCLE: "CIR",
  PARKWAY: "PKWY",
  HIGHWAY: "HWY",
  TERRACE: "TER",
  WAY: "WAY",
};

const DISPLAY_WORDS: Record<string, string> = {
  N: "N",
  S: "S",
  E: "E",
  W: "W",
  NE: "NE",
  NW: "NW",
  SE: "SE",
  SW: "SW",
  AVE: "Ave",
  ST: "St",
  RD: "Rd",
  DR: "Dr",
  BLVD: "Blvd",
  LN: "Ln",
  CT: "Ct",
  PL: "Pl",
  CIR: "Cir",
  PKWY: "Pkwy",
  HWY: "Hwy",
  TER: "Ter",
  WAY: "Way",
};

type CensusMatch = {
  addressComponents?: {
    zip?: string;
    streetName?: string;
    city?: string;
    preDirection?: string;
    suffixDirection?: string;
    state?: string;
    suffixType?: string;
    fromAddress?: string;
    toAddress?: string;
  };
};

function titleWord(word: string): string {
  if (!word) return "";
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function displayToken(raw: string): string {
  const token = raw.trim().toUpperCase();
  if (!token) return "";
  return DISPLAY_WORDS[token] ?? titleWord(token);
}

function foldStreet(value: string): string {
  const words = value
    .toUpperCase()
    .replace(/\./g, "")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => STREET_WORDS[word] ?? word);
  return words.join(" ");
}

function foldPlace(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function zip5(value: string): string {
  return value.trim().slice(0, 5);
}

function sameAddress(input: JobAddressInput, suggestion: VerifiedAddress): boolean {
  if (foldStreet(input.street) !== foldStreet(suggestion.street)) return false;
  if (foldPlace(input.city) !== foldPlace(suggestion.city)) return false;
  if (usStateAbbrev(input.state).toUpperCase() !== suggestion.state.toUpperCase()) return false;
  return zip5(input.zip) === zip5(suggestion.zip);
}

export function addressFromCensusMatch(match: CensusMatch, enteredStreet: string): VerifiedAddress | null {
  const parts = match.addressComponents;
  const city = (parts?.city ?? "").trim();
  const state = (parts?.state ?? "").trim().toUpperCase();
  if (!city || !state) return null;
  const from = Number(parts?.fromAddress);
  const to = Number(parts?.toAddress);
  const enteredNumber = enteredStreet.trim().match(/^(\d+)/)?.[1] ?? "";
  const number =
    enteredNumber && Number.isFinite(from) && Number.isFinite(to) && Number(enteredNumber) >= from && Number(enteredNumber) <= to
      ? enteredNumber
      : (parts?.fromAddress ?? enteredNumber).trim();
  const street = [number, displayToken(parts?.preDirection ?? ""), displayToken(parts?.streetName ?? ""), displayToken(parts?.suffixType ?? ""), displayToken(parts?.suffixDirection ?? "")]
    .filter(Boolean)
    .join(" ");
  if (!street) return null;
  const zip = zip5(parts?.zip ?? "");
  const prettyCity = city.split(/\s+/).map(titleWord).join(" ");
  return {
    street,
    city: prettyCity,
    state,
    zip,
    label: `${street}, ${prettyCity}, ${state}${zip ? ` ${zip}` : ""}`,
  };
}

export function compareJobAddress(input: JobAddressInput, suggestions: VerifiedAddress[]): AddressCheck {
  const unique: VerifiedAddress[] = [];
  const seen = new Set<string>();
  for (const suggestion of suggestions) {
    const key = suggestion.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(suggestion);
    if (unique.length === 4) break;
  }
  if (!unique.length) {
    return {
      status: "none",
      suggestions: [],
      message: "No matching address found. Check the street, city, and ZIP.",
    };
  }
  if (unique.some((suggestion) => sameAddress(input, suggestion))) {
    return { status: "match", suggestions: [], message: "This address matches." };
  }
  return {
    status: "suggest",
    suggestions: unique,
    message: "This address doesn't match. Choose a suggestion.",
  };
}

export function censusQueries(input: JobAddressInput): string[] {
  const street = input.street.trim();
  const city = input.city.trim();
  const state = usStateAbbrev(input.state).trim();
  const zip = zip5(input.zip);
  const lines = [
    [street, city, state, zip].filter(Boolean).join(", "),
    [street, city, state].filter(Boolean).join(", "),
    [street, city, zip].filter(Boolean).join(", "),
    [street, zip].filter(Boolean).join(", "),
  ];
  const seen = new Set<string>();
  return lines.filter((line) => {
    const key = line.toLowerCase();
    if (!street || line === street || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function suggestionsFromCensusBody(body: unknown, enteredStreet: string): VerifiedAddress[] {
  const matches = (body as { result?: { addressMatches?: CensusMatch[] } }).result?.addressMatches ?? [];
  return matches
    .map((match) => addressFromCensusMatch(match, enteredStreet))
    .filter((address): address is VerifiedAddress => address !== null);
}
