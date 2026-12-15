import { callApi } from "./assistantApi";
import { db, type Project } from "./assistantData";
import type { Requirement, Workflow } from "./workflow";

export interface DesignMessage {
  id: number | string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface DesignTurnResult {
  reply: string;
  suggestions: string[];
  workflow: Workflow | null;
  requirements: Requirement[] | null;
  /** Set when the AI's diagram change was rejected by validation. */
  rejectedChange?: string;
  demo?: boolean;
  messages?: DesignMessage[];
}

export async function listDesignMessages(projectId: string): Promise<DesignMessage[]> {
  const { data, error } = await db()
    .from("assistant_design_messages")
    .select("id, role, content, created_at")
    .eq("project_id", projectId)
    .order("id", { ascending: true })
    .limit(200);
  if (error) throw error;
  return data as DesignMessage[];
}

/** Saves the client's own edits to the diagram and requirements (drafts only, enforced by RLS). */
export async function saveDesign(projectId: string, workflow: Workflow, requirements: Requirement[]): Promise<void> {
  const { error } = await db().from("assistant_projects").update({ workflow, requirements }).eq("id", projectId);
  if (error) throw error;
}

/** Sends one chat message to the AI designer. The API key stays on the server. */
export function sendDesignMessage(
  projectId: string,
  message: string,
  workflow: Workflow,
  requirements: Requirement[],
): Promise<DesignTurnResult> {
  return callApi(
    "design",
    { projectId, message, workflow, requirements },
    "Couldn't reach the AI. Check your connection and try again.",
  );
}

/** Locks the saved draft and sends it to be built. Returns the updated project. */
export function submitProject(projectId: string): Promise<Project> {
  return callApi<{ project: Project }>("submit", { projectId }).then((r) => r.project);
}
