import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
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
import { useAssistantAuth } from "../../lib/assistantAuth";
import { errorMessage } from "../../lib/assistantData";
import { supabase } from "../../lib/supabase";

export default function LoginPage() {
  const { configured, loading, user } = useAssistantAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/assistant/dashboard";
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  if (!configured) {
    return (
      <AuthCard title="Log in">
        <NotConfigured />
      </AuthCard>
    );
  }
  if (loading) return <PageSpinner />;
  // RequireAccount sends anyone who hasn't finished sign-up back to it.
  if (user) return <Navigate to={from} replace />;

  async function login(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) {
      setError(
        err.message === "Invalid login credentials"
          ? "That email and password don't match. If you never finished signing up, start again from Create account."
          : errorMessage(err),
      );
      return;
    }
    navigate(from, { replace: true });
  }

  async function sendReset(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/assistant/reset-password`,
    });
    setBusy(false);
    if (err) return setError(errorMessage(err, "Couldn't send the reset email. Please try again."));
    setResetSent(true);
  }

  if (mode === "forgot") {
    return (
      <AuthCard title="Reset your password" subtitle="Enter your email and I'll send you a link to choose a new password.">
        {resetSent ? (
          <Alert tone="success">If an account exists for {email.trim()}, a reset link is on its way. Check your inbox.</Alert>
        ) : (
          <form onSubmit={sendReset} className="space-y-5">
            <Field label="Email" htmlFor="email">
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </Field>
            {error && <Alert>{error}</Alert>}
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              {busy && <Spinner className="h-4 w-4" />}
              Send reset link
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setResetSent(false);
            setError(null);
          }}
          className="mt-5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          ← Back to log in
        </button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Log in" subtitle="Welcome back. Log in to see your projects.">
      <form onSubmit={login} className="space-y-5">
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <div className="text-right">
          <button
            type="button"
            onClick={() => {
              setMode("forgot");
              setError(null);
            }}
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Forgot password?
          </button>
        </div>
        {error && <Alert>{error}</Alert>}
        <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
          {busy && <Spinner className="h-4 w-4" />}
          Log in
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-600">
        New here?{" "}
        <Link to="/assistant/signup" className="font-semibold text-blue-600 hover:text-blue-700">
          Create account
        </Link>
      </p>
    </AuthCard>
  );
}
