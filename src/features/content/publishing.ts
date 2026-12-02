"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSessionClient } from "@/lib/supabase/clients";
import { AuthorizationError, requireStaff } from "@/features/auth/staff";

// Publication entry points for editors and administrators (CMS screens arrive in Phase 7).
// The database validates references and builds the immutable snapshot transactionally.
const target = z.object({
  type: z.enum([
    "destination",
    "experience",
    "attraction",
    "tour",
    "service",
    "page",
    "site_settings",
    "homepage",
    "testimonial",
    "team_member",
  ]),
  id: z.uuid(),
  archive: z.boolean().optional(),
});
type Result = { success: true } | { success: false; error: string };

function failure(error: unknown): Result {
  if (error instanceof AuthorizationError)
    return { success: false, error: "You are not allowed to publish content." };
  const message = (error as { message?: string })?.message ?? "";
  // Validation messages are written by our own publish function and contain no data.
  return {
    success: false,
    error: message.startsWith("publish_validation: ")
      ? message.slice("publish_validation: ".length)
      : "The content could not be published.",
  };
}

async function run(rpc: "publish_content" | "unpublish_content", input: unknown): Promise<Result> {
  try {
    await requireStaff("administrator", "editor");
    const parsed = target.safeParse(input);
    if (!parsed.success) return { success: false, error: "Unknown content." };
    const supabase = await createSessionClient();
    const { error } =
      rpc === "publish_content"
        ? await supabase.rpc("publish_content", {
            p_entity_type: parsed.data.type,
            p_entity_id: parsed.data.id,
          })
        : await supabase.rpc("unpublish_content", {
            p_entity_type: parsed.data.type,
            p_entity_id: parsed.data.id,
            p_archive: parsed.data.archive ?? false,
          });
    if (error) return failure(error);
    // Only after the transaction committed: regenerate every public page on next visit.
    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    return failure(error);
  }
}

export async function publishContent(input: unknown) {
  return run("publish_content", input);
}
export async function unpublishContent(input: unknown) {
  return run("unpublish_content", input);
}
