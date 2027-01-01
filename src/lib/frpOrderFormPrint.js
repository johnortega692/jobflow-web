import { DEFAULT_DELIVERY_SCHEDULING } from "./deliverySettings";
import { frpIsTrimProduct } from "./frpCatalog";
import { frpOrderFormFilename } from "./pdfFilenames";
import { downloadOrderFormPdf, MATERIAL_PURCHASE_ORDER_TITLE } from "./orderFormPdf";
export function frpItemsToOrderForm(items, catalog) {
    return items
        .filter((i) => i.manufacturer.trim() || i.product.trim() || i.label.trim())
        .map((i) => {
        const isTrim = frpIsTrimProduct(catalog, i.manufacturer, i.product);
        return {
            manufacturer: i.manufacturer,
            product: i.product,
            color: i.color,
            panel_size: isTrim ? "" : i.panel_size,
            trim_size: isTrim ? i.trim_size : "",
            quantity: i.quantity,
            unit: i.unit?.trim() || "EA",
            notes: i.notes.trim(),
        };
    });
}
export async function downloadFrpOrderForm(job, branding, deliverySettings = DEFAULT_DELIVERY_SCHEDULING) {
    const po = job.po_number?.trim() ?? "";
    const filename = frpOrderFormFilename(job.project_name, job.job_number, po);
    const includeNotes = job.items.some((item) => item.notes.trim());
    await downloadOrderFormPdf({
        filename,
        branding,
        title: MATERIAL_PURCHASE_ORDER_TITLE,
        poNumber: po,
        landscape: true,
        narrowMargins: true,
        infoRows: [
            { label: "Project", value: job.project_name },
            { label: "Delivery Address", value: job.delivery_address },
            { label: "Job Number", value: job.job_number },
            { label: "Specifier", value: job.specifier },
        ],
        detailsSectionTitle: "ORDER DETAILS",
        table: {
            columns: includeNotes
                ? ["#", "Product", "Manufacturer", "Color", "Panel Size", "Length", "Qty", "Unit", "Notes"]
                : ["#", "Product", "Manufacturer", "Color", "Panel Size", "Length", "Qty", "Unit"],
            colWeights: includeNotes
                ? [3, 28, 22, 10, 8, 6, 4, 5, 14]
                : [3, 34, 28, 11, 8, 6, 4, 6],
            aligns: includeNotes
                ? ["left", "left", "left", "left", "left", "left", "right", "left", "left"]
                : ["left", "left", "left", "left", "left", "left", "right", "left"],
            borders: "rows",
            padY: 9,
            headerPadY: 5,
            fontSize: 10,
            rows: job.items.map((item, i) => {
                const base = [
                    String(i + 1),
                    item.product,
                    item.manufacturer,
                    item.color,
                    item.panel_size,
                    item.trim_size,
                    item.quantity,
                    item.unit,
                ];
                return includeNotes ? [...base, item.notes.trim()] : base;
            }),
        },
        deliverySettings,
    });
}
/** @deprecated Use downloadFrpOrderForm */
export const printFrpOrderForm = downloadFrpOrderForm;
