import { supabase } from "./supabase";
function mapRow(row) {
    const name = row.name.trim();
    if (!name)
        return null;
    return {
        id: row.id,
        name,
        email: row.email.trim(),
        role: row.role.trim(),
    };
}
export async function loadFieldToolsStaffForJobflow() {
    const { data, error } = await supabase.rpc("list_field_tools_staff_for_jobflow");
    if (error) {
        return {
            lists: { supers: [], foremen: [] },
            error: error.message,
        };
    }
    const supers = [];
    const foremen = [];
    const rows = (data ?? []);
    for (const row of rows) {
        const contact = mapRow(row);
        if (!contact)
            continue;
        if (row.role === "super")
            supers.push(contact);
        foremen.push(contact);
    }
    return { lists: { supers, foremen }, error: null };
}
