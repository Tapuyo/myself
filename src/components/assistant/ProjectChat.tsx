import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CHAT_MESSAGE_MAX,
  listChat,
  markRead,
  otherSideRead,
  sendChat,
  useUnread,
  watchChat,
  type HumanMessage,
} from "../../lib/assistantChat";
import { useAssistantAuth } from "../../lib/assistantAuth";
import { errorMessage } from "../../lib/assistantData";
import { Spinner } from "./ui";
import { UnreadBadge } from "./UnreadProvider";

interface Props {
  projectId: string;
  /** True on the admin page, where the site owner is writing. */
  asOwner: boolean;
  /** Who is on the other side. */
  otherName: string;
  defaultOpen?: boolean;
}

/** Floating chat with a real person, on both the client's and the owner's project page. */
export function ProjectChat({ projectId, asOwner, otherName, defaultOpen = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const unread = useUnread();
  const count = (asOwner ? unread.owner : unread.client).get(projectId) ?? 0;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        // A narrow tab on the edge: it stays in the page margin, so it never covers the AI chat's Send button.
        className="fixed right-0 top-1/2 z-40 inline-flex -translate-y-1/2 items-center gap-2 rounded-l-xl bg-slate-900 px-2 py-4 text-sm font-semibold text-white shadow-xl [writing-mode:vertical-rl] hover:bg-slate-700"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12a8 8 0 0 1-8 8H4l2-3.5A8 8 0 1 1 21 12z" />
        </svg>
        Message {otherName}
        <span className="[writing-mode:horizontal-tb]">
          <UnreadBadge count={count} />
        </span>
      </button>
    );
  }
  return <ChatWindow projectId={projectId} asOwner={asOwner} otherName={otherName} onClose={() => setOpen(false)} />;
}

/** Adds messages, dropping ones already shown (a sent message also arrives live). */
function merge(current: HumanMessage[], incoming: HumanMessage[]): HumanMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

function ChatWindow({ projectId, asOwner, otherName, onClose }: Omit<Props, "defaultOpen"> & { onClose: () => void }) {
  const { user } = useAssistantAuth();
  const { refresh: refreshUnread } = useUnread();
  const [messages, setMessages] = useState<HumanMessage[] | null>(null);
  const [seenId, setSeenId] = useState(0);
  const [live, setLive] = useState(true);
  const [visible, setVisible] = useState(() => document.visibilityState === "visible");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const newestId = useRef(0);
  const markedId = useRef(0);

  const add = useCallback((incoming: HumanMessage[]) => {
    setMessages((ms) => merge(ms ?? [], incoming));
  }, []);

  // Fetches whatever is missing: everything at first, then only the gap after a reconnect.
  const catchUp = useCallback(() => {
    listChat(projectId, newestId.current).then(
      (rows) => {
        add(rows);
        setError(null);
      },
      (err) => setError(errorMessage(err, "Couldn't load the messages.")),
    );
    otherSideRead(projectId, asOwner).then(
      (id) => setSeenId((s) => Math.max(s, id)),
      () => {},
    );
  }, [projectId, asOwner, add]);

  useEffect(() => {
    catchUp();
    const stop = watchChat(projectId, {
      onMessage: (m) => add([m]),
      onRead: (isOwner, id) => {
        if (isOwner !== asOwner) setSeenId((s) => Math.max(s, id));
      },
      onConnected: () => {
        setLive(true);
        catchUp();
      },
      onDisconnected: () => setLive(false),
    });
    // A sleeping phone or background tab can miss updates, so check again on return.
    const onVisibility = () => {
      const now = document.visibilityState === "visible";
      setVisible(now);
      if (now) catchUp();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [projectId, asOwner, add, catchUp]);

  // Scroll to the newest message and, if it's actually on screen, mark it read.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    if (!messages?.length) return;
    newestId.current = messages[messages.length - 1].id;
    const lastIncoming = messages.findLast((m) => m.from_owner !== asOwner)?.id ?? 0;
    if (!visible || lastIncoming <= markedId.current) return;
    markedId.current = lastIncoming;
    markRead(projectId, asOwner, lastIncoming).then(refreshUnread, () => {
      markedId.current = 0; // try again with the next message
    });
  }, [messages, visible, projectId, asOwner, refreshUnread]);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending || !user) return;
    setSending(true);
    setError(null);
    try {
      add([await sendChat(projectId, user.id, asOwner, body)]);
      setText("");
    } catch (err) {
      setError(errorMessage(err, "Couldn't send your message. Please try again."));
    }
    setSending(false);
  }

  const lastMine = messages?.findLast((m) => m.from_owner === asOwner);

  return (
    <section
      aria-label={`Chat with ${otherName}`}
      className="fixed inset-x-0 bottom-0 z-40 flex h-[70vh] flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[520px] sm:w-[380px] sm:rounded-2xl"
    >
      <header className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
        <div>
          <h2 className="text-sm font-semibold">{otherName}</h2>
          <p className="text-xs text-slate-300">
            {live ? (asOwner ? "Your client for this project" : "The person building your assistant") : "Reconnecting…"}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close chat" className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white">
          ✕
        </button>
      </header>

      <div ref={listRef} role="log" className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {messages === null ? (
          !error && (
            <div className="flex justify-center py-8 text-blue-600">
              <Spinner />
            </div>
          )
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            {asOwner
              ? "No messages yet. Say hello or ask about something in the design."
              : "Ask me anything about your project. I'm a real person, so I may take a little while to reply."}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.from_owner === asOwner;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                    mine ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
                  }`}
                >
                  <WithLinks text={m.body} />
                </div>
                <span className="mt-0.5 text-[11px] text-slate-400">
                  {new Date(m.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  {m === lastMine && seenId >= m.id && " · Seen"}
                </span>
              </div>
            );
          })
        )}
      </div>

      {error && <p role="alert" className="border-t border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">{error}</p>}

      <form onSubmit={(e) => void submit(e)} className="flex items-end gap-2 border-t border-slate-200 p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={2}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder="Write a message…"
          aria-label={`Message to ${otherName}`}
          className="flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}

/** Plain text with web addresses made clickable (recording links, for example). */
function WithLinks({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)])/g).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}
