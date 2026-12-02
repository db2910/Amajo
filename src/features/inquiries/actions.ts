"use server";
import type { SubmissionResult } from "./contracts";
import { processSubmission } from "./submission";
import { intakeDeps } from "./intake-store";
import { rememberReceipt } from "./confirmation";

// Server Actions: Next.js rejects cross-origin calls (Origin vs Host). Every argument is
// treated as untrusted and revalidated before the transactional intake function runs.
export async function submitQuote(
  input: unknown,
  meta: unknown,
): Promise<SubmissionResult> {
  const result = await processSubmission("quote", input, meta, await intakeDeps());
  if (result.success)
    await rememberReceipt({ reference: result.reference, acceptedAt: result.acceptedAt });
  return result;
}

export async function submitContact(
  input: unknown,
  meta: unknown,
): Promise<SubmissionResult> {
  return processSubmission("contact", input, meta, await intakeDeps());
}
