import { Handle, Position, type NodeProps } from "@xyflow/react";
import { NODE_TYPE_LABEL } from "../../../lib/workflow";
import { PaperclipIcon } from "./FilesPanel";
import { NODE_STYLE, NODE_WIDTH, type StepNode } from "./flow";

type Props = NodeProps<StepNode>;

/** One step on the canvas: a coloured card with its type, label and short description. */
export function StepNodeView({ data, selected }: Props) {
  const { step, issue, fileCount } = data;
  const style = NODE_STYLE[step.type];
  return (
    <div
      style={{ width: NODE_WIDTH }}
      className={`rounded-xl border-2 px-3 py-2 shadow-sm transition ${style.border} ${style.bg} ${
        selected ? "ring-4 ring-blue-200" : ""
      }`}
    >
      {step.type !== "start" && <Handle type="target" position={Position.Top} className="!h-2.5 !w-2.5 !bg-slate-400" />}
      <div className="flex items-center justify-between gap-2">
        <span className={`flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide ${style.tag}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
          {NODE_TYPE_LABEL[step.type]}
        </span>
        {!!fileCount && (
          <span
            title={`${fileCount} file${fileCount === 1 ? "" : "s"} attached`}
            className="ml-auto flex items-center gap-0.5 text-[10px] font-semibold text-slate-500"
          >
            <PaperclipIcon className="h-3 w-3" />
            {fileCount}
          </span>
        )}
        {issue && (
          <span
            title={issue === "error" ? "Has a problem" : "Has a warning"}
            className={`h-2 w-2 rounded-full ${issue === "error" ? "bg-red-500" : "bg-amber-400"}`}
          />
        )}
      </div>
      <div className="mt-0.5 text-sm font-semibold leading-snug text-slate-900">{step.label}</div>
      {step.description && <div className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-600">{step.description}</div>}
      {step.type !== "end" && <Handle type="source" position={Position.Bottom} className="!h-2.5 !w-2.5 !bg-slate-400" />}
    </div>
  );
}
