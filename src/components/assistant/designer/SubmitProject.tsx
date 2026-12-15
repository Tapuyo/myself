import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { errorMessage } from "../../../lib/assistantData";
import type { Requirement, ValidationIssue } from "../../../lib/workflow";
import { Alert, primaryButton, secondaryButton, Spinner } from "../ui";

interface Props {
  /** Where the second button goes, in the page header. */
  headerSlot: HTMLElement | null;
  stepCount: number;
  fileCount: number;
  requirements: Requirement[];
  issues: ValidationIssue[];
  /** The AI is replying or a file is uploading. */
  busy: boolean;
  onSubmit: () => Promise<void>;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The "Submit for building" buttons and the summary shown before sending. */
export function SubmitProject({ headerSlot, stepCount, fileCount, requirements, issues, busy, onSubmit }: Props) {
  const [open, setOpen] = useState(false);
  const problems = issues.filter((i) => i.severity === "error").length;
  const blocked =
    stepCount === 0
      ? "Design your workflow first, then submit it here."
      : problems > 0
        ? `${plural(problems, "problem")} to fix before you can submit. See Checks above.`
        : null;

  const button = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      disabled={busy || blocked !== null}
      title={blocked ?? undefined}
      className={primaryButton}
    >
      Submit for building
    </button>
  );

  return (
    <>
      {headerSlot && createPortal(button, headerSlot)}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50 p-5">
        <div className="max-w-2xl">
          <h3 className="font-semibold text-slate-900">Happy with your workflow?</h3>
          <p className="mt-1 text-sm text-slate-600">
            {blocked ?? "Submit it and I'll build and test the real thing within 1–3 days, then send you a recording."}
          </p>
        </div>
        {button}
      </section>
      {open && (
        <ConfirmDialog
          stepCount={stepCount}
          fileCount={fileCount}
          unanswered={requirements.filter((r) => r.status === "missing" || r.status === "unresolved")}
          warningCount={issues.filter((i) => i.severity === "warning").length}
          onSubmit={onSubmit}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

interface DialogProps {
  stepCount: number;
  fileCount: number;
  unanswered: Requirement[];
  warningCount: number;
  onSubmit: () => Promise<void>;
  onClose: () => void;
}

function ConfirmDialog({ stepCount, fileCount, unanswered, warningCount, onSubmit, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function submit() {
    setSending(true);
    setError(null);
    try {
      await onSubmit(); // on success the project locks and this dialog goes away
    } catch (err) {
      setError(errorMessage(err, "Couldn't submit the project. Please try again."));
      setSending(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="submit-title"
      onClose={onClose}
      onCancel={(e) => sending && e.preventDefault()}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl backdrop:bg-slate-950/60"
    >
      <h2 id="submit-title" className="text-lg font-bold text-slate-900">
        Submit this project for building?
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Your design has {plural(stepCount, "step")} and {fileCount === 0 ? "no files" : plural(fileCount, "file")}{" "}
        attached. Once you submit, the chat, diagram and files are locked while I build it. If something needs changing,
        message me and I can send it back to you.
      </p>
      {unanswered.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Still missing or undecided</p>
          <p className="mt-0.5">You can submit anyway, or go back and answer these in the chat.</p>
          <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5">
            {unanswered.map((r) => (
              <li key={r.id}>{r.text}</li>
            ))}
          </ul>
        </div>
      )}
      {warningCount > 0 && (
        <p className="mt-3 text-sm text-slate-600">
          Checks also shows {plural(warningCount, "warning")}, which won't stop you submitting.
        </p>
      )}
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => ref.current?.close()} disabled={sending} className={secondaryButton}>
          Go back
        </button>
        <button type="button" onClick={() => void submit()} disabled={sending} className={primaryButton}>
          {sending && <Spinner className="h-4 w-4" />}
          Submit project
        </button>
      </div>
    </dialog>
  );
}
