import { resolveExcelFieldValue, } from "./excelPasteHelper";
import { patchXlsxCellValues } from "./xlsxSurgicalFill";
function topLeftCell(addr) {
    return addr.split(":")[0]?.replace(/\$/g, "").toUpperCase() ?? addr.toUpperCase();
}
/**
 * Fill an Excel template in memory — values only. .xlsx/.xlsm are patched in the zip;
 * old .xls files are patched in place so borders, fonts, and merges stay.
 */
export async function fillExcelTemplateBuffer(templateBytes, mappings, project, extras = {}) {
    const cellValues = {};
    let filledCount = 0;
    for (const m of mappings) {
        const value = resolveExcelFieldValue(m.field, project, extras);
        if (!value.trim())
            continue;
        cellValues[topLeftCell(m.named_range)] = value;
        filledCount += 1;
    }
    const { bytes, sheetName } = await patchXlsxCellValues(templateBytes, cellValues);
    return { bytes, filledCount, sheetName };
}
export function downloadFilledTemplate(bytes, filename) {
    const lower = filename.toLowerCase();
    const mime = lower.endsWith(".xlsm")
        ? "application/vnd.ms-excel.sheet.macroEnabled.12"
        : lower.endsWith(".xlsx")
            ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            : "application/vnd.ms-excel";
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
export function filledTemplateFilename(uploadedName, project, rename, extras = {}) {
    let name = uploadedName.replace(/\.(xlsx|xlsm|xls)$/i, "");
    if (rename?.enabled && rename.find) {
        const replacement = resolveExcelFieldValue(rename.replace_field ?? "job_number", project, extras);
        if (replacement)
            name = name.replace(rename.find, replacement);
    }
    const ext = uploadedName.match(/\.(xlsx|xlsm|xls)$/i)?.[0] ?? ".xlsx";
    return `${name} (filled)${ext}`;
}
