import { Link, useLocation } from "react-router-dom";

/** Announcement above the menu on every page except the assistant's own. */
export function AssistantBar() {
  const { pathname } = useLocation();
  if (/^\/assistant(\/|$)/.test(pathname)) return null;
  return (
    <Link
      to="/assistant"
      className="group flex items-center justify-center gap-2.5 bg-slate-900 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-slate-800"
    >
      <span className="rounded-full bg-blue-500 px-2 py-0.5 text-xs font-bold">New</span>
      <span>
        Build your own AI Business Assistant
        <span aria-hidden className="ml-1.5 inline-block transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </span>
    </Link>
  );
}
