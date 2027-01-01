/** Product code from the invoice, or the sales number when that column is blank. */
export function invoiceProductCode(line) {
    return line.productId.trim() || line.salesNumber.trim();
}
