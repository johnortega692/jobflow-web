export function emptyMaterialVendor() {
    return { name: "", email: "", phone: "", products: "" };
}
export function emptyArchitectEntry() {
    return { company: "", address: "" };
}
export function emptyGcEntry() {
    return { name: "", address: "", office_phone: "" };
}
export function defaultContactDirectory() {
    return { material_vendors: [], architects: [], general_contractors: [] };
}
