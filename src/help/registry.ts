import { packagePage } from "./package.js";
import { submittalPaint } from "./submittalPaint.js";
import type { HelpPage } from "./types";

const pages: Record<string, HelpPage> = {
  [submittalPaint.id]: submittalPaint,
  [packagePage.id]: packagePage,
};

export function getHelpPage(id: string): HelpPage | null {
  return pages[id] ?? null;
}
