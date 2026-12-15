import {
  REQUIREMENT_STATUS_LABEL,
  REQUIREMENT_STATUSES,
  type Requirement,
  type RequirementStatus,
  type ValidationIssue,
} from "../../../lib/workflow";

const STATUS_STYLE: Record<RequirementStatus, string> = {
  confirmed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  assumed: "bg-amber-50 text-amber-800 border-amber-200",
  missing: "bg-red-50 text-red-700 border-red-200",
  unresolved: "bg-violet-50 text-violet-700 border-violet-200",
};

interface Props {
  requirements: Requirement[];
  readOnly: boolean;
  onStatusChange: (id: string, status: RequirementStatus) => void;
}

export function RequirementsPanel({ requirements, readOnly, onStatusChange }: Props) {
  const counts = REQUIREMENT_STATUSES.map((s) => [s, requirements.filter((r) => r.status === s).length] as const);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Requirements</h3>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {counts.map(([s, n]) => (
            <span key={s} className={`rounded-full border px-2 py-0.5 ${STATUS_STYLE[s]}`}>
              {n} {REQUIREMENT_STATUS_LABEL[s].toLowerCase()}
            </span>
          ))}
        </div>
      </div>
      {requirements.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          As you chat, the AI lists what it has learned here. Assumptions are marked so you can confirm or correct them.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {requirements.map((r) => (
            <li key={r.id} className="flex items-start justify-between gap-3 py-2">
              <span className="text-sm text-slate-700">{r.text}</span>
              <select
                value={r.status}
                disabled={readOnly}
                onChange={(e) => onStatusChange(r.id, e.target.value as RequirementStatus)}
                aria-label="Status"
                className={`flex-none rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status]}`}
              >
                {REQUIREMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {REQUIREMENT_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ChecksPanel({ issues, onSelect }: { issues: ValidationIssue[]; onSelect: (nodeId: string) => void }) {
  const errors = issues.filter((i) => i.severity === "error").length;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Checks</h3>
        <span className={`text-xs font-medium ${issues.length === 0 ? "text-emerald-700" : errors ? "text-red-700" : "text-amber-700"}`}>
          {issues.length === 0 ? "All good" : `${errors} problem${errors === 1 ? "" : "s"}, ${issues.length - errors} warning${issues.length - errors === 1 ? "" : "s"}`}
        </span>
      </div>
      {issues.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Every path has a start and an end, and every decision has its outcomes.</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {issues.map((issue, i) => (
            <li key={i}>
              <button
                type="button"
                disabled={!issue.nodeId}
                onClick={() => issue.nodeId && onSelect(issue.nodeId)}
                className="flex w-full items-start gap-2 rounded-lg px-2 py-1 text-left text-sm text-slate-700 enabled:hover:bg-slate-50"
              >
                <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${issue.severity === "error" ? "bg-red-500" : "bg-amber-400"}`} />
                {issue.message}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
