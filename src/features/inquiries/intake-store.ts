import "server-only";
import { headers } from "next/headers";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/clients";
import { supabaseSettings } from "@/lib/supabase/config";
import { getServerEnv } from "@/lib/env/server";
import { catalog } from "@/features/catalog/repository";
import { publicContent } from "@/features/content/repository";
import type { IntakeDeps, IntakeStore } from "./submission";

const storeResult = z.object({
  status: z.enum(["accepted", "replayed", "conflict", "rate_limited", "invalid"]),
  reference: z.string().optional(),
  acceptedAt: z.string().optional(),
  field: z.string().optional(),
});

/** Calls the transactional intake functions, which only the server's secret key may execute. */
const supabaseIntakeStore: IntakeStore = async (kind, args) => {
  const { data, error } = await createAdminClient().rpc(
    kind === "quote" ? "intake_submit_quote" : "intake_submit_contact",
    {
      p_payload: args.payload as never,
      p_idempotency_key: args.idempotencyKey,
      p_request_hash: args.requestHash,
      p_fingerprint: args.fingerprint,
      p_consent_version: args.consentVersion,
    },
  );
  // Database details and submitted values never leave this function.
  if (error) throw new Error("Inquiry storage failed");
  return storeResult.parse(data);
};

/** First hop of the forwarding chain, as set by the hosting proxy; "unknown" otherwise. */
async function clientAddress() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || h.get("x-real-ip") || "unknown").slice(0, 100);
}

export async function intakeDeps(): Promise<IntakeDeps> {
  const env = getServerEnv();
  const configured = Boolean(supabaseSettings() && env.SUPABASE_SERVICE_ROLE_KEY && env.INTAKE_SECRET);
  return {
    store: configured ? supabaseIntakeStore : undefined,
    secret: env.INTAKE_SECRET,
    clientAddress: await clientAddress(),
    lookup: { tour: catalog.tour, service: publicContent.service },
  };
}
