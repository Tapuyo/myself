import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { checkIsAdmin } from "../../lib/adminApi";
import { useAssistantAuth } from "../../lib/assistantAuth";
import { totalUnread, useUnread } from "../../lib/assistantChat";
import { UnreadBadge, UnreadProvider } from "./UnreadProvider";

const tab = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
  }`;

/** Header and frame for signed-in client pages. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const { user } = useAssistantAuth();
  if (!user) return <Frame>{children}</Frame>;
  return (
    <UnreadProvider key={user.id} userId={user.id}>
      <Frame>{children}</Frame>
    </UnreadProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { profile, user, signOut } = useAssistantAuth();
  const navigate = useNavigate();
  const unread = useUnread();
  const userId = user?.id;
  const [adminId, setAdminId] = useState<string | null>(null);

  useEffect(() => {
    if (userId) void checkIsAdmin(userId).then((yes) => setAdminId(yes ? userId : null));
  }, [userId]);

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
                <UnreadBadge count={totalUnread(unread.client)} />
              </NavLink>
              <NavLink to="/assistant/account" className={tab}>
                My details
              </NavLink>
              {userId && adminId === userId && (
                <NavLink to="/assistant/admin" className={tab}>
                  Admin
                  <UnreadBadge count={totalUnread(unread.owner)} />
                </NavLink>
              )}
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
