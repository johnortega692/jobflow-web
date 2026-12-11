import { awaNumberFromModelText } from "../src/lib/awaNumber.js";

const PROMPT = `This is a photo of an Additional Work Authorization tag (an AWA form).

Read the printed AWA number. On Ironwood forms it is the standalone number in the top-right of the header, such as 16592.

Do not use:
- the handwritten job number (often written as #1125)
- the date
- the contractor license number
- a product or form code
- a phone number or address

Return ONLY JSON, no markdown: {"awaNumber":"16592"}
If no printed AWA number is visible, return {"awaNumber":null}.`;

type AwaBody = {
  image_base64?: string;
  media_type?: string;
};

export async function runReadAwa(body: AwaBody): Promise<{ awa_number: string | null }> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "AI reading is not configured. Add ANTHROPIC_API_KEY in Vercel → Settings → Environment Variables.",
    );
  }
  const b64 = body.image_base64?.trim();
  if (!b64) throw new Error("No image data.");

  let mediaType = body.media_type?.trim() || "image/jpeg";
  if (!mediaType.startsWith("image/")) mediaType = "image/jpeg";

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 128,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: mediaType, data: b64 },
            },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const err = (await response.json()) as { error?: { message?: string } };
      detail = err.error?.message ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(`Claude API error (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { content?: { type: string; text?: string }[] };
  let text = "";
  for (const block of data.content ?? []) {
    if (block.type === "text" && block.text) text = block.text.trim();
  }
  if (!text) throw new Error("Claude returned no text.");
  return { awa_number: awaNumberFromModelText(text) };
}
