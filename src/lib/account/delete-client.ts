import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function deleteAccountEndpoint() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/functions/v1/delete-account`;
}

export async function requestAccountDeletion(confirm: "LÖSCHEN" | "DELETE") {
  const endpoint = deleteAccountEndpoint();
  const supabase = getSupabaseBrowserClient();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!endpoint || !supabase || !anon) return { ok: false as const, error: "unavailable" as const };
  const session = await supabase.auth.getSession();
  const jwt = session.data.session?.access_token ?? "";
  if (!jwt) return { ok: false as const, error: "unauthorized" as const };
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${jwt}`,
        apikey: anon,
        "content-type": "application/json",
      },
      body: JSON.stringify({ confirm, acknowledged: true }),
    });
  } catch {
    return { ok: false as const, error: "unavailable" as const };
  }
  if (response.status === 409) return { ok: false as const, error: "last_owner" as const };
  if (!response.ok) return { ok: false as const, error: "unavailable" as const };
  return { ok: true as const };
}
