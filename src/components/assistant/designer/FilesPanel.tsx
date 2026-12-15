import { useRef } from "react";
import {
  FILE_ACCEPT,
  formatSize,
  MAX_FILES,
  type FileTarget,
  type ProjectFile,
} from "../../../lib/projectFiles";
import type { WorkflowNode } from "../../../lib/workflow";
import { Spinner } from "../ui";

/** Everything the file controls need; built once in WorkflowDesigner. */
export interface FileActions {
  files: ProjectFile[];
  /** False when files can't be added or removed (submitted, or storage isn't set up). */
  canEdit: boolean;
  uploading: boolean;
  error: string | null;
  onAdd: (target: FileTarget, files: File[]) => void;
  onOpen: (file: ProjectFile) => void;
  onRemove: (file: ProjectFile) => void;
}

export function PaperclipIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
    </svg>
  );
}

function AddFileButton({ target, actions, label }: { target: FileTarget; actions: FileActions; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={FILE_ACCEPT}
        aria-label={label}
        onChange={(e) => {
          const picked = Array.from(e.target.files ?? []);
          e.target.value = ""; // lets the same file be picked again
          if (picked.length) actions.onAdd(target, picked);
        }}
      />
      <button
        type="button"
        disabled={actions.uploading}
        onClick={() => inputRef.current?.click()}
        aria-label={label}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-700 disabled:opacity-50"
      >
        {actions.uploading ? <Spinner className="h-3.5 w-3.5" /> : <PaperclipIcon />}
        {actions.uploading ? "Uploading…" : "Add file"}
      </button>
    </>
  );
}

function FileRow({ file, where, actions }: { file: ProjectFile; where?: string; actions: FileActions }) {
  return (
    <li className="flex items-center gap-2 py-1">
      <PaperclipIcon className="h-3.5 w-3.5 flex-none text-slate-400" />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => actions.onOpen(file)}
          title={`Open ${file.file_name}`}
          className="block max-w-full truncate text-left text-sm text-blue-700 hover:underline"
        >
          {file.file_name}
        </button>
        <p className="truncate text-xs text-slate-500">
          {where && `${where} · `}
          {formatSize(file.size_bytes)}
        </p>
      </div>
      {actions.canEdit && (
        <button
          type="button"
          onClick={() => actions.onRemove(file)}
          aria-label={`Remove ${file.file_name}`}
          className="flex-none rounded p-1 text-xs text-slate-400 hover:bg-slate-100 hover:text-red-700"
        >
          ✕
        </button>
      )}
    </li>
  );
}

/** Files on one side of a step, shown under its Inputs or Outputs. */
export function StepFiles({ stepId, slot, actions }: { stepId: string; slot: "input" | "output"; actions: FileActions }) {
  const files = actions.files.filter((f) => f.step_id === stepId && f.slot === slot);
  if (files.length === 0 && !actions.canEdit) return null;
  return (
    <div className="mt-1.5">
      {files.length > 0 && (
        <ul className="mb-1">
          {files.map((f) => (
            <FileRow key={f.id} file={f} actions={actions} />
          ))}
        </ul>
      )}
      {actions.canEdit && <AddFileButton target={{ slot, stepId }} actions={actions} label={`Add ${slot} file`} />}
    </div>
  );
}

/** Every file in the project, plus general ones that don't belong to a step. */
export function FilesPanel({ steps, actions }: { steps: WorkflowNode[]; actions: FileActions }) {
  const labels = new Map(steps.map((s) => [s.id, s.label]));
  const where = (f: ProjectFile) =>
    f.step_id === null
      ? "General"
      : `${f.slot === "input" ? "Input" : "Output"} of ${labels.get(f.step_id) ?? "a step that was removed"}`;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">
          Files{" "}
          <span className="text-xs font-normal text-slate-500">
            {actions.files.length} of {MAX_FILES}
          </span>
        </h3>
        {actions.canEdit && (
          <AddFileButton target={{ slot: "general", stepId: null }} actions={actions} label="Add general file" />
        )}
      </div>
      {actions.canEdit ? (
        <p className="mt-1 text-sm text-slate-500">
          Samples such as a booking form, price list or invoice. To attach one to a step, click the step and use Add
          file under Inputs or Outputs. Up to 10 MB each. Please use samples without real customer details.
        </p>
      ) : (
        actions.files.length === 0 && !actions.error && <p className="mt-1 text-sm text-slate-500">No files attached.</p>
      )}
      {actions.error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{actions.error}</p>}
      {actions.files.length > 0 && (
        <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
          {actions.files.map((f) => (
            <FileRow key={f.id} file={f} where={where(f)} actions={actions} />
          ))}
        </ul>
      )}
    </section>
  );
}
