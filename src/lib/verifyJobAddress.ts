import { authFetch } from "./apiAuth.js";
import type { AddressCheck, JobAddressInput } from "./jobAddressVerify.js";

export type { AddressCheck, VerifiedAddress } from "./jobAddressVerify.js";

export async function verifyJobAddress(input: JobAddressInput): Promise<AddressCheck> {
  const response = await authFetch("/api/fetch-image", {
    method: "POST",
    body: JSON.stringify({ task: "verify-address", ...input }),
  });
  const body = (await response.json()) as AddressCheck & { error?: string };
  if (!response.ok) throw new Error(body.error || "Could not check that address.");
  return body;
}
