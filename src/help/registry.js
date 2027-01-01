import { packagePage } from "./package.js";
import { submittalPaint } from "./submittalPaint.js";
const pages = {
    [submittalPaint.id]: submittalPaint,
    [packagePage.id]: packagePage,
};
export function getHelpPage(id) {
    return pages[id] ?? null;
}
