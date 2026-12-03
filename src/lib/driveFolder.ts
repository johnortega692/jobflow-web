export type DriveFolderFile = {
  id: string;
  name: string;
  /** Drive modified time, when the folder listing includes it. */
  modifiedTime?: string;
};

const FOLDER_IN_PATH = /\/folders\/([a-zA-Z0-9_-]+)/;
const ID_PARAM = /[?&]id=([a-zA-Z0-9_-]+)/;
const FILE_ID = /^[a-zA-Z0-9_-]{10,}$/;

export function driveFolderId(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const fromPath = FOLDER_IN_PATH.exec(trimmed)?.[1];
  if (fromPath && FILE_ID.test(fromPath)) return fromPath;
  const fromQuery = ID_PARAM.exec(trimmed)?.[1];
  if (fromQuery && FILE_ID.test(fromQuery)) return fromQuery;
  if (FILE_ID.test(trimmed)) return trimmed;
  return null;
}

/** File names from the public Google Drive folder page. */
export function parseDriveFolderPage(html: string): DriveFolderFile[] {
  const files = new Map<string, string>();
  const rows = /data-id="([a-zA-Z0-9_-]{20,})"[^>]*data-tooltip="([^"]+?)\s+PDF"/g;
  for (const match of html.matchAll(rows)) {
    const id = match[1];
    const name = decodeFolderName(match[2] ?? "");
    if (id && name.toLowerCase().endsWith(".pdf") && FILE_ID.test(id)) files.set(id, name);
  }
  for (const file of parseEmbeddedFolder(html)) files.set(file.id, file.name);
  return [...files.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Older public folder markup. */
export function parseEmbeddedFolder(html: string): DriveFolderFile[] {
  const files = new Map<string, string>();
  const entries = /id="entry-([a-zA-Z0-9_-]+)"[\s\S]{0,800}?class="flip-entry-title">([^<]+)/g;
  for (const match of html.matchAll(entries)) {
    const id = match[1];
    const name = decodeFolderName(match[2] ?? "");
    if (id && name && FILE_ID.test(id)) files.set(id, name);
  }
  const links = /\/file\/d\/([a-zA-Z0-9_-]+)\/[^"'<\s]*[\s\S]{0,240}?([^<>"']+\.pdf)/gi;
  for (const match of html.matchAll(links)) {
    const id = match[1];
    const name = decodeFolderName(match[2] ?? "");
    if (id && name && FILE_ID.test(id) && !files.has(id)) files.set(id, name);
  }
  return [...files.entries()]
    .map(([id, name]) => ({ id, name }))
    .filter((file) => file.name.toLowerCase().endsWith(".pdf"))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function folderNeedsAccess(html: string): boolean {
  return /you need access|request access|sign in to continue|access denied/i.test(html);
}

/** A date to show beside the file name. A YYMMDD piece of the name wins, then the Drive modified date. */
export function driveFileDateLabel(file: Pick<DriveFolderFile, "name" | "modifiedTime">): string {
  return dateInFileName(file.name) || labelFromIso(file.modifiedTime ?? "");
}

function dateInFileName(name: string): string {
  for (const token of name.split(/[_\s.-]+/)) {
    if (!/^\d{6}$/.test(token)) continue;
    const year = 2000 + Number(token.slice(0, 2));
    const month = Number(token.slice(2, 4));
    const day = Number(token.slice(4, 6));
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) continue;
    return `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}/${year}`;
  }
  return "";
}

function labelFromIso(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return "";
  return `${match[2]}/${match[3]}/${match[1]}`;
}

function decodeFolderName(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
