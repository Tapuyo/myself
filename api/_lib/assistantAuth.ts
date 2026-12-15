import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSupabaseAdmin } from "./supabaseAdmin.js";

/** An error whose message is safe to show to the person using the site. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function bearerToken(req: VercelRequest): string | null {
  const header = req.headers.authorization;
  const value = Array.isArray(header) ? header[0] : header;
  const match = value?.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

/** The signed-in user's id, checked with Supabase. */
export async function requireUser(req: VercelRequest): Promise<string> {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, "Please log in again.");
  const { data, error } = await getSupabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Your session has expired. Please log in again.");
  return data.user.id;
}

/** Only accounts in the assistant_admins table (see sql/assistant_chat.sql). */
export async function requireAdmin(req: VercelRequest): Promise<string> {
  const userId = await requireUser(req);
  const { data, error } = await getSupabaseAdmin()
    .from("assistant_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(403, "This page is only for the site owner.");
  return userId;
}

export function readBody(req: VercelRequest): Record<string, unknown> {
  let body: unknown = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function uuidOrThrow(value: unknown, message: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new HttpError(400, message);
  return value;
}

export function sendError(res: VercelResponse, err: unknown, label: string): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  console.error(`${label}: failed`, err);
  res.status(500).json({ message: "Something went wrong. Please try again." });
}
