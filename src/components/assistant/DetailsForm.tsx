import { useState, type FormEvent } from "react";
import {
  CONTACT_METHODS,
  errorMessage,
  INDUSTRIES,
  saveProfile,
  TEAM_SIZES,
  type Profile,
  type ProfileInput,
} from "../../lib/assistantData";
import { Alert, Field, inputClass, primaryButton, Spinner } from "./ui";

type Values = Omit<ProfileInput, "user_id" | "email" | "timezone" | "contact_consent"> & { contact_consent: boolean };

const empty: Values = {
  full_name: "",
  phone: "",
  contact_method: "email",
  country: "",
  business_name: "",
  industry: "",
  job_title: "",
  team_size: "",
  website: "",
  business_description: "",
  goals: "",
  referral: "",
  contact_consent: false,
};

function fromProfile(p: Profile): Values {
  return {
    full_name: p.full_name,
    phone: p.phone,
    contact_method: p.contact_method,
    country: p.country ?? "",
    business_name: p.business_name,
    industry: p.industry,
    job_title: p.job_title ?? "",
    team_size: p.team_size ?? "",
    website: p.website ?? "",
    business_description: p.business_description,
    goals: p.goals ?? "",
    referral: p.referral ?? "",
    contact_consent: p.contact_consent,
  };
}

const blank = (s: string | null) => (s && s.trim() ? s.trim() : null);

function normalizeWebsite(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

function validate(v: Values): Record<string, string> {
  const e: Record<string, string> = {};
  if (!v.full_name.trim()) e.full_name = "Please enter your name.";
  if (!/^\+?[\d\s().-]{6,}$/.test(v.phone.trim())) e.phone = "Please enter a phone number, including the country code.";
  if (!v.business_name.trim()) e.business_name = "Please enter your business name.";
  if (!v.industry) e.industry = "Please choose an industry.";
  if (v.business_description.trim().length < 10) e.business_description = "Tell me a little more about what your business does.";
  if (!v.contact_consent) e.contact_consent = "Please confirm I can contact you about your project.";
  return e;
}

/** Personal and business details, used at sign-up and on the account page. */
export function DetailsForm({
  userId,
  email,
  initial,
  submitLabel,
  onSaved,
}: {
  userId: string;
  email: string;
  initial: Profile | null;
  submitLabel: string;
  onSaved: () => Promise<void> | void;
}) {
  const [v, setV] = useState<Values>(initial ? fromProfile(initial) : empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => setV((prev) => ({ ...prev, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(v);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFailure("Please check the highlighted fields.");
      return;
    }
    setSaving(true);
    setFailure(null);
    try {
      await saveProfile({
        user_id: userId,
        email,
        full_name: v.full_name.trim(),
        phone: v.phone.trim(),
        contact_method: v.contact_method,
        country: blank(v.country),
        timezone: initial?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
        business_name: v.business_name.trim(),
        industry: v.industry,
        job_title: blank(v.job_title),
        team_size: blank(v.team_size),
        website: normalizeWebsite(v.website ?? ""),
        business_description: v.business_description.trim(),
        goals: blank(v.goals),
        referral: blank(v.referral),
        contact_consent: v.contact_consent,
      });
      await onSaved();
    } catch (err) {
      setFailure(errorMessage(err, "Couldn't save your details. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold text-slate-900">About you</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="full_name" error={errors.full_name}>
            <input id="full_name" className={inputClass} autoComplete="name" value={v.full_name} onChange={(e) => set("full_name", e.target.value)} />
          </Field>
          <Field label="Your role" htmlFor="job_title" optional>
            <input id="job_title" className={inputClass} placeholder="e.g. Owner, Operations manager" autoComplete="organization-title" value={v.job_title ?? ""} onChange={(e) => set("job_title", e.target.value)} />
          </Field>
          <Field label="Phone number" htmlFor="phone" error={errors.phone} hint="Include your country code, e.g. +63 917 123 4567">
            <input id="phone" type="tel" className={inputClass} autoComplete="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="Best way to reach you" htmlFor="contact_method">
            <select id="contact_method" className={inputClass} value={v.contact_method} onChange={(e) => set("contact_method", e.target.value as Values["contact_method"])}>
              {CONTACT_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Email" htmlFor="email_readonly" hint="This is the email you verified.">
            <input id="email_readonly" className={inputClass} value={email} disabled />
          </Field>
          <Field label="Country" htmlFor="country" optional>
            <input id="country" className={inputClass} autoComplete="country-name" value={v.country ?? ""} onChange={(e) => set("country", e.target.value)} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold text-slate-900">About your business</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Business name" htmlFor="business_name" error={errors.business_name}>
            <input id="business_name" className={inputClass} autoComplete="organization" value={v.business_name} onChange={(e) => set("business_name", e.target.value)} />
          </Field>
          <Field label="Industry" htmlFor="industry" error={errors.industry}>
            <select id="industry" className={inputClass} value={v.industry} onChange={(e) => set("industry", e.target.value)}>
              <option value="">Choose one…</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Team size" htmlFor="team_size" optional>
            <select id="team_size" className={inputClass} value={v.team_size ?? ""} onChange={(e) => set("team_size", e.target.value)}>
              <option value="">Choose one…</option>
              {TEAM_SIZES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Website or social page" htmlFor="website" optional>
            <input id="website" className={inputClass} placeholder="yourbusiness.com" autoComplete="url" value={v.website ?? ""} onChange={(e) => set("website", e.target.value)} />
          </Field>
        </div>
        <Field label="What does your business do?" htmlFor="business_description" error={errors.business_description}>
          <textarea id="business_description" rows={4} maxLength={2000} className={inputClass} placeholder="Who are your customers, and what do you sell or provide?" value={v.business_description} onChange={(e) => set("business_description", e.target.value)} />
        </Field>
        <Field label="What would you like an AI assistant to help with?" htmlFor="goals" optional>
          <textarea id="goals" rows={3} maxLength={2000} className={inputClass} placeholder="e.g. answering customer questions, taking bookings, following up leads" value={v.goals ?? ""} onChange={(e) => set("goals", e.target.value)} />
        </Field>
        <Field label="How did you hear about this?" htmlFor="referral" optional>
          <input id="referral" className={inputClass} maxLength={200} value={v.referral ?? ""} onChange={(e) => set("referral", e.target.value)} />
        </Field>
      </fieldset>

      <div>
        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600" checked={v.contact_consent} onChange={(e) => set("contact_consent", e.target.checked)} />
          I agree to be contacted by email, phone or WhatsApp about my project. My details are only used to build my
          assistant and follow up with me.
        </label>
        {errors.contact_consent && <p className="mt-1 text-xs text-red-600">{errors.contact_consent}</p>}
      </div>

      {failure && <Alert>{failure}</Alert>}

      <button type="submit" disabled={saving} className={`${primaryButton} w-full`}>
        {saving && <Spinner className="h-4 w-4" />}
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
