import { db } from "./assistantData";

// Reference files clients attach to a step's inputs/outputs or to the whole project.
// Access rules live in sql/assistant_files.sql.

const BUCKET = "assistant-files";
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 20;

/** Type by extension: browsers report CSV and Office files inconsistently. */
const MIME_BY_EXTENSION: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain",
  csv: "text/csv",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const FILE_ACCEPT = Object.keys(MIME_BY_EXTENSION)
  .map((e) => `.${e}`)
  .join(",");

export type FileSlot = "input" | "output" | "general";

/** Where a file is attached: one side of a step, or the project as a whole. */
export type FileTarget = { slot: "input" | "output"; stepId: string } | { slot: "general"; stepId: null };

export interface ProjectFile {
  id: string;
  project_id: string;
  step_id: string | null;
  slot: FileSlot;
  file_name: string;
  path: string;
  size_bytes: number;
  mime_type: string;
  created_at: string;
}

const COLUMNS = "id, project_id, step_id, slot, file_name, path, size_bytes, mime_type, created_at";

const extensionOf = (name: string) => name.match(/\.([^.]+)$/)?.[1].toLowerCase() ?? "";

export function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Why a file can't be attached, or null if it's fine. */
export function fileProblem(file: File): string | null {
  if (!MIME_BY_EXTENSION[extensionOf(file.name)]) {
    return `"${file.name}" isn't a supported type. Use an image, PDF, Word, Excel, CSV or text file.`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_FILE_BYTES) return `"${file.name}" is larger than 10 MB.`;
  return null;
}

export async function listProjectFiles(projectId: string): Promise<ProjectFile[]> {
  const { data, error } = await db()
    .from("assistant_project_files")
    .select(COLUMNS)
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data as ProjectFile[];
}

export async function uploadProjectFile(
  project: { id: string; user_id: string },
  target: FileTarget,
  file: File,
): Promise<ProjectFile> {
  const problem = fileProblem(file);
  if (problem) throw new Error(problem);
  const extension = extensionOf(file.name);
  const mime = MIME_BY_EXTENSION[extension];
  const id = crypto.randomUUID();
  const path = `${project.user_id}/${project.id}/${id}.${extension}`;

  // The row comes first: storage only accepts uploads that match a row.
  const { data, error } = await db()
    .from("assistant_project_files")
    .insert({
      id,
      project_id: project.id,
      user_id: project.user_id,
      step_id: target.stepId,
      slot: target.slot,
      file_name: file.name.slice(-200),
      path,
      size_bytes: file.size,
      mime_type: mime,
    })
    .select(COLUMNS)
    .single();
  if (error) throw error;

  // Re-wrapped because the browser's own type for the file may differ from ours.
  const body = new Blob([file], { type: mime });
  const { error: uploadError } = await db().storage.from(BUCKET).upload(path, body, { contentType: mime });
  if (uploadError) {
    await db().from("assistant_project_files").delete().eq("id", id);
    throw uploadError;
  }
  return data as ProjectFile;
}

export async function removeProjectFile(file: ProjectFile): Promise<void> {
  const { error: storageError } = await db().storage.from(BUCKET).remove([file.path]);
  if (storageError) throw storageError;
  const { error } = await db().from("assistant_project_files").delete().eq("id", file.id);
  if (error) throw error;
}

/** Deletes a project's stored files; call before deleting the project itself. */
export async function removeStoredFiles(projectId: string): Promise<void> {
  const files = await listProjectFiles(projectId);
  if (files.length === 0) return;
  const { error } = await db().storage.from(BUCKET).remove(files.map((f) => f.path));
  if (error) throw error;
}

/** Opens images, PDFs and text in a new tab; downloads everything else under its own name. */
export async function openFile(file: ProjectFile, getUrl: (download: boolean) => Promise<string>): Promise<void> {
  const preview = /^(image\/|application\/pdf$|text\/plain$)/.test(file.mime_type);
  // Opened before the request, while the click still counts, or it's blocked as a pop-up.
  const tab = preview ? window.open("about:blank", "_blank") : null;
  let url: string;
  try {
    url = await getUrl(!tab);
  } catch (err) {
    tab?.close();
    throw err;
  }
  if (tab) {
    tab.opener = null;
    tab.location.href = url;
  } else {
    window.location.assign(url);
  }
}

/** Opens one of the signed-in client's own files. */
export function openProjectFile(file: ProjectFile): Promise<void> {
  return openFile(file, async (download) => {
    const { data, error } = await db()
      .storage.from(BUCKET)
      .createSignedUrl(file.path, 300, download ? { download: file.file_name } : undefined);
    if (error) throw error;
    return data.signedUrl;
  });
}
