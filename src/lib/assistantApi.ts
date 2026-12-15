import { supabase } from "./supabase";

/** Calls one of our /api/assistant endpoints as the signed-in user. POSTs when there's a body. */
export async function callApi<T>(
  path: string,
  body?: unknown,
  offlineMessage = "Couldn't reach the site. Check your connection and try again.",
): Promise<T> {
  if (!supabase) throw new Error("Accounts aren't set up on this site yet.");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session has expired. Please log in again.");

  let res: Response;
  try {
    res = await fetch(`/api/assistant/${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(offlineMessage);
  }
  const result = (await res.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!res.ok || !result) throw new Error(result?.message || "Something went wrong. Please try again.");
  return result;
}
