// Types and helpers for the n8n workflow library (/workflows).
// Data is built by scripts/build-workflows.py into public/workflow-library/.

export const LIBRARY_BASE = "/workflow-library";

/** One row of public/workflow-library/index.json (short keys keep the file small). */
export type WorkflowSummary = {
  s: string; // slug, file name under files/
  n: string; // name
  c: string; // integration folder
  t: string; // trigger node type
  ai: boolean; // uses AI / LangChain nodes
  k: number; // node count (sticky notes excluded)
  a: string[]; // apps and AI nodes used
  u: boolean; // every node on its latest version
};

export type N8nNode = {
  id?: string;
  name: string;
  type: string;
  typeVersion?: number;
  position: [number, number];
  parameters?: Record<string, unknown>;
};

export type N8nConnection = { node: string; type: string; index: number };

export type N8nWorkflow = {
  name: string;
  nodes: N8nNode[];
  connections: Record<string, Record<string, (N8nConnection[] | null)[]>>;
};

export const fileUrl = (slug: string) => `${LIBRARY_BASE}/files/${slug}.json`;

export async function loadWorkflow(slug: string): Promise<N8nWorkflow> {
  const res = await fetch(fileUrl(slug));
  if (!res.ok) throw new Error(`Could not load workflow (${res.status})`);
  return res.json();
}

const TRIGGERS: Record<string, string> = {
  manualTrigger: "Manual",
  webhook: "Webhook",
  scheduleTrigger: "Schedule",
  chatTrigger: "Chat",
  formTrigger: "Form",
  executeWorkflowTrigger: "Sub-workflow",
  start: "Manual",
};

const APPS: Record<string, string> = {
  openAi: "OpenAI",
  lmChatOpenAi: "OpenAI Chat",
  lmChatAnthropic: "Claude",
  lmChatGoogleGemini: "Gemini",
  lmChatOllama: "Ollama",
  lmChatGroq: "Groq",
  lmChatMistralCloud: "Mistral",
  lmChatDeepSeek: "DeepSeek",
  lmChatOpenRouter: "OpenRouter",
  agent: "AI Agent",
  chainLlm: "LLM Chain",
  chainSummarization: "Summarization",
  chainRetrievalQa: "Retrieval QA",
  httpRequest: "HTTP Request",
  googleSheets: "Google Sheets",
  googleDrive: "Google Drive",
  googleCalendar: "Google Calendar",
  gmail: "Gmail",
  github: "GitHub",
  hubspot: "HubSpot",
  linkedIn: "LinkedIn",
  youTube: "YouTube",
  whatsApp: "WhatsApp",
  postgres: "Postgres",
  mySql: "MySQL",
  mongoDb: "MongoDB",
};

export function humanize(type: string): string {
  const short = type.split(".").pop() ?? type;
  if (APPS[short]) return APPS[short];
  const words = short
    .replace(/Tool$/, "")
    .replace(/Trigger$/, " trigger")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function triggerLabel(t: string): string {
  if (!t) return "No trigger";
  return TRIGGERS[t] ?? humanize(t).replace(/ trigger$/, "");
}

export type NodeKind = "trigger" | "ai" | "logic" | "app" | "note";

const LOGIC = new Set([
  "if", "switch", "merge", "set", "code", "filter", "splitOut", "aggregate", "splitInBatches", "wait",
  "noOp", "sort", "limit", "dateTime", "stopAndError", "executeWorkflow", "respondToWebhook",
  "summarize", "removeDuplicates", "html", "markdown", "xml", "crypto", "itemLists",
]);

export function nodeKind(type: string): NodeKind {
  const short = type.split(".").pop() ?? type;
  if (short === "stickyNote") return "note";
  if (/trigger$/i.test(short) || short === "webhook" || short === "start") return "trigger";
  if (type.startsWith("@n8n/n8n-nodes-langchain.") || short === "openAi") return "ai";
  if (LOGIC.has(short)) return "logic";
  return "app";
}

export function safeFileName(name: string): string {
  return (name.replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || "workflow") + ".json";
}

/** Download the workflow as an n8n-importable .json file. */
export function downloadWorkflow(wf: N8nWorkflow) {
  const blob = new Blob([JSON.stringify(wf, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeFileName(wf.name);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copy the workflow JSON. Pasting it into an n8n canvas (Ctrl+V) imports it. */
export async function copyWorkflow(wf: N8nWorkflow) {
  const text = JSON.stringify(wf, null, 2);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older Safari and embedded browsers refuse the async API, especially after a fetch.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (!ok) throw new Error("Copy blocked");
  }
}
