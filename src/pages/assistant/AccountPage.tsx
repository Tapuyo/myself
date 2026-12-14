import { useState } from "react";
import { DashboardShell } from "../../components/assistant/DashboardShell";
import { DetailsForm } from "../../components/assistant/DetailsForm";
import { RequireAccount } from "../../components/assistant/RequireAccount";
import { Alert } from "../../components/assistant/ui";
import { useAssistantAuth } from "../../lib/assistantAuth";

export default function AccountPage() {
  return (
    <RequireAccount>
      <DashboardShell>
        <Account />
      </DashboardShell>
    </RequireAccount>
  );
}

function Account() {
  const { user, profile, refreshProfile } = useAssistantAuth();
  const [saved, setSaved] = useState(false);
  if (!user || !profile) return null;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-900">My details</h1>
      <p className="mt-1 text-slate-600">Keep these up to date so I can reach you about your projects.</p>
      {saved && (
        <div className="mt-4">
          <Alert tone="success">Your details are saved.</Alert>
        </div>
      )}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <DetailsForm
          userId={user.id}
          email={user.email ?? profile.email}
          initial={profile}
          submitLabel="Save changes"
          onSaved={async () => {
            await refreshProfile();
            setSaved(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    </div>
  );
}
