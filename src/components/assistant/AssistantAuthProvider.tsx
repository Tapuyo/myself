import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AuthContext, type AuthState } from "../../lib/assistantAuth";
import { errorMessage, fetchProfile, type Profile } from "../../lib/assistantData";
import { supabase } from "../../lib/supabase";

export function AssistantAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(!supabase);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileFor, setProfileFor] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    // getSession also finishes any sign-in carried in the URL (email link).
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    // Keep this callback synchronous: Supabase warns against awaiting its own
    // calls inside it. The profile loads in the effect below instead.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const loadProfile = useCallback(
    (id: string) =>
      fetchProfile(id)
        .then(
          (p) => {
            setProfile(p);
            setProfileError(null);
          },
          (err) => {
            setProfile(null);
            setProfileError(errorMessage(err, "Couldn't load your details."));
          },
        )
        .finally(() => setProfileFor(id)),
    [],
  );

  useEffect(() => {
    // Signed out: `value` below already reports no profile, nothing to reset.
    if (userId) void loadProfile(userId);
  }, [userId, loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const value: AuthState = {
    configured: Boolean(supabase),
    loading: !sessionLoaded || (userId !== null && profileFor !== userId),
    session,
    user: session?.user ?? null,
    profile: profileFor === userId ? profile : null,
    profileError,
    refreshProfile,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
