import { Link } from "react-router-dom";
import { primaryButton, secondaryButton } from "../../components/assistant/ui";
import { useAssistantAuth } from "../../lib/assistantAuth";

const aiDoes = [
  "Asks you about your business one question at a time, like a business analyst would.",
  "Turns your answers into a clear flowchart of how the work gets done.",
  "Keeps track of what you've confirmed, what it's assuming and what's still missing.",
  "Updates the flowchart whenever you change your mind.",
];

const humanDoes = [
  "Reviews your flowchart and checks it makes sense for your business.",
  "Builds the real assistant: connects your tools, messages, data and AI.",
  "Tests it with realistic examples before you ever see it.",
  "Records a walkthrough so you can watch it working, then refines it with you.",
];

const steps = [
  {
    title: "Create your account",
    body: "Sign up with your email and a password, then tell me about your business so I know who I'm building for.",
  },
  {
    title: "Describe your process",
    body: "Chat with the AI in plain language. No technical knowledge needed: just explain how things work today.",
  },
  {
    title: "Review your flowchart",
    body: "The AI draws your workflow as you talk. Open any step, edit it, add what's missing, then submit.",
  },
  {
    title: "I build it in 1–3 days",
    body: "I take your approved flowchart and build the working assistant. You can message me from your dashboard anytime.",
  },
  {
    title: "Watch the recording",
    body: "You get a recorded walkthrough of your assistant working. Ask for changes until it does what you need.",
  },
  {
    title: "Pay when you're happy",
    body: "Only once you're satisfied do we agree on payment, sent directly. Then your assistant goes live.",
  },
];

const examples = [
  "Answer customer questions on your website, Messenger or WhatsApp",
  "Take bookings and appointments, then send reminders",
  "Capture leads and follow up with them automatically",
  "Process orders and notify your team",
  "Collect daily reports from staff and summarise them",
  "Draft quotes, invoices and follow-up emails",
];

const faqs = [
  {
    q: "Is this just an AI building another AI?",
    a: "No. The AI helps you describe and map your business process. A real developer (me) builds, tests and delivers the assistant from that map.",
  },
  {
    q: "Do I need to be technical?",
    a: "Not at all. If you can explain how your business handles a customer, an order or a booking, that's enough.",
  },
  {
    q: "How long does it take?",
    a: "Once you submit your flowchart, you'll get a recorded walkthrough of your working assistant within 1–3 days.",
  },
  {
    q: "When do I pay?",
    a: "Nothing is charged in the app. You see your assistant working first; when you're satisfied we agree on the price and you pay directly.",
  },
  {
    q: "What happens to my details?",
    a: "Your business and contact details are only used to build your assistant and follow up with you about it.",
  },
];

export default function LandingPage() {
  const { user } = useAssistantAuth();
  const startTo = user ? "/assistant/dashboard" : "/assistant/signup";

  return (
    <>
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-4xl px-6 py-16 text-center md:py-24">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-blue-600">AI + Human, built together</p>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Build your own AI Business Assistant
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
            Describe how your business works. An AI maps it into a clear workflow, and I turn that workflow into a
            working assistant for your business. You see it running before you pay anything.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={startTo} className={primaryButton}>
              {user ? "Go to your dashboard" : "Start now"}
            </Link>
            {!user && (
              <Link to="/assistant/login" className={secondaryButton}>
                I already have an account
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-slate-900">Not AI building AI</h2>
          <p className="mt-3 text-slate-600">
            The AI is your business analyst. I'm your builder. Each does the part it's best at.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <Column title="What the AI does" tag="AI analyst" tagClass="bg-blue-50 text-blue-700" items={aiDoes} />
          <Column title="What I do" tag="Human builder" tagClass="bg-amber-50 text-amber-700" items={humanDoes} />
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="mb-10 text-center text-3xl font-bold text-slate-900">How it works</h2>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="mb-3 text-center text-3xl font-bold text-slate-900">What your assistant could handle</h2>
        <p className="mx-auto mb-10 max-w-2xl text-center text-slate-600">
          Every business is different, so these are just starting points. Yours is built around your process.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {examples.map((e) => (
            <li key={e} className="flex gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700">
              <Check />
              {e}
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <h2 className="mb-8 text-center text-3xl font-bold text-slate-900">Questions</h2>
          <dl className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {faqs.map((f) => (
              <div key={f.q} className="p-6">
                <dt className="font-semibold text-slate-900">{f.q}</dt>
                <dd className="mt-2 text-sm text-slate-600">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-blue-600">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-12 text-center md:flex-row md:text-left">
          <div>
            <p className="text-lg font-semibold text-white">Ready to map your business?</p>
            <p className="text-blue-100">It takes a few minutes to set up your account.</p>
          </div>
          <Link
            to={startTo}
            className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            {user ? "Go to your dashboard" : "Start now"}
          </Link>
        </div>
      </section>
    </>
  );
}

function Column({ title, tag, tagClass, items }: { title: string; tag: string; tagClass: string; items: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tagClass}`}>{tag}</span>
      <h3 className="mt-3 text-xl font-semibold text-slate-900">{title}</h3>
      <ul className="mt-4 space-y-3">
        {items.map((i) => (
          <li key={i} className="flex gap-3 text-sm text-slate-700">
            <Check />
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Check() {
  return (
    <svg className="mt-0.5 h-4 w-4 flex-none text-blue-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}
