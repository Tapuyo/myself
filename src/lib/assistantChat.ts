import { createContext, useContext } from "react";
import { db } from "./assistantData";

// Live chat between a client and the site owner, one conversation per project.
// Who can read and write what is decided in sql/assistant_chat.sql, which also
// controls who receives the live updates.

export const CHAT_MESSAGE_MAX = 4000;
const PAGE = 200;

export interface HumanMessage {
  id: number;
  project_id: string;
  from_owner: boolean;
  body: string;
  created_at: string;
}

interface ReadRow {
  project_id: string;
  is_owner: boolean;
  last_read_id: number;
}

/** Unread counts by project id: messages waiting for me as a client, and as the owner. */
export interface UnreadState {
  client: ReadonlyMap<string, number>;
  owner: ReadonlyMap<string, number>;
  refresh: () => void;
}

export const UnreadContext = createContext<UnreadState>({ client: new Map(), owner: new Map(), refresh: () => {} });
export const useUnread = () => useContext(UnreadContext);

export const totalUnread = (counts: ReadonlyMap<string, number>) => [...counts.values()].reduce((a, b) => a + b, 0);

export async function fetchUnread(): Promise<Pick<UnreadState, "client" | "owner">> {
  const { data, error } = await db().rpc("assistant_chat_unread");
  if (error) throw error;
  const client = new Map<string, number>();
  const owner = new Map<string, number>();
  for (const r of data as { project_id: string; as_owner: boolean; unread: number }[]) {
    (r.as_owner ? owner : client).set(r.project_id, r.unread);
  }
  return { client, owner };
}

/** Newest messages after `afterId`, oldest first. */
export async function listChat(projectId: string, afterId = 0): Promise<HumanMessage[]> {
  const { data, error } = await db()
    .from("assistant_chat_messages")
    .select("id, project_id, from_owner, body, created_at")
    .eq("project_id", projectId)
    .gt("id", afterId)
    .order("id", { ascending: false })
    .limit(PAGE);
  if (error) throw error;
  return (data as HumanMessage[]).reverse();
}

export async function sendChat(projectId: string, userId: string, asOwner: boolean, body: string): Promise<HumanMessage> {
  const { data, error } = await db()
    .from("assistant_chat_messages")
    .insert({ project_id: projectId, sender_id: userId, from_owner: asOwner, body })
    .select("id, project_id, from_owner, body, created_at")
    .single();
  if (error) throw error;
  return data as HumanMessage;
}

/** The last message the other side has read, for "Seen". */
export async function otherSideRead(projectId: string, asOwner: boolean): Promise<number> {
  const { data, error } = await db()
    .from("assistant_chat_reads")
    .select("last_read_id")
    .eq("project_id", projectId)
    .eq("is_owner", !asOwner)
    .maybeSingle();
  if (error) throw error;
  return (data?.last_read_id as number | undefined) ?? 0;
}

export async function markRead(projectId: string, asOwner: boolean, lastId: number): Promise<void> {
  const { error } = await db()
    .from("assistant_chat_reads")
    .upsert({ project_id: projectId, is_owner: asOwner, last_read_id: lastId }, { onConflict: "project_id,is_owner" });
  if (error) throw error;
}

/**
 * Supabase says "SUBSCRIBED" a moment before database changes actually start
 * flowing; this system message marks the real start, so we fetch again then.
 */
const isFeedReady = (p: { extension?: string; status?: string }) => p.extension === "postgres_changes" && p.status === "ok";

interface ChatEvents {
  onMessage: (message: HumanMessage) => void;
  onRead: (isOwner: boolean, lastId: number) => void;
  /** Connected or reconnected: anything sent meanwhile needs fetching. */
  onConnected: () => void;
  onDisconnected: () => void;
}

/** Live messages and read receipts for one project. Returns the function that stops them. */
export function watchChat(projectId: string, events: ChatEvents): () => void {
  const client = db();
  let stopped = false;
  const filter = `project_id=eq.${projectId}`;
  const channel = client
    .channel(`chat:${projectId}:${crypto.randomUUID()}`)
    .on("system", {}, (p) => {
      if (!stopped && isFeedReady(p)) events.onConnected();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "assistant_chat_messages", filter }, (p) =>
      events.onMessage(p.new as HumanMessage),
    )
    .on("postgres_changes", { event: "*", schema: "public", table: "assistant_chat_reads", filter }, (p) => {
      const row = p.new as Partial<ReadRow>;
      if (row.last_read_id !== undefined) events.onRead(Boolean(row.is_owner), row.last_read_id);
    })
    .subscribe((status) => {
      if (stopped) return; // closing it ourselves isn't a lost connection
      if (status === "SUBSCRIBED") events.onConnected();
      else events.onDisconnected();
    });
  return () => {
    stopped = true;
    void client.removeChannel(channel);
  };
}

/** Calls back whenever any message this user may see arrives, in any project. */
export function watchAllChats(onChange: () => void): () => void {
  const client = db();
  const channel = client
    .channel(`chat-unread:${crypto.randomUUID()}`)
    .on("system", {}, (p) => {
      if (isFeedReady(p)) onChange();
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "assistant_chat_messages" }, onChange)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onChange();
    });
  return () => void client.removeChannel(channel);
}
