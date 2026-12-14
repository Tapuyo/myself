import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext } from "react";
import type { Profile } from "./assistantData";

export interface AuthState {
  /** False when the VITE_SUPABASE_* variables are missing. */
  configured: boolean;
  /** True until the session (and, when signed in, the profile) has loaded. */
  loading: boolean;
  session: Session | null;
  user: User | null;
  /** Null until the client has filled in their details. */
  profile: Profile | null;
  profileError: string | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAssistantAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAssistantAuth must be used inside AssistantAuthProvider");
  return ctx;
}

/** Set once the client has chosen a password (sign-up starts with an email code). */
export function hasPassword(user: User | null): boolean {
  return Boolean(user?.user_metadata?.password_set);
}

/** Reads an error Supabase put in the URL after an expired or reused email link. */
export function linkErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, "") || window.location.search);
  return params.get("error_description")?.replace(/\+/g, " ") ?? null;
}
