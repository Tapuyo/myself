import { Link } from "react-router-dom";

/** Home-page entry point to the AI Business Assistant service. */
export function AssistantPromo() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-blue-200 bg-blue-50 p-8 md:flex-row md:items-center">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">New · AI + Human</p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">Build your own AI Business Assistant</h2>
          <p className="mt-2 text-slate-600">
            Describe your business to an AI that maps it into a workflow, and I build the working assistant from it.
            You see it running before you pay.
          </p>
        </div>
        <Link
          to="/assistant"
          className="flex-none rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
        >
          Start now
        </Link>
      </div>
    </section>
  );
}
