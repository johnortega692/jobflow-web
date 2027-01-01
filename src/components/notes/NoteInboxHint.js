import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { noteInboxAddress } from "../../lib/noteInbox";
export function NoteInboxHint({ jobNumber }) {
    const address = noteInboxAddress(jobNumber);
    const [copied, setCopied] = useState(false);
    if (!address)
        return null;
    return (_jsxs("p", { className: "note-inbox-hint", children: ["Forward an email to", " ", _jsx("button", { type: "button", className: "link-btn", onClick: () => {
                    void navigator.clipboard.writeText(address).then(() => {
                        setCopied(true);
                        window.setTimeout(() => setCopied(false), 1500);
                    }).catch(() => undefined);
                }, children: address }), copied ? " · Copied" : "", ". Send it from the email on a JobFlow account. The subject and message are saved as a note. COR or \u201Cchange order\u201D turns the COR flag on."] }));
}
