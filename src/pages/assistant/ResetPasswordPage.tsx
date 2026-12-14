import { Link } from "react-router-dom";
import { Alert, AuthCard, NotConfigured, PageSpinner } from "../../components/assistant/ui";
import { linkErrorFromUrl, useAssistantAuth } from "../../lib/assistantAuth";
import { PasswordStep } from "./SignupPage";

/** Landing spot for the reset link: the link signs the client in, then they pick a new password. */
export default function ResetPasswordPage() {
  const { configured, loading, user } = useAssistantAuth();

  if (!configured) {
    return (
      <AuthCard title="Reset your password">
        <NotConfigured />
      </AuthCard>
    );
  }
  if (loading) return <PageSpinner />;
  if (!user) {
    const linkError = linkErrorFromUrl();
    return (
      <AuthCard title="Reset your password">
        <Alert>{linkError ?? "This reset link has expired or was already used."}</Alert>
        <Link to="/assistant/login" className="mt-5 inline-block text-sm font-semibold text-blue-600 hover:text-blue-700">
          Request a new link
        </Link>
      </AuthCard>
    );
  }
  return <PasswordStep email={user.email ?? ""} recovering />;
}
