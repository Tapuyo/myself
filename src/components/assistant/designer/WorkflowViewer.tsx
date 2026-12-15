import { Background, Controls, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMemo, useState } from "react";
import { validateWorkflow, type Requirement, type Workflow } from "../../../lib/workflow";
import { FilesPanel, type FileActions } from "./FilesPanel";
import { toFlowEdges, toStepNodes, withLayout, type StepNode } from "./flow";
import { StepProperties } from "./PropertiesPanel";
import { ChecksPanel, RequirementsPanel } from "./RequirementsPanel";
import { StepNodeView } from "./StepNodeView";

const nodeTypes = { step: StepNodeView };
const nothing = () => {};

interface Props {
  workflow: Workflow;
  requirements: Requirement[];
  files: FileActions;
}

/** Read-only flowchart with step details, requirements and files, for the owner's admin page. */
export default function WorkflowViewer({ workflow, requirements, files }: Props) {
  const [nodes, setNodes] = useState<StepNode[]>(() =>
    toStepNodes(withLayout(workflow)).map((n) => ({
      ...n,
      data: { ...n.data, fileCount: files.files.filter((f) => f.step_id === n.id).length },
    })),
  );
  const [edges] = useState(() => toFlowEdges(workflow));
  const issues = useMemo(() => validateWorkflow(workflow), [workflow]);
  const selected = nodes.find((n) => n.selected);

  const select = (id: string | null) => setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === id })));

  return (
    <div className="space-y-6">
      <div className="relative h-[640px] overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          forceColorMode="light"
          onNodesChange={(changes) => setNodes((nds) => changes.applyTo(nds))}
          nodesDraggable={false}
          nodesConnectable={false}
          edgesFocusable={false}
          deleteKeyCode={null}
          fitView
          fitViewOptions={{ padding: 0.1 }}
          minZoom={0.2}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} color="#e2e8f0" />
          <Controls showInteractive={false} />
        </ReactFlow>
        {selected && (
          <div className="absolute inset-y-0 right-0 z-10 w-72 border-l border-slate-200 bg-white shadow-lg">
            <StepProperties
              key={selected.id}
              step={selected.data.step}
              files={files}
              readOnly
              onBeginEdit={nothing}
              onChange={nothing}
              onDelete={nothing}
              onClose={() => select(null)}
            />
          </div>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RequirementsPanel requirements={requirements} readOnly onStatusChange={nothing} />
        </div>
        <ChecksPanel issues={issues} onSelect={select} />
      </div>
      <FilesPanel steps={workflow.nodes} actions={files} />
    </div>
  );
}
