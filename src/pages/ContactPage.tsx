import { ContactForm } from "../components/ContactForm";
import profile from "../content/profile.json";

const whatsappUrl = `https://wa.me/${profile.meta.phone.replace(/\D/g, "")}`;

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-2xl px-6 py-16">
      <p className="mb-2 text-center text-sm font-semibold uppercase tracking-wide text-blue-600">
        Get In Touch
      </p>
      <h1 className="mb-3 text-center text-3xl font-bold text-slate-900">Let's Talk</h1>
      <p className="mb-8 text-center text-slate-600">
        The fastest way to reach me is WhatsApp or email. You can also send a message below and
        I'll follow up.
      </p>

      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-green-300 hover:shadow-md"
        >
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-green-500 text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
              <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.28.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.45 9.45 0 0 1-4.82-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.22 4.25-9.46 9.48-9.46 2.53 0 4.9.99 6.69 2.78a9.4 9.4 0 0 1 2.77 6.69c0 5.22-4.25 9.46-9.46 9.46zm8.05-17.51A11.32 11.32 0 0 0 12.04.66C5.77.66.67 5.76.67 12.03c0 2 .52 3.96 1.52 5.68L.57 23.6l6.03-1.58a11.36 11.36 0 0 0 5.43 1.38h.01c6.27 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.9-3.33-8.04z" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">WhatsApp</span>
            <span className="block text-sm text-slate-600 group-hover:text-green-700">
              {profile.meta.phone}
            </span>
          </span>
        </a>

        <a
          href={`mailto:${profile.meta.email}`}
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
        >
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-blue-600 text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-slate-900">Email</span>
            <span className="block break-all text-sm text-slate-600 group-hover:text-blue-700">
              {profile.meta.email}
            </span>
          </span>
        </a>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="mb-6 text-lg font-semibold text-slate-900">Or send a message</h2>
        <ContactForm />
      </div>
    </section>
  );
}
