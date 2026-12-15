import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { DashboardShell } from "../../components/assistant/DashboardShell";
import { RequireAccount } from "../../components/assistant/RequireAccount";
import { UnreadBadge } from "../../components/assistant/UnreadProvider";
import { Alert, PageSpinner, secondaryButton, StatusBadge } from "../../components/assistant/ui";
import { listSubmissions, type AdminProjectRow } from "../../lib/adminApi";
import { useUnread } from "../../lib/assistantChat";
import { errorMessage, type ProjectStatus } from "../../lib/assistantData";

const GROUPS: { title: string; statuses: ProjectStatus[]; empty: string }[] = [
  { title: "New", statuses: ["submitted"], empty: "No new submissions." },
  {
    title: "Working on",
    statuses: ["in_progress", "recording_ready", "changes_requested"],
    empty: "Nothing in progress. Open a new project and choose Start working.",
  },
  { title: "Approved and payment", statuses: ["approved", "payment_requested", "paid"], empty: "Nothing here yet." },
  { title: "Drafts with messages", statuses: ["draft"], empty: "Clients who message you before submitting appear here." },
];

/** Owner only: every submitted project. The server decides who gets in. */
export default function AdminPage() {
  return (
    <RequireAccount>
      <DashboardShell>
        <Submissions />
      </DashboardShell>
    </RequireAccount>
  );
}

function Submissions() {
  const [rows, setRows] = useState<AdminProjectRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      listSubmissions().then(
        (data) => {
          setRows(data);
          setError(null);
        },
        (err) => setError(errorMessage(err, "Couldn't load the projects.")),
      ),
    [],
  );

  // Reload when new messages arrive too: a draft only shows up once it has one.
  const { owner } = useUnread();
  useEffect(() => {
    void load();
  }, [load, owner]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Submitted projects</h1>
        {rows && (
          <button type="button" onClick={() => void load()} className={secondaryButton}>
            Refresh
          </button>
        )}
      </div>
      <div className="mt-6">
        {error ? (
          <Alert>{error}</Alert>
        ) : !rows ? (
          <PageSpinner />
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600">
            Nothing submitted yet. Projects appear here as soon as a client submits one.
          </p>
        ) : (
          <div className="space-y-8">
            {GROUPS.map((g) => {
              const inGroup = rows.filter((p) => g.statuses.includes(p.status));
              return (
                <section key={g.title}>
                  <h2 className="font-semibold text-slate-900">
                    {g.title} <span className="font-normal text-slate-500">({inGroup.length})</span>
                  </h2>
                  {inGroup.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-500">{g.empty}</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                      {inGroup.map((p) => (
                        <SubmissionRow key={p.id} project={p} />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

function SubmissionRow({ project: p }: { project: AdminProjectRow }) {
  const unread = useUnread().owner.get(p.id) ?? 0;
  return (
    <li>
      <Link
        to={`/assistant/admin/${p.id}`}
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
      >
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{p.name}</p>
          <p className="text-sm text-slate-600">{[p.business_name, p.client_name].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex items-center gap-4">
          <UnreadBadge count={unread} />
          {p.submitted_at && (
            <span className="text-xs text-slate-500">
              Submitted{" "}
              {new Date(p.submitted_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </span>
          )}
          <StatusBadge status={p.status} />
        </div>
      </Link>
    </li>
  );
}
