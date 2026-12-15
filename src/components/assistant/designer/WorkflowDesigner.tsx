import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type NodeChangeset,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, type Project } from "../../../lib/assistantData";
import { listDesignMessages, saveDesign, sendDesignMessage, submitProject, type DesignMessage } from "../../../lib/designerApi";
import {
  listProjectFiles,
  openProjectFile,
  removeProjectFile,
  uploadProjectFile,
  type FileTarget,
  type ProjectFile,
} from "../../../lib/projectFiles";
import {
  NODE_TYPE_LABEL,
  NODE_TYPES,
  parseRequirements,
  safeWorkflow,
  validateWorkflow,
  type NodeType,
  type Requirement,
  type Workflow,
} from "../../../lib/workflow";
import { HOTEL_EXAMPLE } from "../../../lib/workflowExamples";
import { ChatPanel, type ChatMessage } from "./ChatPanel";
import {
  flowEdge,
  layoutWorkflow,
  newStepId,
  toFlowEdges,
  toStepNodes,
  toWorkflow,
  withLayout,
  type StepNode,
} from "./flow";
import { FilesPanel, type FileActions } from "./FilesPanel";
import { EdgeProperties, StepProperties } from "./PropertiesPanel";
import { ChecksPanel, RequirementsPanel } from "./RequirementsPanel";
import { SubmitProject } from "./SubmitProject";
import { StepNodeView } from "./StepNodeView";

const nodeTypes = { step: StepNodeView };
const HISTORY_LIMIT = 50;

interface Snapshot {
  workflow: Workflow;
  requirements: Requirement[];
}

const toChat = (m: DesignMessage): ChatMessage => ({ key: String(m.id), role: m.role, content: m.content });

const toolButton =
  "rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 disabled:cursor-not-allowed disabled:opacity-40";

interface DesignerProps {
  project: Project;
  /** Page-header spot for the second submit button. */
  headerSlot: HTMLElement | null;
  onSubmitted: (project: Project) => void;
}

/** Chat with the AI on the left, the live, editable flowchart on the right. */
export default function WorkflowDesigner(props: DesignerProps) {
  return (
    <ReactFlowProvider>
      <Designer {...props} />
    </ReactFlowProvider>
  );
}

function Designer({ project, headerSlot, onSubmitted }: DesignerProps) {
  const locked = project.status !== "draft";
  const { fitView, setCenter } = useReactFlow();

  const [initial] = useState(() => withLayout(safeWorkflow(project.workflow)));
  const [nodes, setNodes] = useState<StepNode[]>(() => toStepNodes(initial));
  const [edges, setEdges] = useState<Edge[]>(() => toFlowEdges(initial));
  const [requirements, setRequirements] = useState<Requirement[]>(() => parseRequirements(project.requirements));
  const [past, setPast] = useState<Snapshot[]>([]);
  const [future, setFuture] = useState<Snapshot[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [failedText, setFailedText] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");

  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [filesReady, setFilesReady] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const readOnly = locked || busy;
  const workflow = useMemo(() => toWorkflow(nodes, edges), [nodes, edges]);
  const issues = useMemo(() => validateWorkflow(workflow), [workflow]);
  const designJson = useMemo(() => JSON.stringify({ workflow, requirements }), [workflow, requirements]);
  const savedJson = useRef(JSON.stringify({ workflow: safeWorkflow(project.workflow), requirements }));

  const selectedNode = nodes.find((n) => n.selected);
  const selectedEdge = selectedNode ? undefined : edges.find((e) => e.selected);

  // Step dots show which steps have a problem; a paperclip shows attached files.
  const displayNodes = useMemo(() => {
    const byNode = new Map<string, "error" | "warning">();
    for (const i of issues) if (i.nodeId && byNode.get(i.nodeId) !== "error") byNode.set(i.nodeId, i.severity);
    const fileCounts = new Map<string, number>();
    for (const f of files) if (f.step_id) fileCounts.set(f.step_id, (fileCounts.get(f.step_id) ?? 0) + 1);
    return nodes.map((n) => {
      const issue = byNode.get(n.id);
      const fileCount = fileCounts.get(n.id);
      return issue === n.data.issue && fileCount === n.data.fileCount ? n : { ...n, data: { ...n.data, issue, fileCount } };
    });
  }, [nodes, issues, files]);

  // ── Chat history ───────────────────────────────────────────────────────
  useEffect(() => {
    listDesignMessages(project.id).then(
      (rows) => setMessages(rows.map(toChat)),
      (err) => setChatError(errorMessage(err, "Couldn't load the conversation.")),
    );
  }, [project.id]);

  // ── Reference files ────────────────────────────────────────────────────
  useEffect(() => {
    listProjectFiles(project.id).then(
      (rows) => {
        setFiles(rows);
        setFilesReady(true);
      },
      () => setFileError("Files aren't available right now. Reload the page to try again."),
    );
  }, [project.id]);

  async function addFiles(target: FileTarget, picked: File[]) {
    setFileError(null);
    setUploading(true);
    const problems: string[] = [];
    for (const file of picked) {
      try {
        const row = await uploadProjectFile(project, target, file);
        setFiles((fs) => [...fs, row]);
      } catch (err) {
        const problem = errorMessage(err, `Couldn't upload "${file.name}".`);
        if (!problems.includes(problem)) problems.push(problem);
      }
    }
    setUploading(false);
    if (problems.length) setFileError(problems.join(" "));
  }

  async function removeFile(file: ProjectFile) {
    if (!window.confirm(`Remove "${file.file_name}"? This can't be undone.`)) return;
    setFileError(null);
    try {
      await removeProjectFile(file);
      setFiles((fs) => fs.filter((f) => f.id !== file.id));
    } catch (err) {
      setFileError(errorMessage(err, "Couldn't remove the file."));
    }
  }

  const fileActions: FileActions = {
    files,
    canEdit: !locked && filesReady,
    uploading,
    error: fileError,
    onAdd: (target, picked) => void addFiles(target, picked),
    onOpen: (file) => {
      setFileError(null);
      openProjectFile(file).catch((err) => setFileError(errorMessage(err, "Couldn't open the file.")));
    },
    onRemove: (file) => void removeFile(file),
  };

  // ── Autosave the client's own edits ────────────────────────────────────
  useEffect(() => {
    if (locked || designJson === savedJson.current) return;
    const timer = window.setTimeout(() => {
      setSaveState("saving");
      saveDesign(project.id, workflow, requirements).then(
        () => {
          savedJson.current = designJson;
          setSaveState("saved");
        },
        () => setSaveState("error"),
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [designJson, locked, project.id, workflow, requirements]);

  // ── Undo / redo ────────────────────────────────────────────────────────
  function record() {
    const snap: Snapshot = { workflow, requirements };
    const last = past.at(-1);
    if (last && JSON.stringify(last) === JSON.stringify(snap)) return;
    setPast([...past.slice(-(HISTORY_LIMIT - 1)), snap]);
    setFuture([]);
  }

  function apply(next: Snapshot) {
    setNodes((prev) => toStepNodes(next.workflow, prev));
    setEdges(toFlowEdges(next.workflow));
    setRequirements(next.requirements);
  }

  function undo() {
    const snap = past.at(-1);
    if (!snap) return;
    setPast(past.slice(0, -1));
    setFuture([{ workflow, requirements }, ...future]);
    apply(snap);
  }

  function redo() {
    const [snap, ...rest] = future;
    if (!snap) return;
    setFuture(rest);
    setPast([...past, { workflow, requirements }]);
    apply(snap);
  }

  function fitSoon() {
    // Wait a moment so React Flow has measured the new steps.
    window.setTimeout(() => void fitView({ padding: 0.15, duration: 300 }), 150);
  }

  // ── Canvas edits ───────────────────────────────────────────────────────
  function onNodesChange(changes: NodeChangeset<StepNode>) {
    if (changes.getByType("remove").length > 0) record();
    setNodes((nds) => changes.applyTo(nds));
  }

  function onEdgesChange(changes: EdgeChangeset<Edge>) {
    if (changes.getByType("remove").length > 0) record();
    setEdges((eds) => changes.applyTo(eds));
  }

  function onConnect({ source, target }: Connection) {
    if (!source || !target || source === target) return;
    if (edges.some((e) => e.source === source && e.target === target)) return;
    record();
    let id = `e_${source}_${target}`;
    while (edges.some((e) => e.id === id)) id += "_";
    setEdges([...edges, flowEdge(id, source, target, "")]);
  }

  function updateStep(step: StepNode["data"]["step"]) {
    setNodes((nds) => nds.map((n) => (n.id === step.id ? { ...n, data: { ...n.data, step } } : n)));
  }

  function deleteSelected() {
    record();
    if (selectedNode) {
      setNodes(nodes.filter((n) => n.id !== selectedNode.id));
      setEdges(edges.filter((e) => e.source !== selectedNode.id && e.target !== selectedNode.id));
    } else if (selectedEdge) {
      setEdges(edges.filter((e) => e.id !== selectedEdge.id));
    }
  }

  function clearSelection() {
    setNodes((nds) => nds.map((n) => (n.selected ? { ...n, selected: false } : n)));
    setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)));
  }

  function selectStep(id: string) {
    const target = nodes.find((n) => n.id === id);
    if (!target) return;
    setNodes(nodes.map((n) => ({ ...n, selected: n.id === id })));
    setEdges((eds) => eds.map((e) => (e.selected ? { ...e, selected: false } : e)));
    void setCenter(target.position.x + 110, target.position.y + 40, { zoom: 1.1, duration: 400 });
  }

  function addStep(type: NodeType) {
    record();
    const id = newStepId(type, nodes);
    const lowest = nodes.reduce((max, n) => Math.max(max, n.position.y), -120);
    const step = {
      id,
      type,
      label: `New ${NODE_TYPE_LABEL[type].toLowerCase()}`,
      description: "",
      inputs: [],
      outputs: [],
      rules: [],
      notes: "",
    };
    setNodes([
      ...nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
      { id, type: "step", position: { x: nodes[0]?.position.x ?? 0, y: lowest + 130 }, data: { step }, selected: true },
    ]);
    fitSoon();
  }

  function tidy() {
    record();
    const laid = layoutWorkflow(workflow);
    setNodes((prev) => toStepNodes(laid, prev));
    fitSoon();
  }

  function loadExample() {
    if (nodes.length > 0 && !window.confirm("Replace the current diagram and requirements with the hotel booking example?")) return;
    record();
    apply({ workflow: layoutWorkflow(HOTEL_EXAMPLE.workflow), requirements: HOTEL_EXAMPLE.requirements });
    fitSoon();
  }

  function exportJson() {
    const data = {
      project: project.name,
      exported_at: new Date().toISOString(),
      workflow,
      requirements,
      files: files.map((f) => ({ name: f.file_name, step_id: f.step_id, slot: f.slot })),
      checks: issues,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name.replace(/[^\w-]+/g, "-").toLowerCase() || "workflow"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Talking to the AI ──────────────────────────────────────────────────
  async function send(text: string) {
    setChatError(null);
    setFailedText(null);
    const key = `pending-${Date.now()}`;
    setMessages((ms) => [...ms, { key, role: "user", content: text }]);
    setSuggestions([]);
    setBusy(true);
    try {
      const result = await sendDesignMessage(project.id, text, workflow, requirements);
      const note = result.rejectedChange
        ? `My diagram change didn't pass the checks (${result.rejectedChange}), so I left the diagram as it was.`
        : undefined;
      const saved = result.messages?.map(toChat) ?? [
        { key, role: "user" as const, content: text },
        { key: `${key}-reply`, role: "assistant" as const, content: result.reply },
      ];
      if (note && saved.length) saved[saved.length - 1] = { ...saved[saved.length - 1], note };
      setMessages((ms) => [...ms.filter((m) => m.key !== key), ...saved]);
      setSuggestions(result.suggestions ?? []);
      if (result.demo) setDemo(true);

      if (result.workflow || result.requirements) record();
      if (result.workflow) {
        const next = withLayout(result.workflow);
        setNodes((prev) => toStepNodes(next, prev));
        setEdges(toFlowEdges(next));
        fitSoon();
      }
      if (result.requirements) setRequirements(result.requirements);
    } catch (err) {
      setMessages((ms) => ms.filter((m) => m.key !== key));
      setChatError(errorMessage(err));
      setFailedText(text);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    // Save first, so the server checks and locks exactly what's on screen.
    await saveDesign(project.id, workflow, requirements);
    savedJson.current = designJson;
    onSubmitted(await submitProject(project.id));
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;

  return (
    <div className="space-y-6">
      {demo && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
          Demo mode: the AI isn't connected on this site yet. You can still edit the diagram by hand or load the example.
        </p>
      )}
      <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:h-[680px] lg:grid-cols-[340px_1fr]">
        <div className="h-[460px] border-b border-slate-200 lg:h-auto lg:min-h-0 lg:border-b-0 lg:border-r">
          <ChatPanel
            messages={messages}
            suggestions={suggestions}
            busy={busy}
            error={chatError}
            lockedReason={locked ? "This project has been submitted, so the design is locked." : null}
            onSend={(t) => void send(t)}
            onRetry={failedText ? () => void send(failedText) : null}
          />
        </div>

        <div className="flex h-[560px] min-h-0 flex-col lg:h-auto">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 px-3 py-2">
            <button type="button" onClick={undo} disabled={readOnly || past.length === 0} className={toolButton} title="Undo">
              ↶ Undo
            </button>
            <button type="button" onClick={redo} disabled={readOnly || future.length === 0} className={toolButton} title="Redo">
              ↷ Redo
            </button>
            <select
              value=""
              disabled={readOnly}
              onChange={(e) => e.target.value && addStep(e.target.value as NodeType)}
              aria-label="Add a step"
              className={toolButton}
            >
              <option value="">+ Add step</option>
              {NODE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {NODE_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
            <button type="button" onClick={tidy} disabled={readOnly || nodes.length === 0} className={toolButton}>
              Tidy layout
            </button>
            <button type="button" onClick={loadExample} disabled={readOnly} className={toolButton}>
              Hotel example
            </button>
            <button type="button" onClick={exportJson} disabled={nodes.length === 0} className={toolButton}>
              Export JSON
            </button>
            <span className="ml-auto flex items-center gap-3 text-xs">
              {nodes.length > 0 && (
                <span className={errorCount ? "text-red-700" : issues.length ? "text-amber-700" : "text-emerald-700"}>
                  {errorCount ? `${errorCount} to fix` : issues.length ? `${issues.length} warnings` : "Checks pass"}
                </span>
              )}
              {!locked && (
                <span className={saveState === "error" ? "text-red-700" : "text-slate-400"}>
                  {saveState === "saving" ? "Saving…" : saveState === "error" ? "Couldn't save" : "Saved"}
                </span>
              )}
            </span>
          </div>

          <div className="relative min-h-0 flex-1">
            <ReactFlow
              nodes={displayNodes}
              edges={edges}
              nodeTypes={nodeTypes}
              forceColorMode="light"
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDragStart={() => record()}
              nodesDraggable={!readOnly}
              nodesConnectable={!readOnly}
              edgesFocusable={!readOnly}
              deleteKeyCode={readOnly ? null : ["Backspace", "Delete"]}
              fitView
              fitViewOptions={{ padding: 0.15 }}
              minZoom={0.2}
              proOptions={{ hideAttribution: true }}
            >
              <Background gap={20} color="#e2e8f0" />
              <Controls showInteractive={false} />
            </ReactFlow>

            {nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 text-center">
                <div className="max-w-sm">
                  <p className="font-semibold text-slate-700">Your workflow will appear here</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Answer the AI's questions in the chat. You can also add steps yourself, or load the hotel booking
                    example to see a finished design.
                  </p>
                </div>
              </div>
            )}

            {(selectedNode || selectedEdge) && (
              <div className="absolute inset-y-0 right-0 z-10 w-72 border-l border-slate-200 bg-white shadow-lg">
                {selectedNode ? (
                  <StepProperties
                    key={selectedNode.id}
                    step={selectedNode.data.step}
                    files={fileActions}
                    readOnly={readOnly}
                    onBeginEdit={record}
                    onChange={updateStep}
                    onDelete={deleteSelected}
                    onClose={clearSelection}
                  />
                ) : (
                  selectedEdge && (
                    <EdgeProperties
                      key={selectedEdge.id}
                      label={typeof selectedEdge.label === "string" ? selectedEdge.label : ""}
                      from={nodes.find((n) => n.id === selectedEdge.source)?.data.step.label ?? selectedEdge.source}
                      to={nodes.find((n) => n.id === selectedEdge.target)?.data.step.label ?? selectedEdge.target}
                      readOnly={readOnly}
                      onBeginEdit={record}
                      onChange={(label) =>
                        setEdges(edges.map((e) => (e.id === selectedEdge.id ? { ...e, label: label || undefined } : e)))
                      }
                      onDelete={deleteSelected}
                      onClose={clearSelection}
                    />
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RequirementsPanel
            requirements={requirements}
            readOnly={readOnly}
            onStatusChange={(id, status) => {
              record();
              setRequirements(requirements.map((r) => (r.id === id ? { ...r, status } : r)));
            }}
          />
        </div>
        <ChecksPanel issues={issues} onSelect={selectStep} />
      </div>

      <FilesPanel steps={workflow.nodes} actions={fileActions} />

      {!locked && (
        <SubmitProject
          headerSlot={headerSlot}
          stepCount={nodes.length}
          fileCount={files.length}
          requirements={requirements}
          issues={issues}
          busy={busy || uploading}
          onSubmit={submit}
        />
      )}
    </div>
  );
}

