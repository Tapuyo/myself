import type { ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAssistantAuth } from "../../lib/assistantAuth";

const tab = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

/** Header and frame for signed-in client pages. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const { profile, user, signOut } = useAssistantAuth();
  const navigate = useNavigate();

  return (
    <div className="pb-16">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-4">
            <Link to="/assistant" className="text-sm font-semibold text-slate-900">
              AI Business Assistant
            </Link>
            <nav className="flex gap-1">
              <NavLink to="/assistant/dashboard" end className={tab}>
                Projects
              </NavLink>
              <NavLink to="/assistant/account" className={tab}>
                My details
              </NavLink>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-500 sm:inline">{profile?.business_name ?? user?.email}</span>
            <button
              type="button"
              onClick={() => {
                // Leave the protected page first, or it redirects to the login screen.
                navigate("/assistant", { replace: true });
                void signOut();
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:border-slate-400"
            >
              Log out
            </button>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-6 pt-8">{children}</div>
    </div>
  );
}
