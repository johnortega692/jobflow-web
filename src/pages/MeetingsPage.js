import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { copyMeetingForNextWeek, formatMeetingDate, meetingContentOf, meetingDateLine } from "../lib/paintMeeting";
import { createPaintMeeting, listPaintMeetings } from "../lib/paintMeetingStorage";
import "./MeetingsPage.css";
export function MeetingsPage() {
    const navigate = useNavigate();
    const [meetings, setMeetings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        void listPaintMeetings()
            .then((rows) => {
            if (!cancelled)
                setMeetings(rows);
        })
            .catch((err) => {
            if (!cancelled)
                setError(err instanceof Error ? err.message : "Could not load meetings.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, []);
    async function startMeeting(source) {
        if (busy)
            return;
        setBusy(true);
        setError(null);
        try {
            const created = await createPaintMeeting(source ? copyMeetingForNextWeek(meetingContentOf(source)) : undefined);
            void navigate(`/meetings/${created.id}`);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not start a meeting.");
            setBusy(false);
        }
    }
    return (_jsxs("section", { className: "stack paint-meetings", children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsxs("div", { children: [_jsx("h1", { children: "Meeting" }), _jsx("p", { className: "muted", children: "Weekly paint agenda and minutes. Save the record, then download a PDF or Word file." })] }), _jsx("div", { className: "paint-meetings-actions", children: _jsx("button", { type: "button", className: "btn btn-primary", disabled: busy, onClick: () => void startMeeting(), children: "New meeting" }) })] }), error ? (_jsx("div", { className: "banner banner-error", role: "alert", children: error })) : null, loading ? (_jsx("p", { className: "muted", children: "Loading meetings\u2026" })) : meetings.length === 0 ? (_jsx("div", { className: "card", children: _jsx("p", { className: "muted", style: { margin: 0 }, children: "No meetings yet. Start one to fill in attendees, project updates, and the standing topics." }) })) : (_jsx("ul", { className: "paint-meetings-list", children: meetings.map((meeting) => (_jsxs("li", { className: "card paint-meetings-row", children: [_jsxs(Link, { className: "paint-meetings-card", to: `/meetings/${meeting.id}`, children: [_jsx("strong", { children: meeting.title || "Meeting Agenda" }), _jsxs("span", { className: "muted", children: [meetingDateLine(meeting) || formatMeetingDate(meeting.meetingDate) || "Date not set", meeting.locked ? " · Locked" : ""] }), _jsx("span", { children: meeting.purpose })] }), _jsx("button", { type: "button", className: "btn", disabled: busy, onClick: () => void startMeeting(meeting), children: "Copy for next week" })] }, meeting.id))) }))] }));
}
