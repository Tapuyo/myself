import { useEffect, useRef, useState, type FormEvent } from "react";
import { LIMITS } from "../../../lib/workflow";
import { Spinner } from "../ui";

export interface ChatMessage {
  key: string;
  role: "user" | "assistant";
  content: string;
  note?: string;
}

const STARTERS = [
  "Customers book appointments on WhatsApp",
  "We get leads from our website form",
  "Staff answer the same questions by email",
];

interface Props {
  messages: ChatMessage[];
  suggestions: string[];
  busy: boolean;
  error: string | null;
  /** Shown instead of the input when chatting isn't possible. */
  lockedReason: string | null;
  onSend: (text: string) => void;
  onRetry: (() => void) | null;
}

export function ChatPanel({ messages, suggestions, busy, error, lockedReason, onSend, onRetry }: Props) {
  const [text, setText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, error]);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    onSend(value);
    setText("");
  }

  const chips = messages.length === 0 ? STARTERS : suggestions;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-900">Chat with the AI</h3>
        <p className="text-xs text-slate-500">It asks one question at a time and draws your workflow.</p>
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <Bubble role="assistant">
            Hi! I'll help you map out the process you want your AI assistant to handle. In a sentence or two, what
            happens today, and which part would you like to automate?
          </Bubble>
        )}
        {messages.map((m) => (
          <div key={m.key}>
            <Bubble role={m.role}>{m.content}</Bubble>
            {m.note && <p className="mt-1 text-xs text-amber-700">{m.note}</p>}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Spinner className="h-4 w-4 flex-none" />
            Thinking and updating your diagram… this can take up to a minute.
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
            {onRetry && (
              <button type="button" onClick={onRetry} className="ml-2 font-semibold underline">
                Try again
              </button>
            )}
          </div>
        )}
      </div>

      {lockedReason ? (
        <p className="border-t border-slate-200 px-4 py-3 text-sm text-slate-500">{lockedReason}</p>
      ) : (
        <div className="border-t border-slate-200 p-3">
          {!busy && chips.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {chips.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSend(s)}
                  className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="flex items-end gap-2 pr-5 lg:pr-0">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) submit(e);
              }}
              rows={2}
              maxLength={LIMITS.messageLength}
              placeholder="Type your answer…"
              aria-label="Message"
              className="min-h-[2.75rem] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return (
    <div className={`flex ${role === "user" ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
          role === "user" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
