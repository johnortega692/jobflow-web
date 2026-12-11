import assert from "node:assert/strict";
import test from "node:test";
import { copyMeetingForNextWeek, normalizeMeetingContent } from "./paintMeeting.ts";

test("an uploaded meeting file stays on the meeting", () => {
  const content = normalizeMeetingContent({
    editedFile: { path: "meeting/file.docx", name: "Agenda.docx", uploadedAt: "2026-12-11T00:00:00.000Z" },
  });
  assert.equal(content.editedFile?.name, "Agenda.docx");
  assert.equal(content.editedFile?.path, "meeting/file.docx");
});

test("a copied meeting does not keep the edited file", () => {
  const content = normalizeMeetingContent({
    meetingDate: "2026-12-11",
    editedFile: { path: "meeting/file.pdf", name: "Agenda.pdf", uploadedAt: "2026-12-11T00:00:00.000Z" },
  });
  const next = copyMeetingForNextWeek(content, "2026-12-11");
  assert.equal(next.editedFile, undefined);
});
