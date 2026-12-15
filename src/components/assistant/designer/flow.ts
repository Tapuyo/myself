import dagre from "@dagrejs/dagre";
import { MarkerType, type Edge, type Node } from "@xyflow/react";
import type { NodeType, Workflow, WorkflowNode } from "../../../lib/workflow";

export type StepNode = Node<{ step: WorkflowNode; issue?: "error" | "warning"; fileCount?: number }, "step">;

export const NODE_WIDTH = 220;
const NODE_HEIGHT = 76;

/** Colour per step type: border, soft background, and the type tag. */
export const NODE_STYLE: Record<NodeType, { border: string; bg: string; tag: string; dot: string }> = {
  start: { border: "border-emerald-400", bg: "bg-emerald-50", tag: "text-emerald-700", dot: "bg-emerald-500" },
  end: { border: "border-slate-400", bg: "bg-slate-100", tag: "text-slate-600", dot: "bg-slate-500" },
  user_input: { border: "border-sky-300", bg: "bg-sky-50", tag: "text-sky-700", dot: "bg-sky-500" },
  process: { border: "border-slate-300", bg: "bg-white", tag: "text-slate-600", dot: "bg-slate-400" },
  decision: { border: "border-amber-400", bg: "bg-amber-50", tag: "text-amber-700", dot: "bg-amber-500" },
  ai_task: { border: "border-violet-400", bg: "bg-violet-50", tag: "text-violet-700", dot: "bg-violet-500" },
  external_service: { border: "border-cyan-400", bg: "bg-cyan-50", tag: "text-cyan-700", dot: "bg-cyan-500" },
  database: { border: "border-indigo-300", bg: "bg-indigo-50", tag: "text-indigo-700", dot: "bg-indigo-500" },
  approval: { border: "border-rose-300", bg: "bg-rose-50", tag: "text-rose-700", dot: "bg-rose-500" },
};

/** Top-to-bottom layout for every step. */
export function layoutWorkflow(workflow: Workflow): Workflow {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 50, ranksep: 70, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of workflow.nodes) g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  for (const e of workflow.edges) g.setEdge(e.source, e.target);
  dagre.layout(g);
  return {
    nodes: workflow.nodes.map((n) => {
      const p = g.node(n.id);
      return { ...n, position: { x: Math.round(p.x - NODE_WIDTH / 2), y: Math.round(p.y - NODE_HEIGHT / 2) } };
    }),
    edges: workflow.edges,
  };
}

/** Lays out the whole graph if any step has no position yet (e.g. the AI added it). */
export function withLayout(workflow: Workflow): Workflow {
  return workflow.nodes.some((n) => !n.position) ? layoutWorkflow(workflow) : workflow;
}

/** Builds canvas nodes, keeping each existing node's measured size so React Flow doesn't hide it. */
export function toStepNodes(workflow: Workflow, previous: StepNode[] = []): StepNode[] {
  const prev = new Map(previous.map((n) => [n.id, n]));
  return workflow.nodes.map((step) => ({
    id: step.id,
    type: "step",
    position: step.position ?? { x: 0, y: 0 },
    data: { step },
    measured: prev.get(step.id)?.measured,
  }));
}

export function toFlowEdges(workflow: Workflow): Edge[] {
  return workflow.edges.map((e) => flowEdge(e.id, e.source, e.target, e.label));
}

export function flowEdge(id: string, source: string, target: string, label: string): Edge {
  return {
    id,
    source,
    target,
    label: label || undefined,
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 6,
  };
}

export function toWorkflow(nodes: StepNode[], edges: Edge[]): Workflow {
  return {
    nodes: nodes.map((n) => ({
      ...n.data.step,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: typeof e.label === "string" ? e.label : "",
    })),
  };
}

/** A short unique id like "ai_task_3" for a step added by hand. */
export function newStepId(type: NodeType, nodes: StepNode[]): string {
  const ids = new Set(nodes.map((n) => n.id));
  let i = 1;
  while (ids.has(`${type}_${i}`)) i++;
  return `${type}_${i}`;
}
