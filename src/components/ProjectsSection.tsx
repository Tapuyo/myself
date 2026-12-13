import { useEffect, useMemo, useState } from "react";
import profileJson from "../content/profile.json";
import type { Profile, Project, ProjectCategory, ProjectLink } from "../content/profile.types";

const projects = (profileJson as unknown as Profile).projects;

const FILTERS: { id: "all" | ProjectCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "mobile", label: "Mobile apps" },
  { id: "web", label: "Websites" },
  { id: "ai", label: "AI & automation" },
];

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  mobile: "Mobile app",
  web: "Website",
  ai: "AI & automation",
};

export function ProjectsSection() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [open, setOpen] = useState<Project | null>(null);

  const visible = useMemo(
    () => (filter === "all" ? projects : projects.filter((p) => p.category === filter)),
    [filter],
  );

  return (
    <section id="projects" className="scroll-mt-24 bg-white py-20">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-blue-600">
              Projects
            </p>
            <h2 className="text-3xl font-bold text-slate-900">
              Shipped to the <span className="text-blue-600">App Store, Google Play</span> and the web.
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">
              Production apps and sites I've built for clients across healthcare, logistics,
              travel, commerce and education.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter projects">
            {FILTERS.map((f) => {
              const count =
                f.id === "all" ? projects.length : projects.filter((p) => p.category === f.id).length;
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-slate-900 text-white shadow-sm"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900 hover:ring-slate-300"
                  }`}
                >
                  {f.label}
                  <span className={`ml-1.5 text-xs ${active ? "text-slate-300" : "text-slate-400"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((p) => (
            <ProjectCard key={p.title} project={p} onOpen={() => setOpen(p)} />
          ))}
        </div>
      </div>

      {open && <ProjectModal project={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function ProjectCard({ project: p, onOpen }: { project: Project; onOpen: () => void }) {
  const hasGallery = (p.images?.length ?? 0) > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <button
        type="button"
        onClick={onOpen}
        className="relative block h-56 w-full overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        style={{ background: `linear-gradient(135deg, ${p.accent[0]}, ${p.accent[1]})` }}
        aria-label={`Open details for ${p.title}`}
      >
        <Cover project={p} />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700 backdrop-blur">
          {CATEGORY_LABEL[p.category]}
        </span>
        {hasGallery && (
          <span className="absolute bottom-3 right-3 rounded-full bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
            {p.images!.length} screenshots
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        {(p.company || p.period) && (
          <p className="mb-1 text-xs font-medium text-slate-500">
            {[p.company, p.period].filter(Boolean).join(" · ")}
          </p>
        )}
        <h3 className="mb-2 text-lg font-semibold text-slate-900">{p.title}</h3>
        <p className="mb-4 line-clamp-3 text-sm text-slate-600">{p.description}</p>

        {p.tech && p.tech.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {p.tech.slice(0, 4).map((t) => (
              <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {t}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex min-h-8 items-center justify-between gap-3 pt-1">
          <div className="flex min-w-0 flex-wrap gap-2">
            {p.links?.map((l) => <StoreLink key={l.url} link={l} />)}
          </div>
          <button
            type="button"
            onClick={onOpen}
            className="shrink-0 whitespace-nowrap text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Details →
          </button>
        </div>
      </div>
    </article>
  );
}

function Cover({ project: p }: { project: Project }) {
  const imgs = p.images ?? [];

  if (imgs.length === 0) {
    const initials = p.title
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("");
    return (
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "18px 18px",
          }}
        />
        <div className="relative flex flex-col items-center gap-3 text-white">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold ring-1 ring-white/30 backdrop-blur transition duration-300 group-hover:scale-110">
            {initials}
          </span>
          <span className="text-lg font-semibold tracking-tight drop-shadow">{p.title}</span>
        </div>
      </div>
    );
  }

  if (p.cover === "web") {
    return (
      <div className="absolute inset-x-6 top-10 overflow-hidden rounded-t-lg bg-white shadow-2xl ring-1 ring-black/10 transition duration-300 group-hover:-translate-y-1">
        <div className="flex h-5 items-center gap-1 bg-slate-100 px-2">
          <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
        </div>
        <img src={imgs[0]} alt={`${p.title} screenshot`} loading="lazy" className="w-full" />
      </div>
    );
  }

  const fan = imgs.slice(0, 3);
  const pose = [
    "left-1/2 -translate-x-[150%] top-12 -rotate-6 group-hover:-rotate-9 group-hover:-translate-x-[160%]",
    "left-1/2 -translate-x-1/2 top-6 z-10 group-hover:-translate-y-2",
    "left-1/2 translate-x-[50%] top-12 rotate-6 group-hover:rotate-9 group-hover:translate-x-[60%]",
  ];
  return (
    <>
      {fan.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={`${p.title} screenshot ${i + 1}`}
          loading="lazy"
          className={`absolute w-[30%] rounded-xl shadow-2xl ring-1 ring-black/10 transition duration-300 ${pose[fan.length === 1 ? 1 : i]}`}
        />
      ))}
    </>
  );
}

function StoreLink({ link }: { link: ProjectLink }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700"
    >
      <LinkIcon type={link.type} />
      {link.label}
    </a>
  );
}

function LinkIcon({ type }: { type: ProjectLink["type"] }) {
  if (type === "appstore") {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M16.37 12.62c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.62-1.7-3.19-1.72-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.63 1.11 8.8.73 1.06 1.6 2.25 2.75 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.67-2.14.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.31-.89-2.33-3.52zM14.17 6.15c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.58-2.57 1.32-.56.65-1.06 1.69-.93 2.69.98.08 1.98-.5 2.59-1.23z" />
      </svg>
    );
  }
  if (type === "playstore") {
    return (
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M4.2 2.3c-.2.2-.3.6-.3 1v17.4c0 .4.1.8.3 1l9.4-9.7L4.2 2.3zm10.6 10.9 2.6 2.7-11.2 6.4c-.4.2-.8.3-1.1.1l9.7-9.2zm0-2.4L5.1 1.6c.3-.2.7-.1 1.1.1l11.2 6.4-2.6 2.7zm3.8-2 3 1.7c.9.5.9 1.4 0 1.9l-3 1.7-2.8-2.7 2.8-2.6z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
    </svg>
  );
}

function ProjectModal({ project: p, onClose }: { project: Project; onClose: () => void }) {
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

  const imgs = p.images ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow ring-1 ring-slate-200 hover:bg-white"
          aria-label="Close"
        >
          ✕
        </button>

        <div
          className="px-6 pb-6 pt-14"
          style={{ background: `linear-gradient(135deg, ${p.accent[0]}, ${p.accent[1]})` }}
        >
          {imgs.length > 0 ? (
            <div className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-2">
              {imgs.map((src, i) => (
                <img
                  key={src}
                  src={src}
                  alt={`${p.title} screenshot ${i + 1}`}
                  className={`flex-none snap-center rounded-xl shadow-xl ring-1 ring-black/10 ${
                    p.cover === "web" && i === 0 ? "h-80 w-auto" : "h-80 w-auto sm:h-96"
                  }`}
                />
              ))}
            </div>
          ) : (
            <p className="py-10 text-center text-3xl font-bold text-white drop-shadow">{p.title}</p>
          )}
        </div>

        <div className="p-6 sm:p-8">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-600">
            {CATEGORY_LABEL[p.category]}
            {(p.company || p.period) && (
              <span className="font-medium normal-case tracking-normal text-slate-500">
                {" · "}
                {[p.company, p.period].filter(Boolean).join(" · ")}
              </span>
            )}
          </p>
          <h3 className="mb-3 text-2xl font-bold text-slate-900">{p.title}</h3>
          <p className="mb-5 text-slate-600">{p.description}</p>

          {p.tech && p.tech.length > 0 && (
            <div className="mb-6 flex flex-wrap gap-2">
              {p.tech.map((t) => (
                <span key={t} className="rounded-md bg-slate-100 px-2.5 py-1 text-sm text-slate-700">
                  {t}
                </span>
              ))}
            </div>
          )}

          {p.links && p.links.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.links.map((l) => (
                <StoreLink key={l.url} link={l} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
