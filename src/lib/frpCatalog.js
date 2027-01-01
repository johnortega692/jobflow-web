/** FRP manufacturer / product / color catalog (from desktop json/frp_data.json). */
let catalogCache = null;
async function fetchJson(path) {
    const res = await fetch(path);
    if (!res.ok)
        throw new Error(`Failed to load ${path}`);
    return res.json();
}
export async function loadFrpCatalog() {
    if (catalogCache)
        return catalogCache;
    catalogCache = await fetchJson("/json/frp_data.json");
    return catalogCache;
}
export function clearFrpCatalogCache() {
    catalogCache = null;
}
export function frpManufacturers(catalog) {
    return Object.keys(catalog)
        .filter((k) => !k.startsWith("_"))
        .sort();
}
export function frpPanelSizes(catalog) {
    const raw = catalog._panel_sizes;
    return Array.isArray(raw) ? [...raw] : [];
}
export function frpTrimSizes(catalog) {
    const raw = catalog._trim_sizes;
    return Array.isArray(raw) ? [...raw] : [];
}
export function frpProductsForManufacturer(catalog, manufacturer) {
    const data = catalog[manufacturer];
    if (!data || typeof data !== "object" || Array.isArray(data))
        return [];
    return [...(data.products ?? [])].sort();
}
export function frpColorsForProduct(catalog, manufacturer, product) {
    const data = catalog[manufacturer];
    if (!data || typeof data !== "object" || Array.isArray(data))
        return [];
    const productColors = data.product_colors?.[product];
    if (productColors?.length)
        return [...productColors].sort();
    return [...(data.colors ?? [])].sort();
}
export function frpTrimProducts(catalog, manufacturer) {
    const data = catalog[manufacturer];
    if (!data || typeof data !== "object" || Array.isArray(data))
        return [];
    return [...(data.trim_products ?? [])];
}
export function frpManufacturersWithTrims(catalog) {
    return frpManufacturers(catalog).filter((m) => frpTrimProducts(catalog, m).length > 0);
}
export function frpIsTrimProduct(catalog, manufacturer, product) {
    return frpTrimProducts(catalog, manufacturer).includes(product);
}
