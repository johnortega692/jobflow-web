import assert from "node:assert/strict";
import test from "node:test";
import { applyMeetingDocument, readMeetingDocumentXml } from "./paintMeetingImport.ts";
import { blankMeetingContent, copyMeetingForNextWeek, normalizeMeetingContent } from "./paintMeeting.ts";

test("an uploaded meeting file stays on the meeting", () => {
  const content = normalizeMeetingContent({
    editedFile: { path: "meeting/file.docx", name: "Agenda.docx", uploadedAt: "2026-12-11T00:00:00.000Z" },
  });
  assert.equal(content.editedFile?.name, "Agenda.docx");
  assert.equal(content.editedFile?.path, "meeting/file.docx");
});

test("a Word agenda fills the meeting fields", () => {
  const xml = `<?xml version="1.0"?><w:document><w:body>
    <w:p><w:r><w:t>Meeting Agenda</w:t></w:r></w:p>
    <w:p><w:r><w:t>Meeting Date: 12/11/2026 @ 1:00 PM PST</w:t></w:r></w:p>
    <w:p><w:r><w:t>Meeting Purpose: Weekly Paint Meeting</w:t></w:r></w:p>
    <w:p><w:r><w:t>Next Meeting Scheduled: Thursday 12/18 @ 1:00 PM</w:t></w:r></w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Company</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Position</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Phone</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Email</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Present</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>Ada</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>ICBI</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>PM</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>555</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>ada@example.com</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Absent</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1.0</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Active Projects:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p/></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1.1</w:t></w:r></w:p><w:p><w:r><w:t>GC Co</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>123 Main</w:t></w:r></w:p><w:p><w:r><w:t>Updated note</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Call GC</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>2.0</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Safety Issues:</w:t></w:r></w:p></w:tc>
        <w:tc><w:p/></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>2.1</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Ladders</w:t></w:r></w:p><w:p><w:r><w:t>Check ties</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Order more</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
  </w:body></w:document>`;
  const parsed = readMeetingDocumentXml(xml);
  const applied = applyMeetingDocument(blankMeetingContent("2026-12-01"), parsed);
  assert.equal(applied.title, "Meeting Agenda");
  assert.equal(applied.meetingDate, "2026-12-11");
  assert.equal(applied.meetingTime, "1:00 PM PST");
  assert.equal(applied.purpose, "Weekly Paint Meeting");
  assert.equal(applied.nextMeeting, "Thursday 12/18 @ 1:00 PM");
  assert.equal(applied.attendees[0]?.name, "Ada");
  assert.equal(applied.attendees[0]?.present, false);
  const active = applied.groups.find((group) => group.title === "Active Projects");
  assert.equal(active?.lines[0]?.company, "GC Co");
  assert.equal(active?.lines[0]?.job, "123 Main");
  assert.equal(active?.lines[0]?.notes, "Updated note");
  assert.equal(active?.lines[0]?.action, "Call GC");
  const safety = applied.topics.find((topic) => topic.title === "Safety Issues");
  assert.equal(safety?.items[0]?.title, "Ladders");
  assert.equal(safety?.items[0]?.notes, "Check ties");
  assert.equal(safety?.items[0]?.action, "Order more");
});

test("a copied meeting does not keep the edited file", () => {
  const content = normalizeMeetingContent({
    meetingDate: "2026-12-11",
    editedFile: { path: "meeting/file.pdf", name: "Agenda.pdf", uploadedAt: "2026-12-11T00:00:00.000Z" },
  });
  const next = copyMeetingForNextWeek(content, "2026-12-11");
  assert.equal(next.editedFile, undefined);
});
