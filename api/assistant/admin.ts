import type { VercelRequest, VercelResponse } from "@vercel/node";
import { HttpError, readBody, requireAdmin, sendError, uuidOrThrow } from "../_lib/assistantAuth.js";
import { getSupabaseAdmin } from "../_lib/supabaseAdmin.js";

// Owner-only view of submitted projects:
//   GET            list
//   GET ?id=       one project with its client, files and chat
//   POST status    move a project to another stage, or back to draft
//   POST fileUrl   short-lived link to a client's file
// Drafts are the client's private work: one only shows up if it has chat
// messages, and then without its design, files or AI conversation.

const STATUSES = [
  "draft",
  "submitted",
  "in_progress",
  "recording_ready",
  "changes_requested",
  "approved",
  "payment_requested",
  "paid",
];
const PROFILE_COLUMNS =
  "user_id, email, full_name, phone, contact_method, country, timezone, business_name, industry, job_title, team_size, website, business_description, goals";

async function list() {
  const supabase = getSupabaseAdmin();
  const { data: projects, error } = await supabase
    .from("assistant_projects")
    .select("id, user_id, name, status, submitted_at, updated_at")
    .neq("status", "draft")
    .order("submitted_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const { data: chattingDrafts, error: draftError } = await supabase
    .from("assistant_projects")
    .select("id, user_id, name, status, submitted_at, updated_at, assistant_chat_messages!inner(id)")
    .eq("status", "draft")
    .order("updated_at", { ascending: false })
    .limit(1, { referencedTable: "assistant_chat_messages" })
    .limit(100);
  if (draftError) throw draftError;
  for (const { assistant_chat_messages: _messages, ...draft } of chattingDrafts) projects.push(draft);
  const userIds = [...new Set(projects.map((p) => p.user_id as string))];
  const { data: profiles, error: profileError } = await supabase
    .from("assistant_profiles")
    .select("user_id, full_name, business_name")
    .in("user_id", userIds);
  if (profileError) throw profileError;
  const byUser = new Map(profiles.map((p) => [p.user_id, p]));
  return {
    projects: projects.map((p) => ({
      ...p,
      client_name: byUser.get(p.user_id)?.full_name ?? null,
      business_name: byUser.get(p.user_id)?.business_name ?? null,
    })),
  };
}

async function detail(id: string) {
  const supabase = getSupabaseAdmin();
  const { data: project, error } = await supabase
    .from("assistant_projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!project) throw new HttpError(404, "Project not found.");
  if (project.status === "draft") return draftDetail(project);
  const [profile, files, messages] = await Promise.all([
    supabase.from("assistant_profiles").select(PROFILE_COLUMNS).eq("user_id", project.user_id).maybeSingle(),
    supabase
      .from("assistant_project_files")
      .select("id, project_id, step_id, slot, file_name, path, size_bytes, mime_type, created_at")
      .eq("project_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("assistant_design_messages")
      .select("id, role, content, created_at")
      .eq("project_id", id)
      .order("id", { ascending: true })
      .limit(500),
  ]);
  for (const r of [profile, files, messages]) if (r.error) throw r.error;
  return { project, profile: profile.data, files: files.data, messages: messages.data };
}

async function draftDetail(project: Record<string, unknown>) {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("assistant_chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("project_id", project.id);
  if (error) throw error;
  if (!count) throw new HttpError(404, "Project not found. It may have been sent back to draft.");
  const { data: profile, error: profileError } = await supabase
    .from("assistant_profiles")
    .select(PROFILE_COLUMNS)
    .eq("user_id", project.user_id)
    .maybeSingle();
  if (profileError) throw profileError;
  const visible = { ...project, description: null, workflow: null, requirements: null };
  return { project: visible, profile, files: [], messages: [] };
}

async function setStatus(body: Record<string, unknown>) {
  const id = uuidOrThrow(body.projectId, "Missing project.");
  const { from, to } = body;
  if (typeof to !== "string" || !STATUSES.includes(to)) throw new HttpError(400, "Unknown stage.");
  if (typeof from !== "string" || from === "draft" || !STATUSES.includes(from)) {
    throw new HttpError(400, "Only submitted projects can be moved.");
  }
  // Clients may only edit drafts with no submitted date, so going back clears it.
  const change = to === "draft" ? { status: to, submitted_at: null } : { status: to };
  const { data, error } = await getSupabaseAdmin()
    .from("assistant_projects")
    .update(change)
    .eq("id", id)
    .eq("status", from)
    .select("status, submitted_at, updated_at")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(409, "This project's stage has already changed. Reload the page.");
  return { project: data };
}

async function fileUrl(body: Record<string, unknown>) {
  const id = uuidOrThrow(body.fileId, "Missing file.");
  const supabase = getSupabaseAdmin();
  const { data: file, error } = await supabase
    .from("assistant_project_files")
    .select("path, file_name, project:assistant_projects!inner(status)")
    .eq("id", id)
    .neq("project.status", "draft")
    .maybeSingle();
  if (error) throw error;
  if (!file) throw new HttpError(404, "File not found.");
  const { data, error: urlError } = await supabase.storage
    .from("assistant-files")
    .createSignedUrl(file.path, 300, body.download === true ? { download: file.file_name } : undefined);
  if (urlError) throw urlError;
  return { url: data.signedUrl };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  try {
    await requireAdmin(req);
    if (req.method === "GET") {
      const { id } = req.query;
      res.status(200).json(id ? await detail(uuidOrThrow(id, "Project not found.")) : await list());
      return;
    }
    if (req.method !== "POST") throw new HttpError(405, "Method not allowed");
    const body = readBody(req);
    if (body.action === "status") res.status(200).json(await setStatus(body));
    else if (body.action === "fileUrl") res.status(200).json(await fileUrl(body));
    else throw new HttpError(400, "Unknown action.");
  } catch (err) {
    sendError(res, err, "admin");
  }
}
