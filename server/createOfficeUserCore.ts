import { getSupabaseAdmin, isSupabaseAdminConfigured } from "../src/lib/supabaseAdmin.js";

export type CreateOfficeUserInput = {
  email?: string;
  password?: string;
};

export type CreateOfficeUserResult = {
  email: string;
};

function readEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

async function requireOfficeAdmin(authHeader: string | undefined): Promise<void> {
  const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new Error("Sign in required.");

  const url = readEnv("VITE_SUPABASE_URL") || readEnv("SUPABASE_URL");
  const anonKey = readEnv("VITE_SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new Error("Office account creation is not configured.");

  const userResponse = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: anonKey },
  });
  if (!userResponse.ok) throw new Error("Invalid or expired session. Sign in again.");
  const user = (await userResponse.json()) as { id?: string };
  if (!user.id) throw new Error("Invalid or expired session. Sign in again.");

  const profileResponse = await fetch(
    `${url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=app_role,approved_at`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: anonKey,
        Accept: "application/json",
      },
    },
  );
  if (!profileResponse.ok) throw new Error("Could not confirm this login.");
  const rows = (await profileResponse.json()) as { app_role?: string; approved_at?: string | null }[];
  const profile = rows[0];
  if (profile?.app_role !== "admin" || !profile.approved_at) {
    throw new Error("Only an admin can create an office account.");
  }
}

function cleanEmail(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export async function createOfficeUser(
  authHeader: string | undefined,
  input: CreateOfficeUserInput,
): Promise<CreateOfficeUserResult> {
  await requireOfficeAdmin(authHeader);
  if (!isSupabaseAdminConfigured()) {
    throw new Error("Office account creation is not configured on the server.");
  }

  const email = cleanEmail(input.email);
  const password = input.password ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email.");
  if (password.length < 8) throw new Error("Use a password of at least 8 characters.");
  if (password.length > 72) throw new Error("That password is too long.");

  const admin = getSupabaseAdmin();
  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created.error || !created.data.user) {
    const message = created.error?.message ?? "Could not create that account.";
    if (/already|registered|exists/i.test(message)) {
      throw new Error("That email already has an account.");
    }
    throw new Error(message);
  }

  const userId = created.data.user.id;
  const approved = await admin
    .from("profiles")
    .update({ approved_at: new Date().toISOString(), app_role: "user" } as never)
    .eq("id", userId)
    .select("id");
  if (approved.error || !approved.data?.length) {
    await admin.auth.admin.deleteUser(userId);
    throw new Error("The account was not created. Try again.");
  }

  return { email };
}
