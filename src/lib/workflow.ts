// Workflow model shared by the browser designer and the /api/assistant/design endpoint.
// No imports: this file is compiled by both Vite (src) and the Vercel functions (api).

export const NODE_TYPES = [
  "start",
  "end",
  "user_input",
  "process",
  "decision",
  "ai_task",
  "external_service",
  "database",
  "approval",
] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const NODE_TYPE_LABEL: Record<NodeType, string> = {
  start: "Start",
  end: "End",
  user_input: "User input",
  process: "Process",
  decision: "Decision",
  ai_task: "AI task",
  external_service: "External service",
  database: "Database",
  approval: "Human approval",
};

export const NODE_TYPE_HINT: Record<NodeType, string> = {
  start: "What kicks the workflow off (a message, a form, a schedule).",
  end: "A finished outcome.",
  user_input: "Information the customer or a staff member provides.",
  process: "A fixed step done by software (calculate, format, send).",
  decision: "A yes/no or multi-way choice. Label each outgoing line.",
  ai_task: "A step where the AI reads, writes, classifies or replies.",
  external_service: "Another app or API (email, calendar, payments, CRM).",
  database: "Where information is saved or looked up.",
  approval: "A person checks and approves before it continues.",
};

export interface WorkflowNode {
  id: string;
  type: NodeType;
  label: string;
  description: string;
  inputs: string[];
  outputs: string[];
  rules: string[];
  notes: string;
  /** Canvas position; set by the browser, never by the AI. */
  position?: { x: number; y: number };
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  /** Condition or branch name, e.g. "Yes", "Room available". */
  label: string;
}

export interface Workflow {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export const REQUIREMENT_STATUSES = ["confirmed", "assumed", "missing", "unresolved"] as const;
export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const REQUIREMENT_STATUS_LABEL: Record<RequirementStatus, string> = {
  confirmed: "Confirmed",
  assumed: "Assumed",
  missing: "Missing",
  unresolved: "Unresolved",
};

export interface Requirement {
  id: string;
  text: string;
  status: RequirementStatus;
}

export interface ValidationIssue {
  severity: "error" | "warning";
  message: string;
  nodeId?: string;
}

export const LIMITS = {
  nodes: 60,
  edges: 120,
  requirements: 60,
  listItems: 12,
  idLength: 64,
  labelLength: 80,
  textLength: 600,
  messageLength: 2000,
} as const;

export const emptyWorkflow = (): Workflow => ({ nodes: [], edges: [] });

// ── Parsing untrusted input (from the AI, the browser or the database) ────

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function strList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => str(v, LIMITS.textLength))
    .filter(Boolean)
    .slice(0, LIMITS.listItems);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Normalises a workflow from untrusted JSON. Throws if its structure is broken
 * (missing ids, duplicate ids, lines to nodes that don't exist), so a bad AI
 * answer is never applied.
 */
export function parseWorkflow(value: unknown): Workflow {
  if (!isRecord(value) || !Array.isArray(value.nodes) || !Array.isArray(value.edges)) {
    throw new Error("Workflow must have nodes and edges.");
  }
  if (value.nodes.length > LIMITS.nodes) throw new Error(`A workflow can have at most ${LIMITS.nodes} steps.`);
  if (value.edges.length > LIMITS.edges) throw new Error(`A workflow can have at most ${LIMITS.edges} connections.`);

  const nodes: WorkflowNode[] = [];
  const ids = new Set<string>();
  for (const raw of value.nodes) {
    if (!isRecord(raw)) throw new Error("Every step must be an object.");
    const id = str(raw.id, LIMITS.idLength);
    if (!id) throw new Error("Every step needs an id.");
    if (ids.has(id)) throw new Error(`Two steps share the id "${id}".`);
    const type = NODE_TYPES.includes(raw.type as NodeType) ? (raw.type as NodeType) : null;
    if (!type) throw new Error(`Step "${id}" has an unknown type.`);
    ids.add(id);
    const node: WorkflowNode = {
      id,
      type,
      label: str(raw.label, LIMITS.labelLength) || NODE_TYPE_LABEL[type],
      description: str(raw.description, LIMITS.textLength),
      inputs: strList(raw.inputs),
      outputs: strList(raw.outputs),
      rules: strList(raw.rules),
      notes: str(raw.notes, LIMITS.textLength),
    };
    const pos = raw.position;
    if (isRecord(pos) && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      node.position = { x: Math.round(pos.x as number), y: Math.round(pos.y as number) };
    }
    nodes.push(node);
  }

  const edges: WorkflowEdge[] = [];
  const edgeIds = new Set<string>();
  const pairs = new Set<string>();
  for (const raw of value.edges) {
    if (!isRecord(raw)) throw new Error("Every connection must be an object.");
    const source = str(raw.source, LIMITS.idLength);
    const target = str(raw.target, LIMITS.idLength);
    if (!ids.has(source) || !ids.has(target)) {
      throw new Error(`A connection points to a step that doesn't exist (${source || "?"} → ${target || "?"}).`);
    }
    const label = str(raw.label, LIMITS.labelLength);
    const pair = `${source}→${target}→${label}`;
    if (pairs.has(pair)) continue; // drop exact duplicates
    pairs.add(pair);
    let id = str(raw.id, LIMITS.idLength) || `e_${source}_${target}`;
    while (edgeIds.has(id)) id = `${id}_`;
    edgeIds.add(id);
    edges.push({ id, source, target, label });
  }

  return { nodes, edges };
}

/** Like parseWorkflow, but returns an empty workflow instead of throwing. */
export function safeWorkflow(value: unknown): Workflow {
  try {
    return parseWorkflow(value);
  } catch {
    return emptyWorkflow();
  }
}

export function parseRequirements(value: unknown): Requirement[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: Requirement[] = [];
  for (const raw of value.slice(0, LIMITS.requirements)) {
    if (!isRecord(raw)) continue;
    const text = str(raw.text, LIMITS.textLength);
    if (!text) continue;
    let id = str(raw.id, LIMITS.idLength) || `r${result.length + 1}`;
    while (seen.has(id)) id = `${id}_`;
    seen.add(id);
    const status = REQUIREMENT_STATUSES.includes(raw.status as RequirementStatus)
      ? (raw.status as RequirementStatus)
      : "unresolved";
    result.push({ id, text, status });
  }
  return result;
}

// ── Validation ─────────────────────────────────────────────────────────────

/** Checks a workflow for gaps a builder would trip over. Errors block submission. */
export function validateWorkflow(workflow: Workflow): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { nodes, edges } = workflow;
  if (nodes.length === 0) {
    return [{ severity: "error", message: "The workflow is empty. Describe your process in the chat to start." }];
  }

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, WorkflowEdge[]>();
  const incoming = new Map<string, WorkflowEdge[]>();
  for (const n of nodes) {
    outgoing.set(n.id, []);
    incoming.set(n.id, []);
  }
  for (const e of edges) {
    if (!byId.has(e.source) || !byId.has(e.target)) {
      issues.push({ severity: "error", message: "A connection points to a step that no longer exists." });
      continue;
    }
    outgoing.get(e.source)!.push(e);
    incoming.get(e.target)!.push(e);
    if (e.source === e.target) {
      issues.push({ severity: "warning", message: `"${byId.get(e.source)!.label}" connects to itself.`, nodeId: e.source });
    }
  }

  const starts = nodes.filter((n) => n.type === "start");
  const ends = nodes.filter((n) => n.type === "end");
  if (starts.length === 0) issues.push({ severity: "error", message: "Add a Start step so it's clear what triggers the workflow." });
  if (starts.length > 1) {
    issues.push({ severity: "warning", message: `There are ${starts.length} Start steps. Check that each trigger is intended.` });
  }
  if (ends.length === 0) issues.push({ severity: "error", message: "Add at least one End step for the finished outcome." });

  for (const n of nodes) {
    const outs = outgoing.get(n.id)!;
    const ins = incoming.get(n.id)!;
    if (n.type === "start" && ins.length > 0) {
      issues.push({ severity: "warning", message: `Start step "${n.label}" has lines coming into it.`, nodeId: n.id });
    }
    if (n.type === "end" && outs.length > 0) {
      issues.push({ severity: "error", message: `End step "${n.label}" can't continue to another step.`, nodeId: n.id });
    }
    if (n.type !== "end" && outs.length === 0) {
      issues.push({ severity: "error", message: `"${n.label}" is a dead end. Connect it to a next step or an End.`, nodeId: n.id });
    }
    if (n.type !== "start" && ins.length === 0) {
      issues.push({ severity: "warning", message: `Nothing leads to "${n.label}".`, nodeId: n.id });
    }
    if (n.type === "decision") {
      if (outs.length < 2) {
        issues.push({ severity: "error", message: `Decision "${n.label}" needs at least two outcomes.`, nodeId: n.id });
      } else if (outs.some((e) => !e.label)) {
        issues.push({ severity: "warning", message: `Label each outcome of decision "${n.label}" (e.g. Yes / No).`, nodeId: n.id });
      }
    }
    if (n.type === "approval" && outs.length < 2) {
      issues.push({
        severity: "warning",
        message: `Approval "${n.label}" only has one outcome. What happens if it's rejected?`,
        nodeId: n.id,
      });
    }
  }

  // Steps that can't be reached from any Start.
  if (starts.length > 0) {
    const seen = new Set<string>();
    const queue = starts.map((s) => s.id);
    while (queue.length) {
      const id = queue.shift()!;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const e of outgoing.get(id) ?? []) queue.push(e.target);
    }
    for (const n of nodes) {
      if (!seen.has(n.id) && n.type !== "start" && incoming.get(n.id)!.length > 0) {
        issues.push({ severity: "warning", message: `"${n.label}" can't be reached from the Start.`, nodeId: n.id });
      }
    }
  }

  return issues;
}
