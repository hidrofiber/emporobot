import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { supabasePublicConfig } from "@/lib/supabase/config";

export async function notifyModerationDecision(body: { listing_id?: string; user_id?: string; report_id?: string }) {
  const config = supabasePublicConfig();
  const supabase = getSupabaseBrowserClient();
  if (!config || !supabase) return;
  const session = await supabase.auth.getSession();
  const jwt = session.data.session?.access_token ?? "";
  if (!jwt) return;
  await fetch(`${config.url.replace(/\/$/, "")}/functions/v1/notify-moderation-decision`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${jwt}`,
      apikey: config.anonKey,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => undefined);
}
