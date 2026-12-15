import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DashboardShell } from "../../components/assistant/DashboardShell";
import { RequireAccount } from "../../components/assistant/RequireAccount";
import { UnreadBadge } from "../../components/assistant/UnreadProvider";
import {
  Alert,
  Field,
  inputClass,
  PageSpinner,
  primaryButton,
  secondaryButton,
  Spinner,
  StatusBadge,
} from "../../components/assistant/ui";
import { useAssistantAuth } from "../../lib/assistantAuth";
import { useUnread } from "../../lib/assistantChat";
import { createProject, errorMessage, listProjects, type Project } from "../../lib/assistantData";

export default function DashboardPage() {
  return (
    <RequireAccount>
      <DashboardShell>
        <Dashboard />
      </DashboardShell>
    </RequireAccount>
  );
}

function Dashboard() {
  const { profile } = useAssistantAuth();
  const unread = useUnread();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Errors are cleared on success or by the retry button, never synchronously here.
  const load = useCallback(
    () =>
      listProjects().then(
        (data) => {
          setProjects(data);
          setLoadError(null);
        },
        (err) => setLoadError(errorMessage(err, "Couldn't load your projects.")),
      ),
    [],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const firstName = profile?.full_name.split(/\s+/)[0] ?? "";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Hi {firstName}, welcome to your dashboard</h1>
          <p className="mt-1 text-slate-600">
            Each project is one AI assistant for {profile?.business_name}. Start one for each process you want help with.
          </p>
        </div>
        {!creating && projects && projects.length > 0 && (
          <button type="button" onClick={() => setCreating(true)} className={primaryButton}>
            New project
          </button>
        )}
      </div>

      {creating && <NewProjectForm onCancel={() => setCreating(false)} />}

      <div className="mt-8">
        {loadError ? (
          <div className="space-y-3">
            <Alert>{loadError}</Alert>
            <button type="button" onClick={() => {
              setLoadError(null);
              void load();
            }} className={secondaryButton}>
              Try again
            </button>
          </div>
        ) : !projects ? (
          <PageSpinner />
        ) : projects.length === 0 ? (
          !creating && <EmptyState onStart={() => setCreating(true)} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/assistant/projects/${p.id}`}
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-semibold text-slate-900">{p.name}</h2>
                    <span className="flex flex-none items-center gap-2">
                      <UnreadBadge count={unread.client.get(p.id) ?? 0} />
                      <StatusBadge status={p.status} />
                    </span>
                  </div>
                  {p.description && <p className="mt-2 line-clamp-3 text-sm text-slate-600">{p.description}</p>}
                  <p className="mt-auto pt-4 text-xs text-slate-400">
                    Updated {new Date(p.updated_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function EmptyState({ onStart }: { onStart: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <h2 className="text-lg font-semibold text-slate-900">Start your first project</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
        Pick one process in your business, such as handling bookings, answering customer questions or following up
        leads. You'll describe it to the AI next.
      </p>
      <button type="button" onClick={onStart} className={`${primaryButton} mt-6`}>
        Start a project
      </button>
    </div>
  );
}

function NewProjectForm({ onCancel }: { onCancel: () => void }) {
  const { user } = useAssistantAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) return setError("Give your project a name.");
    setBusy(true);
    setError(null);
    try {
      const project = await createProject(user.id, name.trim(), description.trim());
      navigate(`/assistant/projects/${project.id}`);
    } catch (err) {
      setError(errorMessage(err, "Couldn't create the project. Please try again."));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">New project</h2>
      <Field label="Project name" htmlFor="project_name" hint="e.g. Customer booking assistant">
        <input id="project_name" maxLength={120} required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <Field label="What should this assistant help with?" htmlFor="project_description" optional hint="A sentence or two is enough. You'll go into detail with the AI next.">
        <textarea id="project_description" rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy && <Spinner className="h-4 w-4" />}
          Create project
        </button>
        <button type="button" onClick={onCancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
