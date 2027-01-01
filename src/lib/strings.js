export function orEmpty(value) {
    return value ?? "";
}
export function formatDateTime(value) {
    return value ? new Date(value).toLocaleString() : "—";
}
