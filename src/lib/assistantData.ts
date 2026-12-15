import { supabase } from "./supabase";

export const PROJECT_STATUSES = [
  "draft",
  "submitted",
  "in_progress",
  "recording_ready",
  "changes_requested",
  "approved",
  "payment_requested",
  "paid",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  in_progress: "In progress",
  recording_ready: "Recording ready",
  changes_requested: "Changes requested",
  approved: "Approved",
  payment_requested: "Payment requested",
  paid: "Paid",
};

export const STATUS_STYLE: Record<ProjectStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  submitted: "bg-blue-50 text-blue-700",
  in_progress: "bg-amber-50 text-amber-700",
  recording_ready: "bg-violet-50 text-violet-700",
  changes_requested: "bg-orange-50 text-orange-700",
  approved: "bg-emerald-50 text-emerald-700",
  payment_requested: "bg-sky-50 text-sky-700",
  paid: "bg-emerald-100 text-emerald-800",
};

export const CONTACT_METHODS = [
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone call" },
  { value: "whatsapp", label: "WhatsApp" },
] as const;

export const TEAM_SIZES = [
  { value: "1", label: "Just me" },
  { value: "2-10", label: "2–10 people" },
  { value: "11-50", label: "11–50 people" },
  { value: "51-200", label: "51–200 people" },
  { value: "200+", label: "More than 200" },
] as const;

export const INDUSTRIES = [
  "Retail & e-commerce",
  "Food & hospitality",
  "Healthcare & clinics",
  "Real estate",
  "Professional services",
  "Construction & trades",
  "Education & training",
  "Logistics & transport",
  "Beauty & wellness",
  "Travel & tourism",
  "Other",
];

export interface Profile {
  user_id: string;
  email: string;
  full_name: string;
  phone: string;
  contact_method: "email" | "phone" | "whatsapp";
  country: string | null;
  timezone: string | null;
  business_name: string;
  industry: string;
  job_title: string | null;
  team_size: string | null;
  website: string | null;
  business_description: string;
  goals: string | null;
  referral: string | null;
  contact_consent: boolean;
  created_at: string;
  updated_at: string;
}

export type ProfileInput = Omit<Profile, "created_at" | "updated_at">;

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  submitted_at: string | null;
  /** Workflow designer data; raw JSON, parse with parseWorkflow / parseRequirements. */
  workflow?: unknown;
  requirements?: unknown;
  created_at: string;
  updated_at: string;
}

export function db() {
  if (!supabase) throw new Error("Accounts aren't set up on this site yet.");
  return supabase;
}

/** Supabase returns plain objects with a `message`, not Error instances. */
export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string" && err.message) {
    return err.message;
  }
  return fallback;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await db().from("assistant_profiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function saveProfile(input: ProfileInput): Promise<void> {
  const { error } = await db().from("assistant_profiles").upsert(input, { onConflict: "user_id" });
  if (error) throw error;
}

export async function listProjects(): Promise<Project[]> {
  const { data, error } = await db()
    .from("assistant_projects")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data as Project[];
}

export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await db().from("assistant_projects").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as Project | null;
}

export async function createProject(userId: string, name: string, description: string): Promise<Project> {
  const { data, error } = await db()
    .from("assistant_projects")
    .insert({ user_id: userId, name, description: description || null })
    .select("*")
    .single();
  if (error) throw error;
  return data as Project;
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await db().from("assistant_projects").delete().eq("id", id);
  if (error) throw error;
}
