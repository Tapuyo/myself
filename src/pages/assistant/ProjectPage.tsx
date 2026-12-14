import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DashboardShell } from "../../components/assistant/DashboardShell";
import { RequireAccount } from "../../components/assistant/RequireAccount";
import { Alert, PageSpinner, secondaryButton, Spinner, StatusBadge } from "../../components/assistant/ui";
import {
  deleteProject,
  errorMessage,
  getProject,
  PROJECT_STATUSES,
  STATUS_LABEL,
  type Project,
} from "../../lib/assistantData";

export default function ProjectPage() {
  return (
    <RequireAccount>
      <DashboardShell>
        <ProjectDetail />
      </DashboardShell>
    </RequireAccount>
  );
}

function ProjectDetail() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Errors are cleared on success or by the retry button, never synchronously here.
  const load = useCallback(
    () =>
      getProject(id).then(
        (data) => {
          setProject(data);
          setError(null);
        },
        (err) => setError(errorMessage(err, "Couldn't load this project.")),
      ),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function remove() {
    if (!project || !window.confirm(`Delete "${project.name}"? This can't be undone.`)) return;
    setDeleting(true);
    try {
      await deleteProject(project.id);
      navigate("/assistant/dashboard", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Couldn't delete the project."));
      setDeleting(false);
    }
  }

  if (error && project === undefined) {
    return (
      <div className="space-y-3">
        <Alert>{error}</Alert>
        <button type="button" onClick={() => {
          setError(null);
          void load();
        }} className={secondaryButton}>
          Try again
        </button>
      </div>
    );
  }
  if (project === undefined) return <PageSpinner />;
  if (project === null) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Project not found</h1>
        <p className="mt-2 text-sm text-slate-600">It may have been deleted, or it belongs to another account.</p>
        <Link to="/assistant/dashboard" className={`${secondaryButton} mt-6`}>
          Back to projects
        </Link>
      </div>
    );
  }

  const stage = PROJECT_STATUSES.indexOf(project.status);

  return (
    <>
      <Link to="/assistant/dashboard" className="text-sm font-medium text-blue-600 hover:text-blue-700">
        ← All projects
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          {project.description && <p className="mt-2 max-w-3xl text-slate-600">{project.description}</p>}
        </div>
        {project.status === "draft" && (
          <button type="button" onClick={() => void remove()} disabled={deleting} className={`${secondaryButton} text-red-700`}>
            {deleting && <Spinner className="h-4 w-4" />}
            Delete draft
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h2 className="font-semibold text-slate-900">Design your workflow with the AI</h2>
          <p className="mt-2 text-sm text-slate-600">
            This is where you'll describe this process to the AI. It asks you questions one at a time and draws your
            workflow as a flowchart you can review and edit. When you're happy with it, you submit it and I start
            building.
          </p>
          <div className="mt-4">
            <Alert tone="info">The AI workflow designer is coming soon. Your project is saved and ready for it.</Alert>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Progress</h2>
          <ol className="mt-4 space-y-3">
            {PROJECT_STATUSES.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm">
                <span
                  className={`h-2.5 w-2.5 flex-none rounded-full ${
                    i < stage ? "bg-blue-300" : i === stage ? "bg-blue-600 ring-4 ring-blue-100" : "bg-slate-200"
                  }`}
                />
                <span className={i === stage ? "font-semibold text-slate-900" : i < stage ? "text-slate-500" : "text-slate-400"}>
                  {STATUS_LABEL[s]}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
