import JSZip from "jszip";
import {
  emptyAttendee,
  emptyJobLine,
  emptyTopicItem,
  type MeetingAttendee,
  type MeetingJobLine,
  type MeetingTopicItem,
  type PaintMeetingContent,
} from "./paintMeeting.js";

type AgendaRow = {
  company: string;
  title: string;
  notes: string;
  action: string;
};

type AgendaSection = {
  title: string;
  rows: AgendaRow[];
};

type ParsedMeeting = {
  title: string;
  meetingDate: string;
  meetingTime: string;
  purpose: string;
  nextMeeting: string;
  attendees: MeetingAttendee[];
  sections: AgendaSection[];
};

function decodeXml(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, digits: string) => String.fromCharCode(Number(digits)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}

function isElement(xml: string, index: number, name: string): boolean {
  const token = `<w:${name}`;
  if (!xml.startsWith(token, index)) return false;
  const next = xml[index + token.length];
  return next === ">" || next === " " || next === "/";
}

function findElement(xml: string, name: string, from: number): number {
  const token = `<w:${name}`;
  let index = from;
  while (index < xml.length) {
    const found = xml.indexOf(token, index);
    if (found < 0) return -1;
    if (isElement(xml, found, name)) return found;
    index = found + token.length;
  }
  return -1;
}

function blockEnd(xml: string, start: number, name: string): number {
  const openEnd = xml.indexOf(">", start);
  if (openEnd < 0) return xml.length;
  if (xml[openEnd - 1] === "/") return openEnd + 1;
  const close = `</w:${name}>`;
  let depth = 0;
  let index = start;
  while (index < xml.length) {
    const nextOpen = findElement(xml, name, index);
    const nextClose = xml.indexOf(close, index);
    if (nextClose < 0) return xml.length;
    if (nextOpen >= 0 && nextOpen < nextClose) {
      depth += 1;
      index = xml.indexOf(">", nextOpen) + 1;
      continue;
    }
    depth -= 1;
    if (depth === 0) return nextClose + close.length;
    index = nextClose + close.length;
  }
  return xml.length;
}

function paragraphText(xml: string): string {
  const withBreaks = xml.replace(/<w:br\b[^>]*\/>/g, "\n").replace(/<w:cr\b[^>]*\/>/g, "\n").replace(/<w:tab\b[^>]*\/>/g, " ");
  return [...withBreaks.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((match) => decodeXml(match[1] ?? ""))
    .join("")
    .replace(/\u00a0/g, " ")
    .trim();
}

function paragraphsIn(xml: string): string[] {
  const texts: string[] = [];
  let index = 0;
  while (index < xml.length) {
    const start = findElement(xml, "p", index);
    if (start < 0) break;
    const end = blockEnd(xml, start, "p");
    const text = paragraphText(xml.slice(start, end));
    if (text) texts.push(text);
    index = end;
  }
  return texts;
}

function cellsIn(rowXml: string): string[][] {
  const cells: string[][] = [];
  let index = 0;
  while (index < rowXml.length) {
    const start = findElement(rowXml, "tc", index);
    if (start < 0) break;
    const end = blockEnd(rowXml, start, "tc");
    cells.push(paragraphsIn(rowXml.slice(start, end)));
    index = end;
  }
  return cells;
}

function rowsIn(tableXml: string): string[][][] {
  const rows: string[][][] = [];
  let index = 0;
  while (index < tableXml.length) {
    const start = findElement(tableXml, "tr", index);
    if (start < 0) break;
    const end = blockEnd(tableXml, start, "tr");
    rows.push(cellsIn(tableXml.slice(start, end)));
    index = end;
  }
  return rows;
}

function bodyBlocks(xml: string): { kind: "p" | "tbl"; xml: string }[] {
  const bodyStart = xml.indexOf("<w:body");
  const body = bodyStart < 0 ? xml : xml.slice(xml.indexOf(">", bodyStart) + 1, xml.lastIndexOf("</w:body>"));
  const blocks: { kind: "p" | "tbl"; xml: string }[] = [];
  let index = 0;
  while (index < body.length) {
    const paragraph = findElement(body, "p", index);
    const table = findElement(body, "tbl", index);
    if (paragraph < 0 && table < 0) break;
    const kind = table >= 0 && (paragraph < 0 || table < paragraph) ? "tbl" : "p";
    const start = kind === "tbl" ? table : paragraph;
    const end = blockEnd(body, start, kind);
    blocks.push({ kind, xml: body.slice(start, end) });
    index = end;
  }
  return blocks;
}

function labeled(text: string, label: string): string | null {
  const prefix = `${label}:`;
  if (!text.toLowerCase().startsWith(prefix.toLowerCase())) return null;
  return text.slice(prefix.length).trim();
}

function parseWhen(value: string): { meetingDate: string; meetingTime: string } {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s*@\s*([\s\S]*))?$/.exec(value.trim());
  if (!match) return { meetingDate: "", meetingTime: "" };
  const month = match[1]!.padStart(2, "0");
  const day = match[2]!.padStart(2, "0");
  return { meetingDate: `${match[3]}-${month}-${day}`, meetingTime: (match[4] ?? "").trim() };
}

function sectionKey(title: string): string {
  return title.replace(/:\s*$/, "").trim().toLowerCase();
}

function isAttendeeTable(rows: string[][][]): boolean {
  const header = (rows[0] ?? []).map((cell) => (cell[0] ?? "").trim().toLowerCase());
  return header.includes("name") && header.includes("email") && header.includes("present");
}

function attendeesFrom(rows: string[][][]): MeetingAttendee[] {
  return rows.slice(1).map((row) => {
    const [name = "", company = "", position = "", phone = "", email = "", present = ""] = row.map((cell) => cell.join("\n").trim());
    return {
      ...emptyAttendee(),
      name,
      company,
      position,
      phone,
      email,
      present: !/^absent$/i.test(present),
    };
  }).filter((person) => person.name || person.company || person.email);
}

function agendaFrom(rows: string[][][]): AgendaSection[] {
  const sections: AgendaSection[] = [];
  let current: AgendaSection | null = null;
  for (const row of rows) {
    const itemLines = row[0] ?? [];
    const item = (itemLines[0] ?? "").trim();
    if (/^\d+\.0$/.test(item)) {
      current = { title: (row[1] ?? []).join(" ").replace(/:\s*$/, "").trim(), rows: [] };
      sections.push(current);
      continue;
    }
    if (!current || !/^\d+\.\d+$/.test(item)) continue;
    const discussion = row[1] ?? [];
    const [title = "", ...notes] = discussion;
    current.rows.push({
      company: itemLines.slice(1).join("\n").trim(),
      title: title.trim(),
      notes: notes.join("\n").trim(),
      action: (row[2] ?? []).join("\n").trim(),
    });
  }
  return sections.filter((section) => section.title);
}

/** Read the meeting Word file's document.xml. */
export function readMeetingDocumentXml(xml: string): ParsedMeeting {
  const blocks = bodyBlocks(xml);
  let title = "";
  let meetingDate = "";
  let meetingTime = "";
  let purpose = "";
  let nextMeeting = "";
  const attendees: MeetingAttendee[] = [];
  const sections: AgendaSection[] = [];
  for (const block of blocks) {
    if (block.kind === "p") {
      const text = paragraphText(block.xml);
      if (!text || /^attendees$/i.test(text)) continue;
      const date = labeled(text, "Meeting Date");
      const meetingPurpose = labeled(text, "Meeting Purpose");
      const next = labeled(text, "Next Meeting Scheduled");
      if (date !== null) {
        const when = parseWhen(date);
        if (when.meetingDate) meetingDate = when.meetingDate;
        if (when.meetingTime) meetingTime = when.meetingTime;
      } else if (meetingPurpose !== null) {
        purpose = meetingPurpose;
      } else if (next !== null) {
        nextMeeting = next;
      } else if (!title) {
        title = text;
      }
      continue;
    }
    const rows = rowsIn(block.xml);
    if (isAttendeeTable(rows)) attendees.push(...attendeesFrom(rows));
    else sections.push(...agendaFrom(rows));
  }
  return { title, meetingDate, meetingTime, purpose, nextMeeting, attendees, sections };
}

function sameText(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

/** Fill the open meeting from a downloaded Word agenda. Ids stay when the row still matches. */
export function applyMeetingDocument(content: PaintMeetingContent, parsed: ParsedMeeting): PaintMeetingContent {
  const next: PaintMeetingContent = {
    ...content,
    title: parsed.title || content.title,
    meetingDate: parsed.meetingDate || content.meetingDate,
    meetingTime: parsed.meetingTime || content.meetingTime,
    purpose: parsed.purpose || content.purpose,
    nextMeeting: parsed.nextMeeting || content.nextMeeting,
    groups: content.groups.map((group) => ({ ...group, lines: group.lines.map((line) => ({ ...line })) })),
    topics: content.topics.map((topic) => ({ ...topic, items: topic.items.map((item) => ({ ...item })) })),
  };
  if (parsed.attendees.length) {
    next.attendees = parsed.attendees.map((person) => {
      const existing = content.attendees.find(
        (row) =>
          (person.email && sameText(row.email, person.email)) || (person.name && sameText(row.name, person.name)),
      );
      return { ...person, id: existing?.id ?? person.id };
    });
  }
  for (const section of parsed.sections) {
    const key = sectionKey(section.title);
    const group = next.groups.find((item) => sectionKey(item.title) === key);
    if (group) {
      const original = content.groups.find((item) => item.id === group.id)?.lines ?? [];
      group.lines = section.rows.map((row) => {
        const existing = original.find((line) => row.title && sameText(line.job, row.title));
        const line: MeetingJobLine = existing ? { ...existing } : emptyJobLine();
        return { ...line, company: row.company, job: row.title, notes: row.notes, action: row.action };
      });
      if (!group.lines.length) group.lines = [emptyJobLine()];
      continue;
    }
    const topic = next.topics.find((item) => sectionKey(item.title) === key);
    if (!topic) continue;
    const original = content.topics.find((item) => item.id === topic.id)?.items ?? [];
    topic.items = section.rows.map((row) => {
      const existing = original.find((item) => row.title && sameText(item.title, row.title));
      const item: MeetingTopicItem = existing ? { ...existing } : emptyTopicItem();
      return { ...item, title: row.title, notes: row.notes, action: row.action };
    });
    if (!topic.items.length) topic.items = [emptyTopicItem()];
  }
  return next;
}

export async function applyMeetingDocx(content: PaintMeetingContent, bytes: ArrayBuffer): Promise<PaintMeetingContent> {
  const zip = await JSZip.loadAsync(bytes);
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("This Word file has no document to read.");
  const parsed = readMeetingDocumentXml(xml);
  if (!parsed.attendees.length && !parsed.sections.length) {
    throw new Error("This Word file does not look like a meeting agenda.");
  }
  return applyMeetingDocument(content, parsed);
}
