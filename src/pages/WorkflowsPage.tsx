import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { WorkflowPreview } from "../components/WorkflowPreview";
import {
  LIBRARY_BASE,
  copyWorkflow,
  downloadWorkflow,
  humanize,
  loadWorkflow,
  triggerLabel,
  type N8nWorkflow,
  type WorkflowSummary,
} from "../lib/workflows";

const PER_PAGE = 24;
const SOURCE_URL = "https://github.com/zie619/n8n-workflows";

export default function WorkflowsPage() {
  const [all, setAll] = useState<WorkflowSummary[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [aiOnly, setAiOnly] = useState(false);
  const [trigger, setTrigger] = useState("");
  const [folder, setFolder] = useState("");
  const [page, setPage] = useState(0);
  const [params, setParams] = useSearchParams();
  const open = params.get("w");

  useEffect(() => {
    fetch(`${LIBRARY_BASE}/index.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setAll)
      .catch(() => setError("The workflow library couldn't be loaded. Please refresh the page."));
  }, []);

  const options = useMemo(() => {
    const t = new Map<string, number>();
    const f = new Map<string, number>();
    for (const w of all ?? []) {
      if (w.t) t.set(w.t, (t.get(w.t) ?? 0) + 1);
      f.set(w.c, (f.get(w.c) ?? 0) + 1);
    }
    return {
      triggers: [...t].sort((a, b) => b[1] - a[1]).slice(0, 16),
      folders: [...f].sort((a, b) => a[0].localeCompare(b[0])),
    };
  }, [all]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (all ?? []).filter((w) => {
      if (aiOnly && !w.ai) return false;
      if (trigger && w.t !== trigger) return false;
      if (folder && w.c !== folder) return false;
      const hay = `${w.n} ${w.c} ${w.a.join(" ")} ${w.a.map(humanize).join(" ")}`.toLowerCase();
      return words.every((x) => hay.includes(x));
    });
  }, [all, q, aiOnly, trigger, folder]);

  // Any filter change goes back to page 1.
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(0);
    };

  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const shown = list.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const aiCount = all?.filter((w) => w.ai).length ?? 0;
  const openSummary = all?.find((w) => w.s === open);

  const setOpen = (slug: string | null) => {
    const next = new URLSearchParams(params);
    if (slug) next.set("w", slug);
    else next.delete("w");
    setParams(next, { replace: !slug });
  };

  return (
    <>
      <section className="mx-auto max-w-6xl px-6 pb-8 pt-16">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-blue-600">n8n Automation Library</p>
        <h1 className="mb-3 text-3xl font-bold text-slate-900 md:text-4xl">Free n8n workflows, ready to import.</h1>
        <p className="max-w-2xl text-slate-600">
          Preview any workflow, then copy its JSON and paste it straight into your n8n canvas, or download the file
          and use <span className="font-medium text-slate-800">Import from File</span>. Every workflow here was
          checked against the current n8n node list and still imports.
        </p>

        <dl className="mt-8 grid max-w-xl grid-cols-3 gap-4">
          {[
            [all ? all.length.toLocaleString() : "…", "workflows"],
            [all ? aiCount.toLocaleString() : "…", "use AI"],
            [all ? options.folders.length.toLocaleString() : "…", "integrations"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <dt className="sr-only">{l}</dt>
              <dd className="text-2xl font-bold text-slate-900">{v}</dd>
              <dd className="text-sm text-slate-600">{l}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Search</span>
            <input
              id="wf-search"
              type="search"
              value={q}
              onChange={(e) => reset(setQ)(e.target.value)}
              placeholder="e.g. telegram, gmail agent, whatsapp"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <Select id="wf-trigger" label="Trigger" value={trigger} onChange={reset(setTrigger)} all="Any trigger"
            options={options.triggers.map(([v, n]) => [v, `${triggerLabel(v)} (${n})`])} />
          <Select id="wf-folder" label="Integration" value={folder} onChange={reset(setFolder)} all="All integrations"
            options={options.folders.map(([v, n]) => [v, `${v} (${n})`])} />
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input
              id="wf-ai"
              type="checkbox"
              checked={aiOnly}
              onChange={(e) => reset(setAiOnly)(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 accent-blue-600"
            />
            AI only
          </label>
        </div>

        <p className="mt-4 text-sm text-slate-500" aria-live="polite">
          {error || (all ? `${list.length.toLocaleString()} workflows` : "Loading workflows…")}
        </p>

        <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((w) => (
            <WorkflowCard key={w.s} w={w} onPreview={() => setOpen(w.s)} />
          ))}
        </div>

        {all && !list.length && (
          <p className="mt-10 text-center text-slate-500">No workflows match. Try fewer filters.</p>
        )}

        {pages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <PagerButton disabled={page === 0} onClick={() => { setPage(page - 1); window.scrollTo({ top: 0 }); }}>
              Previous
            </PagerButton>
            <span className="text-sm text-slate-500">Page {page + 1} of {pages}</span>
            <PagerButton disabled={page >= pages - 1} onClick={() => { setPage(page + 1); window.scrollTo({ top: 0 }); }}>
              Next
            </PagerButton>
          </div>
        )}

        <p className="mt-12 text-center text-xs text-slate-500">
          Community workflows from{" "}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline hover:text-slate-700">
            zie619/n8n-workflows
          </a>
          , © 2025 Zie619,{" "}
          <a href={`${LIBRARY_BASE}/LICENSE.txt`} target="_blank" rel="noreferrer" className="underline hover:text-slate-700">
            MIT license
          </a>
          . Add your own credentials before running.
        </p>
      </section>

      {open && <PreviewModal key={open} slug={open} summary={openSummary} onClose={() => setOpen(null)} />}
    </>
  );
}

function WorkflowCard({ w, onPreview }: { w: WorkflowSummary; onPreview: () => void }) {
  const [status, setStatus] = useState("");
  const act = async (kind: "copy" | "download") => {
    try {
      const wf = await loadWorkflow(w.s);
      if (kind === "copy") {
        await copyWorkflow(wf);
        setStatus("Copied");
      } else {
        downloadWorkflow(wf);
        setStatus("Downloaded");
      }
    } catch {
      setStatus(kind === "copy" ? "Copy failed" : "Download failed");
    }
    setTimeout(() => setStatus(""), 2000);
  };

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="mb-3 flex flex-wrap gap-2">
        {w.ai && <Badge tone="blue">AI</Badge>}
        <Badge>{triggerLabel(w.t)}</Badge>
        <Badge>{w.k} nodes</Badge>
      </div>
      <h3 className="mb-2 line-clamp-2 font-semibold text-slate-900">
        <button type="button" onClick={onPreview} className="text-left hover:text-blue-700">
          {w.n}
        </button>
      </h3>
      <p className="mb-5 line-clamp-2 text-sm text-slate-600">{w.a.map(humanize).join(" · ") || w.c}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onPreview}
          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          Preview
        </button>
        <button type="button" onClick={() => act("copy")} className={secondaryBtn}>
          Copy JSON
        </button>
        <button type="button" onClick={() => act("download")} className={secondaryBtn} aria-label={`Download ${w.n} as n8n JSON file`}>
          <DownloadIcon />
        </button>
        <span className="text-xs font-medium text-emerald-700" aria-live="polite">{status}</span>
      </div>
    </article>
  );
}

function PreviewModal({ slug, summary, onClose }: { slug: string; summary?: WorkflowSummary; onClose: () => void }) {
  const [wf, setWf] = useState<N8nWorkflow | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    let live = true;
    loadWorkflow(slug)
      .then((w) => live && setWf(w))
      .catch(() => live && setError("This workflow couldn't be loaded."));
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const copy = async () => {
    if (!wf) return;
    try {
      await copyWorkflow(wf);
      setStatus("Copied. Open an n8n canvas and press Ctrl+V.");
    } catch {
      setStatus("Your browser blocked copying. Use Download instead.");
    }
  };

  const name = wf?.name ?? summary?.n ?? "Workflow";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wf-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full max-w-5xl flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-5">
          <div className="min-w-0">
            <h2 id="wf-title" className="text-lg font-bold text-slate-900">{name}</h2>
            {summary && (
              <div className="mt-2 flex flex-wrap gap-2">
                {summary.ai && <Badge tone="blue">AI</Badge>}
                <Badge>{triggerLabel(summary.t)} trigger</Badge>
                <Badge>{summary.k} nodes</Badge>
                {summary.a.slice(0, 5).map((a) => (
                  <Badge key={a}>{humanize(a)}</Badge>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-2xl leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            ×
          </button>
        </div>

        <div className="h-[55vh] min-h-72 p-4">
          {wf ? (
            <WorkflowPreview key={slug} workflow={wf} />
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
              {error || "Loading preview…"}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600" aria-live="polite">
            {status || "Drag to move around, scroll or use the buttons to zoom."}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!wf}
              onClick={copy}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
            >
              Copy JSON
            </button>
            <button
              type="button"
              disabled={!wf}
              onClick={() => wf && downloadWorkflow(wf)}
              className={`${secondaryBtn} inline-flex items-center gap-1.5 px-4 py-2.5 disabled:opacity-50`}
            >
              <DownloadIcon /> Download .json
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const secondaryBtn =
  "rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400";

function Select(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  all: string;
  options: [string, string][];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">{props.label}</span>
      <select
        id={props.id}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
      >
        <option value="">{props.all}</option>
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone?: "blue" }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        tone === "blue" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      {children}
    </span>
  );
}

function PagerButton(props: { disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" {...props} className={`${secondaryBtn} disabled:opacity-40`} />
  );
}

function DownloadIcon() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
      />
    </svg>
  );
}
