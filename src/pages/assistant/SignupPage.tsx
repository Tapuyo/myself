import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { DetailsForm } from "../../components/assistant/DetailsForm";
import {
  Alert,
  AuthCard,
  Field,
  inputClass,
  NotConfigured,
  PageSpinner,
  PasswordInput,
  primaryButton,
  Spinner,
} from "../../components/assistant/ui";
import { hasPassword, linkErrorFromUrl, useAssistantAuth } from "../../lib/assistantAuth";
import { errorMessage } from "../../lib/assistantData";
import { supabase } from "../../lib/supabase";

const STEPS = ["Your account", "Your details"];

/** Sign-up: email and password, then personal and business details.
 *  Email verification is optional: with Supabase's "Confirm email" off the
 *  client is signed in at once; with it on they confirm by link first. */
export default function SignupPage() {
  const { configured, loading, user, profile, profileError, refreshProfile } = useAssistantAuth();
  const navigate = useNavigate();

  if (!configured) {
    return (
      <AuthCard title="Create your account">
        <NotConfigured />
      </AuthCard>
    );
  }
  if (loading) return <PageSpinner />;
  if (!user) return <AccountStep />;
  // Only for accounts made before passwords were set at sign-up.
  if (!hasPassword(user)) return <PasswordStep email={user.email ?? ""} />;
  if (profileError) {
    return (
      <AuthCard title="Your details">
        <Alert>{profileError} Please refresh the page.</Alert>
      </AuthCard>
    );
  }
  if (profile) return <Navigate to="/assistant/dashboard" replace />;

  return (
    <AuthCard
      wide
      title="Tell me about you and your business"
      subtitle="This helps me understand who I'm building for, and how to follow up with you once your assistant is ready."
      above={<Progress current={1} />}
    >
      <DetailsForm
        userId={user.id}
        email={user.email ?? ""}
        initial={null}
        submitLabel="Finish and go to my dashboard"
        onSaved={async () => {
          await refreshProfile();
          navigate("/assistant/dashboard", { replace: true });
        }}
      />
    </AuthCard>
  );
}

function Progress({ current }: { current: number }) {
  return (
    <ol className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
      {STEPS.map((s, i) => (
        <li key={s} className={i === current ? "text-blue-700" : i < current ? "text-slate-500" : "text-slate-400"}>
          <span className="mr-1">{i < current ? "✓" : `${i + 1}.`}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

function AccountStep() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(() => linkErrorFromUrl());
  const [confirmSentTo, setConfirmSentTo] = useState<string | null>(null);
  const [exists, setExists] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setExists(false);
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    if (password !== confirm) return setError("The two passwords don't match.");
    const address = email.trim().toLowerCase();
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.auth.signUp({
      email: address,
      password,
      options: { data: { password_set: true }, emailRedirectTo: `${window.location.origin}/assistant/signup` },
    });
    setBusy(false);
    if (err) {
      if (/already registered|already exists/i.test(err.message)) {
        setExists(true);
        return setError("There's already an account with this email.");
      }
      return setError(errorMessage(err, "Couldn't create your account. Please try again."));
    }
    // With "Confirm email" on, Supabase returns no session until the link is
    // clicked. A user with no identities means the email is already taken.
    if (!data.session) {
      if (data.user && data.user.identities?.length === 0) {
        setExists(true);
        return setError("There's already an account with this email.");
      }
      setConfirmSentTo(address);
    }
    // With a session, SignupPage moves on to the details step by itself.
  }

  if (confirmSentTo) {
    return (
      <AuthCard title="Confirm your email" above={<Progress current={0} />}>
        <Alert tone="success">
          I sent a confirmation link to {confirmSentTo}. Click it to continue setting up your account.
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Use the email you'd like me to contact you on."
      above={<Progress current={0} />}
    >
      <form onSubmit={submit} className="space-y-5">
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </Field>
        {error && (
          <Alert>
            {error}{" "}
            {exists && (
              <Link to="/assistant/login" className="font-semibold underline">
                Log in instead
              </Link>
            )}
          </Alert>
        )}
        <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
          {busy && <Spinner className="h-4 w-4" />}
          Create account and continue
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link to="/assistant/login" className="font-semibold text-blue-600 hover:text-blue-700">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}

export function PasswordStep({ email, recovering }: { email: string; recovering?: boolean }) {
  const { signOut } = useAssistantAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password, data: { password_set: true } });
    setBusy(false);
    if (err) return setError(errorMessage(err, "Couldn't save your password. Please try again."));
    if (recovering) navigate("/assistant/dashboard", { replace: true });
    // Otherwise the updated session moves SignupPage on to the details step.
  }

  return (
    <AuthCard
      title={recovering ? "Choose a new password" : "Set a password"}
      subtitle={
        <>
          For <strong className="text-slate-900">{email}</strong>. You'll use it to log in to your dashboard.
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
          {busy && <Spinner className="h-4 w-4" />}
          {recovering ? "Save new password" : "Save password and continue"}
        </button>
      </form>
      {!recovering && (
        <button type="button" onClick={() => void signOut()} className="mt-5 text-sm font-medium text-slate-600 hover:text-slate-900">
          Not you? Start again with a different email
        </button>
      )}
    </AuthCard>
  );
}
