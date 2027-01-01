import { DEFAULT_DELIVERY_SCHEDULING } from "./deliverySettings";
import { wallcoveringOrderFormFilename } from "./pdfFilenames";
import { downloadOrderFormPdf, MATERIAL_PURCHASE_ORDER_TITLE } from "./orderFormPdf";
export function wallcoveringItemsToOrderForm(items, vendor) {
    return items
        .filter((i) => i.manufacturer.trim() || i.product.trim() || i.label.trim())
        .map((i) => ({
        label: i.label,
        manufacturer: i.manufacturer,
        product: i.product,
        color: i.color,
        quantity: i.qty,
        unit: i.unit?.trim() || "EA",
        notes: i.notes.trim(),
        vendor,
    }));
}
export async function downloadWallcoveringOrderForm(job, branding, deliverySettings = DEFAULT_DELIVERY_SCHEDULING) {
    const po = job.po_number?.trim() ?? "";
    const filename = wallcoveringOrderFormFilename(job.project_name, job.job_number, po);
    const includeNotes = job.items.some((item) => item.notes.trim());
    await downloadOrderFormPdf({
        filename,
        branding,
        title: MATERIAL_PURCHASE_ORDER_TITLE,
        poNumber: po,
        infoRows: [
            { label: "Project", value: job.project_name },
            { label: "Delivery Address", value: job.delivery_address },
            { label: "Job Number", value: job.job_number },
            { label: "Specifier", value: job.specifier },
        ],
        detailsSectionTitle: "MATERIAL DETAILS",
        table: {
            columns: includeNotes
                ? ["#", "Product", "Manufacturer", "Color/Pattern", "Qty", "Unit", "Notes"]
                : ["#", "Product", "Manufacturer", "Color/Pattern", "Qty", "Unit"],
            colWeights: includeNotes ? [5, 22, 16, 14, 10, 8, 25] : [5, 28, 20, 19, 14, 14],
            aligns: includeNotes
                ? ["left", "left", "left", "left", "right", "left", "left"]
                : ["left", "left", "left", "left", "right", "left"],
            borders: "rows",
            padY: 9,
            headerPadY: 5,
            rows: job.items.map((item, i) => {
                const base = [
                    String(i + 1),
                    item.product,
                    item.manufacturer,
                    item.color,
                    item.quantity,
                    item.unit,
                ];
                return includeNotes ? [...base, item.notes.trim()] : base;
            }),
        },
        deliverySettings,
    });
}
/** @deprecated Use downloadWallcoveringOrderForm */
export const printWallcoveringOrderForm = downloadWallcoveringOrderForm;
