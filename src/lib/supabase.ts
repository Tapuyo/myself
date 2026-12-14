import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Browser client for AI Business Assistant accounts. It holds only the public
 *  anon key; the tables it touches are guarded by row-level security
 *  (sql/assistant.sql). Null until both VITE_ variables are set. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
