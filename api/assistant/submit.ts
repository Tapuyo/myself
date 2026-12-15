import type { VercelRequest, VercelResponse } from "@vercel/node";
import { HttpError, readBody, requireUser, sendError, uuidOrThrow } from "../_lib/assistantAuth.js";
import { getSupabaseAdmin } from "../_lib/supabaseAdmin.js";
import { safeWorkflow, validateWorkflow } from "../../src/lib/workflow.js";

/** Client submits a finished draft for building. From here on the design is locked. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ message: "Method not allowed" });
    return;
  }
  try {
    const userId = await requireUser(req);
    const projectId = uuidOrThrow(readBody(req).projectId, "Missing project.");
    const supabase = getSupabaseAdmin();

    const { data: project, error } = await supabase
      .from("assistant_projects")
      .select("status, workflow, updated_at")
      .eq("id", projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    if (!project) throw new HttpError(404, "Project not found.");
    if (project.status !== "draft") throw new HttpError(409, "This project has already been submitted.");

    const problems = validateWorkflow(safeWorkflow(project.workflow)).filter((i) => i.severity === "error");
    if (problems.length > 0) throw new HttpError(422, `Fix this before submitting: ${problems[0].message}`);

    // Matching updated_at means what we checked is exactly what gets locked.
    const { data: updated, error: updateError } = await supabase
      .from("assistant_projects")
      .update({ status: "submitted", submitted_at: new Date().toISOString() })
      .eq("id", projectId)
      .eq("status", "draft")
      .eq("updated_at", project.updated_at)
      .select("*")
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) throw new HttpError(409, "The project changed while it was being submitted. Please try again.");

    res.status(200).json({ project: updated });
  } catch (err) {
    sendError(res, err, "submit");
  }
}
