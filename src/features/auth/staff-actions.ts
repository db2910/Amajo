"use server";
import { z } from "zod";
import { createAdminClient, createSessionClient } from "@/lib/supabase/clients";
import { getPublicEnv } from "@/lib/env/public";
import { AuthorizationError, requireStaff } from "./staff";

// Administrator-only staff management. Phase 6 provides the screens that call these.
type Result = { success: true } | { success: false; error: string };

const inviteSchema = z.object({
  email: z.email().max(254),
  displayName: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((v) => !/[<>\u0000-\u001f]/.test(v)),
  role: z.enum(["administrator", "editor", "agent"]),
});

async function guarded(run: () => Promise<Result>): Promise<Result> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AuthorizationError)
      return { success: false, error: "You are not allowed to manage staff." };
    return { success: false, error: "The change could not be saved." };
  }
}

/** Sends a Supabase invitation and creates the matching staff profile. */
export async function inviteStaff(input: unknown): Promise<Result> {
  return guarded(async () => {
    const admin = await requireStaff("administrator");
    const parsed = inviteSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: "Check the invitation details." };
    const site = getPublicEnv().NEXT_PUBLIC_SITE_URL;
    const service = createAdminClient();
    const { data, error } = await service.auth.admin.inviteUserByEmail(parsed.data.email, {
      redirectTo: site ? `${site}/admin` : undefined,
    });
    if (error || !data.user)
      return { success: false, error: "The invitation could not be sent." };
    const { error: profileError } = await service.from("staff_profiles").insert({
      user_id: data.user.id,
      display_name: parsed.data.displayName,
      role: parsed.data.role,
      invited_by: admin.userId,
    });
    if (profileError) {
      // Do not leave an invited account without a matching profile.
      await service.auth.admin.deleteUser(data.user.id);
      return { success: false, error: "The staff profile could not be created." };
    }
    return { success: true };
  });
}

/** Changes a role or deactivates access. The database re-checks the caller is an administrator. */
export async function setStaffAccess(input: unknown): Promise<Result> {
  return guarded(async () => {
    await requireStaff("administrator");
    const parsed = z
      .object({
        userId: z.uuid(),
        role: z.enum(["administrator", "editor", "agent"]),
        active: z.boolean(),
      })
      .safeParse(input);
    if (!parsed.success) return { success: false, error: "Check the requested change." };
    const { error } = await (await createSessionClient()).rpc("set_staff_access", {
      p_user_id: parsed.data.userId,
      p_role: parsed.data.role,
      p_active: parsed.data.active,
    });
    return error
      ? { success: false, error: "The change could not be saved. At least one active administrator is required." }
      : { success: true };
  });
}
