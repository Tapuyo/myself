import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { hasPassword, useAssistantAuth } from "../../lib/assistantAuth";
import { Alert, AuthCard, NotConfigured, PageSpinner } from "./ui";

/** Shows its children only to a signed-in client who has finished sign-up. */
export function RequireAccount({ children }: { children: ReactNode }) {
  const { configured, loading, user, profile, profileError } = useAssistantAuth();
  const location = useLocation();

  if (!configured) {
    return (
      <AuthCard title="Your dashboard">
        <NotConfigured />
      </AuthCard>
    );
  }
  if (loading) return <PageSpinner />;
  if (!user) return <Navigate to="/assistant/login" replace state={{ from: location.pathname }} />;
  if (profileError) {
    return (
      <AuthCard title="Your dashboard">
        <Alert>{profileError} Please refresh the page.</Alert>
      </AuthCard>
    );
  }
  if (!hasPassword(user) || !profile) return <Navigate to="/assistant/signup" replace />;
  return <>{children}</>;
}
