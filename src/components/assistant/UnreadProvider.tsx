import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchUnread, UnreadContext, watchAllChats, type UnreadState } from "../../lib/assistantChat";

const NONE: Pick<UnreadState, "client" | "owner"> = { client: new Map(), owner: new Map() };

/** Keeps unread chat counts live for everything inside the dashboard. */
export function UnreadProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [counts, setCounts] = useState(NONE);

  // Badges are a bonus: if they can't load, the pages still work without them.
  const refresh = useCallback(() => {
    fetchUnread().then(setCounts, () => {});
  }, []);

  useEffect(() => {
    refresh();
    return watchAllChats(refresh);
  }, [userId, refresh]);

  const value = useMemo(() => ({ ...counts, refresh }), [counts, refresh]);
  return <UnreadContext.Provider value={value}>{children}</UnreadContext.Provider>;
}

export function UnreadBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      title={`${count} unread message${count === 1 ? "" : "s"}`}
      className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white"
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}
