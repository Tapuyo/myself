import { useEffect, useMemo, useRef, useState } from "react";
import { humanize, nodeKind, type N8nWorkflow, type NodeKind } from "../lib/workflows";

const W = 184;
const H = 60;
const PAD = 60;

const KIND: Record<Exclude<NodeKind, "note">, { bar: string; label: string }> = {
  trigger: { bar: "#f59e0b", label: "Trigger" },
  ai: { bar: "#2563eb", label: "AI" },
  app: { bar: "#0ea5e9", label: "App" },
  logic: { bar: "#94a3b8", label: "Logic" },
};

type Box = { x: number; y: number; w: number; h: number };

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Read-only drawing of an n8n workflow: nodes at their saved positions, wires between them.
 *  Give it a `key` per workflow so the zoom resets when the workflow changes. */
export function WorkflowPreview({ workflow }: { workflow: N8nWorkflow }) {
  const { nodes, notes, edges, bounds } = useMemo(() => layout(workflow), [workflow]);
  const [view, setView] = useState<Box>(bounds);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; v: Box } | null>(null);

  // Wheel zoom needs a non-passive listener so the page doesn't scroll at the same time.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = svg.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 0.85 : 1 / 0.85, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });

  function zoomAt(f: number, fx = 0.5, fy = 0.5) {
    setView((v) => {
      const w = Math.min(Math.max(v.w * f, 200), bounds.w * 4);
      const h = (w / v.w) * v.h;
      return { x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h };
    });
  }

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, y: e.clientY, v: view };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    const svg = svgRef.current;
    if (!d || !svg) return;
    const r = svg.getBoundingClientRect();
    const scale = Math.max(d.v.w / r.width, d.v.h / r.height);
    setView({ ...d.v, x: d.v.x - (e.clientX - d.x) * scale, y: d.v.y - (e.clientY - d.y) * scale });
  }
  const endDrag = () => (drag.current = null);

  if (!nodes.length) {
    return <p className="p-6 text-sm text-slate-500">This workflow has no nodes to preview.</p>;
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <svg
        ref={svgRef}
        role="img"
        aria-label={`Diagram of the ${workflow.name} workflow with ${nodes.length} nodes`}
        className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <defs>
          <pattern id="wf-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#cbd5e1" />
          </pattern>
          <marker id="wf-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="#64748b" />
          </marker>
        </defs>
        <rect x={bounds.x - 4000} y={bounds.y - 4000} width={bounds.w + 8000} height={bounds.h + 8000} fill="url(#wf-dots)" />

        {notes.map((n, i) => (
          <g key={`note-${i}`}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={8} fill="#fef9c3" stroke="#fde68a" opacity={0.85} />
            {n.lines.map((line, j) => (
              <text key={j} x={n.x + 12} y={n.y + 22 + j * 17} fontSize={j === 0 ? 14 : 12} fontWeight={j === 0 ? 600 : 400} fill="#713f12">
                {line}
              </text>
            ))}
          </g>
        ))}

        {edges.map((e, i) => (
          <path
            key={i}
            d={e.d}
            fill="none"
            stroke={e.ai ? "#93c5fd" : "#64748b"}
            strokeWidth={2}
            strokeDasharray={e.ai ? "6 5" : undefined}
            markerEnd={e.ai ? undefined : "url(#wf-arrow)"}
          />
        ))}

        {nodes.map((n) => {
          const k = KIND[n.kind as Exclude<NodeKind, "note">];
          return (
            <g key={n.name}>
              <title>{`${n.name} (${humanize(n.type)})`}</title>
              <rect x={n.x} y={n.y} width={W} height={H} rx={10} fill="#ffffff" stroke="#cbd5e1" />
              <rect x={n.x} y={n.y} width={6} height={H} rx={3} fill={k.bar} />
              <text x={n.x + 16} y={n.y + 25} fontSize={13} fontWeight={600} fill="#0f172a">
                {clip(n.name, 22)}
              </text>
              <text x={n.x + 16} y={n.y + 44} fontSize={11} fill="#64748b">
                {clip(humanize(n.type), 26)}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="absolute right-3 top-3 flex gap-1">
        {[
          { label: "Zoom in", text: "+", on: () => zoomAt(0.8) },
          { label: "Zoom out", text: "−", on: () => zoomAt(1.25) },
          { label: "Fit to screen", text: "Fit", on: () => setView(bounds) },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            aria-label={b.label}
            onClick={b.on}
            className="h-9 min-w-9 rounded-lg border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-400"
          >
            {b.text}
          </button>
        ))}
      </div>

      <div className="absolute bottom-3 left-3 flex flex-wrap gap-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs text-slate-600 shadow-sm">
        {Object.values(KIND).map((k) => (
          <span key={k.label} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: k.bar }} />
            {k.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function layout(wf: N8nWorkflow) {
  const all = wf.nodes ?? [];
  const pos = (n: { position?: [number, number] }) => n.position ?? [0, 0];

  const nodes = all
    .filter((n) => nodeKind(n.type) !== "note")
    .map((n) => ({ name: n.name, type: n.type, kind: nodeKind(n.type), x: pos(n)[0], y: pos(n)[1] }));

  const notes = all
    .filter((n) => nodeKind(n.type) === "note")
    .map((n) => {
      const p = n.parameters ?? {};
      const text = String(p.content ?? "")
        .replace(/[#*_`>]/g, "")
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const w = Number(p.width) || 240;
      const h = Number(p.height) || 160;
      const perLine = Math.max(10, Math.floor((w - 24) / 7));
      const maxLines = Math.max(1, Math.floor((h - 12) / 17));
      return { x: pos(n)[0], y: pos(n)[1], w, h, lines: text.slice(0, maxLines).map((l) => clip(l, perLine)) };
    });

  const byName = new Map(nodes.map((n) => [n.name, n]));
  const edges: { d: string; ai: boolean }[] = [];
  for (const [src, outputs] of Object.entries(wf.connections ?? {})) {
    const a = byName.get(src);
    if (!a) continue;
    for (const [type, branches] of Object.entries(outputs ?? {})) {
      const ai = type !== "main";
      (branches ?? []).forEach((targets, outIdx, arr) => {
        for (const t of targets ?? []) {
          const b = byName.get(t.node);
          if (!b) continue;
          if (ai) {
            // Sub-node (model, tool, memory) plugs into the bottom of its agent or chain.
            const x1 = a.x + W / 2, y1 = a.y, x2 = b.x + W / 2, y2 = b.y + H;
            const dy = Math.max(40, Math.abs(y1 - y2) / 2);
            edges.push({ ai, d: `M${x1} ${y1}C${x1} ${y1 - dy},${x2} ${y2 + dy},${x2} ${y2}` });
          } else {
            const y1 = a.y + (H * (outIdx + 1)) / (arr.length + 1);
            const x1 = a.x + W, x2 = b.x - 2, y2 = b.y + H / 2;
            const dx = Math.max(50, Math.abs(x2 - x1) / 2);
            edges.push({ ai, d: `M${x1} ${y1}C${x1 + dx} ${y1},${x2 - dx} ${y2},${x2} ${y2}` });
          }
        }
      });
    }
  }

  const boxes = [...nodes.map((n) => ({ x: n.x, y: n.y, w: W, h: H })), ...notes];
  let bounds = { x: 0, y: 0, w: 400, h: 300 };
  if (boxes.length) {
    const minX = Math.min(...boxes.map((b) => b.x)) - PAD;
    const minY = Math.min(...boxes.map((b) => b.y)) - PAD;
    const maxX = Math.max(...boxes.map((b) => b.x + b.w)) + PAD;
    const maxY = Math.max(...boxes.map((b) => b.y + b.h)) + PAD;
    bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY + 50 }; // +50 keeps the colour key off the nodes
  }

  return { nodes, notes, edges, bounds };
}
