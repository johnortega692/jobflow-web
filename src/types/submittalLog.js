/** Canonical submittal log row — aligned with desktop submittal_log.py */
export function emptySubmittalLogRow(lineNumber = "01") {
    return {
        id: "",
        line_number: lineNumber,
        spec: "",
        scope: "Paint",
        section: "",
        submittal_type: "",
        submit_date: "",
        return_date: "",
        result: "",
        status: "Draft",
        transmittal_number: "",
        notes: "",
        revises_line: "",
        revision_number: 0,
        trade_submittal_number: "",
        linked_files: [],
    };
}
export function newLogRowId() {
    return crypto.randomUUID();
}
