import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sem as chaves do Supabase, o app roda em modo demonstração (dados só no aparelho). */
export const DEMO = !url || !key;

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (DEMO) throw new Error("Supabase não configurado");
  if (!client) client = createClient(url!, key!, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
  return client;
}
