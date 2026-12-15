import type { ReactNode } from "react";
import { NODE_TYPE_HINT, NODE_TYPE_LABEL, NODE_TYPES, type NodeType, type WorkflowNode } from "../../../lib/workflow";
import { StepFiles, type FileActions } from "./FilesPanel";

const input =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500";

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      {hint && <span className="ml-1 text-xs text-slate-400">{hint}</span>}
      <div className="mt-1">{children}</div>
    </label>
  );
}

interface StepProps {
  step: WorkflowNode;
  files: FileActions;
  readOnly: boolean;
  /** Called once when an edit starts, so the change can be undone as one step. */
  onBeginEdit: () => void;
  onChange: (step: WorkflowNode) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function StepProperties({ step, files, readOnly, onBeginEdit, onChange, onDelete, onClose }: StepProps) {
  const set = <K extends keyof WorkflowNode>(key: K, value: WorkflowNode[K]) => onChange({ ...step, [key]: value });
  const list = (key: "inputs" | "outputs" | "rules") => (
    <textarea
      rows={3}
      disabled={readOnly}
      value={step[key].join("\n")}
      onFocus={onBeginEdit}
      onChange={(e) => set(key, e.target.value.split("\n"))}
      onBlur={() => set(key, step[key].map((s) => s.trim()).filter(Boolean))}
      className={input}
    />
  );

  return (
    <PanelFrame title="Step details" onClose={onClose}>
      <Row label="Name">
        <input
          value={step.label}
          disabled={readOnly}
          maxLength={80}
          onFocus={onBeginEdit}
          onChange={(e) => set("label", e.target.value)}
          className={input}
        />
      </Row>
      <Row label="Type">
        <select
          value={step.type}
          disabled={readOnly}
          onFocus={onBeginEdit}
          onChange={(e) => set("type", e.target.value as NodeType)}
          className={input}
        >
          {NODE_TYPES.map((t) => (
            <option key={t} value={t}>
              {NODE_TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-slate-500">{NODE_TYPE_HINT[step.type]}</p>
      </Row>
      <Row label="What happens">
        <textarea
          rows={3}
          disabled={readOnly}
          maxLength={600}
          value={step.description}
          onFocus={onBeginEdit}
          onChange={(e) => set("description", e.target.value)}
          className={input}
        />
      </Row>
      <div>
        <Row label="Inputs" hint="one per line">
          {list("inputs")}
        </Row>
        <StepFiles stepId={step.id} slot="input" actions={files} />
      </div>
      <div>
        <Row label="Outputs" hint="one per line">
          {list("outputs")}
        </Row>
        <StepFiles stepId={step.id} slot="output" actions={files} />
      </div>
      {files.error && <p className="text-xs text-red-700">{files.error}</p>}
      <Row label="Rules and conditions" hint="one per line">
        {list("rules")}
      </Row>
      <Row label="Notes">
        <textarea
          rows={2}
          disabled={readOnly}
          maxLength={600}
          value={step.notes}
          onFocus={onBeginEdit}
          onChange={(e) => set("notes", e.target.value)}
          className={input}
        />
      </Row>
      {!readOnly && (
        <button type="button" onClick={onDelete} className="text-sm font-medium text-red-700 hover:text-red-800">
          Delete this step
        </button>
      )}
    </PanelFrame>
  );
}

interface EdgeProps {
  label: string;
  from: string;
  to: string;
  readOnly: boolean;
  onBeginEdit: () => void;
  onChange: (label: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function EdgeProperties({ label, from, to, readOnly, onBeginEdit, onChange, onDelete, onClose }: EdgeProps) {
  return (
    <PanelFrame title="Connection" onClose={onClose}>
      <p className="text-sm text-slate-600">
        <span className="font-medium text-slate-900">{from}</span> → <span className="font-medium text-slate-900">{to}</span>
      </p>
      <Row label="Condition or branch" hint="e.g. Yes, Approved">
        <input
          value={label}
          disabled={readOnly}
          maxLength={80}
          onFocus={onBeginEdit}
          onChange={(e) => onChange(e.target.value)}
          className={input}
        />
      </Row>
      {!readOnly && (
        <button type="button" onClick={onDelete} className="text-sm font-medium text-red-700 hover:text-red-800">
          Delete this connection
        </button>
      )}
    </PanelFrame>
  );
}

function PanelFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          ✕
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">{children}</div>
    </div>
  );
}
