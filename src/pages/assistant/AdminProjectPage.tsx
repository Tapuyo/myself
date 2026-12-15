import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DashboardShell } from "../../components/assistant/DashboardShell";
import { ProjectChat } from "../../components/assistant/ProjectChat";
import { RequireAccount } from "../../components/assistant/RequireAccount";
import { Alert, PageSpinner, primaryButton, secondaryButton, Spinner, StatusBadge } from "../../components/assistant/ui";
import { adminFileUrl, getSubmission, setProjectStatus, type AdminProject } from "../../lib/adminApi";
import {
  CONTACT_METHODS,
  errorMessage,
  PROJECT_STATUSES,
  STATUS_LABEL,
  type ProjectStatus,
} from "../../lib/assistantData";
import { openFile } from "../../lib/projectFiles";
import { parseRequirements, safeWorkflow } from "../../lib/workflow";

const WorkflowViewer = lazy(() => import("../../components/assistant/designer/WorkflowViewer"));
const nothing = () => {};

/** Owner only: one submitted project, with everything needed to build it. */
export default function AdminProjectPage() {
  const { id = "" } = useParams();
  return (
    <RequireAccount>
      <DashboardShell>
        <Link to="/assistant/admin" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← Submitted projects
        </Link>
        <Submission key={id} id={id} />
      </DashboardShell>
    </RequireAccount>
  );
}

function Submission({ id }: { id: string }) {
  const navigate = useNavigate();
  const [data, setData] = useState<AdminProject | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSubmission(id).then(setData, (err) => setLoadError(errorMessage(err, "Couldn't load this project.")));
  }, [id]);

  if (loadError) {
    return (
      <div className="mt-4">
        <Alert>{loadError}</Alert>
      </div>
    );
  }
  if (!data) return <PageSpinner />;
  const { project, files, messages } = data;
  const chat = (
    <ProjectChat
      projectId={project.id}
      asOwner
      otherName={data.profile?.full_name ?? "Client"}
      defaultOpen={project.status === "draft"}
    />
  );

  if (project.status === "draft") {
    return (
      <>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
          <StatusBadge status={project.status} />
        </div>
        <div className="mt-4">
          <Alert tone="info">This project isn't submitted, so its design stays private to the client. You can chat with them.</Alert>
        </div>
        <ClientDetails profile={data.profile} />
        {chat}
      </>
    );
  }

  async function move(to: ProjectStatus) {
    if (
      to === "draft" &&
      !window.confirm(
        "Send this project back to the client as a draft? They can edit it again, and you won't see the design until they resubmit. You can still message them.",
      )
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await setProjectStatus(project.id, project.status, to);
      if (to === "draft") {
        navigate("/assistant/admin", { replace: true });
        return;
      }
      setData((d) => d && { ...d, project: { ...d.project, ...updated } });
    } catch (err) {
      setError(errorMessage(err, "Couldn't change the stage."));
    }
    setSaving(false);
  }

  return (
    <>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          {project.description && <p className="mt-2 max-w-3xl text-sm text-slate-600">{project.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm font-medium text-slate-700">
            Stage
            <select
              value={project.status}
              disabled={saving}
              onChange={(e) => void move(e.target.value as ProjectStatus)}
              className="ml-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {PROJECT_STATUSES.filter((s) => s !== "draft").map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" disabled={saving} onClick={() => void move("draft")} className={secondaryButton}>
            Send back to draft
          </button>
          {project.status === "submitted" && (
            <button type="button" disabled={saving} onClick={() => void move("in_progress")} className={primaryButton}>
              {saving && <Spinner className="h-4 w-4" />}
              Start working
            </button>
          )}
        </div>
      </div>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      <ClientDetails profile={data.profile} />

      <section className="mt-6">
        <h2 className="mb-3 font-semibold text-slate-900">Workflow</h2>
        <Suspense fallback={<PageSpinner />}>
          <WorkflowViewer
            workflow={safeWorkflow(project.workflow)}
            requirements={parseRequirements(project.requirements)}
            files={{
              files,
              canEdit: false,
              uploading: false,
              error: fileError,
              onAdd: nothing,
              onRemove: nothing,
              onOpen: (file) => {
                setFileError(null);
                openFile(file, (download) => adminFileUrl(file.id, download)).catch((err) =>
                  setFileError(errorMessage(err, "Couldn't open the file.")),
                );
              },
            }}
          />
        </Suspense>
      </section>

      <details className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer font-semibold text-slate-900">
          Design chat ({messages.length} messages)
        </summary>
        <ul className="mt-4 space-y-3 text-sm">
          {messages.map((m) => (
            <li key={m.id}>
              <span className="font-semibold text-slate-900">{m.role === "user" ? "Client" : "AI"}:</span>{" "}
              <span className="whitespace-pre-wrap text-slate-700">{m.content}</span>
            </li>
          ))}
        </ul>
      </details>
      {chat}
    </>
  );
}

function ClientDetails({ profile }: { profile: AdminProject["profile"] }) {
  const short: [string, string | null | undefined][] = profile
    ? [
        ["Business", profile.business_name],
        ["Contact", [profile.full_name, profile.job_title].filter(Boolean).join(", ")],
        ["Prefers", CONTACT_METHODS.find((m) => m.value === profile.contact_method)?.label],
        ["Email", profile.email],
        ["Phone", profile.phone],
        ["Industry", profile.industry],
        ["Team size", profile.team_size],
        ["Country", profile.country],
        ["Time zone", profile.timezone],
        ["Website", profile.website],
      ]
    : [];
  const long: [string, string | null | undefined][] = profile
    ? [
        ["About the business", profile.business_description],
        ["Goals", profile.goals],
      ]
    : [];

  return (
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">Client</h2>
      {profile ? (
        <dl className="mt-3 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {short.map(([label, value]) => value && <Detail key={label} label={label} value={value} />)}
          {long.map(([label, value]) => value && <Detail key={label} label={label} value={value} wide />)}
        </dl>
      ) : (
        <p className="mt-2 text-sm text-slate-600">No client details found.</p>
      )}
    </section>
  );
}

function Detail({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2 lg:col-span-3" : undefined}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-slate-900">{value}</dd>
    </div>
  );
}
