import { callApi } from "./assistantApi";
import { db, type Profile, type Project, type ProjectStatus } from "./assistantData";
import type { DesignMessage } from "./designerApi";
import type { ProjectFile } from "./projectFiles";

// Owner-only calls; the server refuses anyone not in assistant_admins.

export interface AdminProjectRow {
  id: string;
  name: string;
  status: ProjectStatus;
  submitted_at: string | null;
  updated_at: string;
  client_name: string | null;
  business_name: string | null;
}

export interface AdminProject {
  project: Project;
  profile: Omit<Profile, "referral" | "contact_consent" | "created_at" | "updated_at"> | null;
  files: ProjectFile[];
  messages: DesignMessage[];
}

let adminCheck: { userId: string; result: Promise<boolean> } | null = null;

/** Whether to show the Admin tab. Asked once per signed-in user; the server still guards every call. */
export function checkIsAdmin(userId: string): Promise<boolean> {
  if (adminCheck?.userId !== userId) {
    const result = Promise.resolve(db().rpc("assistant_is_admin")).then(({ data, error }) => {
      if (error) adminCheck = null; // ask again on the next page
      return data === true;
    });
    adminCheck = { userId, result };
  }
  return adminCheck.result;
}

export const listSubmissions = () => callApi<{ projects: AdminProjectRow[] }>("admin").then((r) => r.projects);

export const getSubmission = (id: string) => callApi<AdminProject>(`admin?id=${encodeURIComponent(id)}`);

export const setProjectStatus = (projectId: string, from: ProjectStatus, to: ProjectStatus) =>
  callApi<{ project: Pick<Project, "status" | "submitted_at" | "updated_at"> }>("admin", {
    action: "status",
    projectId,
    from,
    to,
  }).then((r) => r.project);

export const adminFileUrl = (fileId: string, download: boolean) =>
  callApi<{ url: string }>("admin", { action: "fileUrl", fileId, download }).then((r) => r.url);
