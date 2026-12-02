import "server-only";
import { cache } from "react";
import { createSessionClient } from "@/lib/supabase/clients";
import { supabaseSettings } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

export type StaffRole = Database["public"]["Enums"]["staff_role"];
export type StaffContext = {
  userId: string;
  email: string | undefined;
  displayName: string;
  role: StaffRole;
};

export class AuthorizationError extends Error {
  constructor() {
    super("Not authorized");
    this.name = "AuthorizationError";
  }
}

/**
 * The signed-in staff member, or null. `auth.getUser()` validates the session with the
 * Supabase Auth server (cookies alone are not trusted), and the role is read from the
 * staff_profiles row on every request, so deactivation and role changes apply at once.
 */
export const getStaffContext = cache(async (): Promise<StaffContext | null> => {
  if (!supabaseSettings()) return null;
  const supabase = await createSessionClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  const { data: profile } = await supabase
    .from("staff_profiles")
    .select("role, active, display_name")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile?.active) return null;
  return {
    userId: user.id,
    email: user.email,
    displayName: profile.display_name,
    role: profile.role,
  };
});

/** Server-side authorization for every protected operation; UI checks are only hints. */
export async function requireStaff(...roles: StaffRole[]): Promise<StaffContext> {
  const staff = await getStaffContext();
  if (!staff || (roles.length > 0 && !roles.includes(staff.role)))
    throw new AuthorizationError();
  return staff;
}
