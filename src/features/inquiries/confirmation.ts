import "server-only";
import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env/server";
import { getPublicEnv } from "@/lib/env/public";
import type { ConfirmedInquiry } from "./contracts";
import {
  createReceiptToken,
  readReceiptToken,
  RECEIPT_COOKIE,
  RECEIPT_MAX_AGE_SECONDS,
} from "./receipt";

/**
 * Records a committed quote submission in a signed, httpOnly cookie scoped to the quote
 * pages. It holds only the reference and time; refreshing the confirmation page keeps
 * working for an hour, and nothing in the URL can create or alter it.
 */
export async function rememberReceipt(receipt: ConfirmedInquiry) {
  const secret = getServerEnv().INTAKE_SECRET;
  if (!secret) return;
  (await cookies()).set(RECEIPT_COOKIE, createReceiptToken(secret, receipt), {
    httpOnly: true,
    sameSite: "strict",
    secure: getPublicEnv().NEXT_PUBLIC_SITE_URL?.startsWith("https://") ?? false,
    path: "/request-a-quote",
    maxAge: RECEIPT_MAX_AGE_SECONDS,
  });
}

/** Query parameters are never proof of a submission. */
export async function confirmedInquiry(): Promise<ConfirmedInquiry | null> {
  const secret = getServerEnv().INTAKE_SECRET;
  if (!secret) return null;
  return readReceiptToken(secret, (await cookies()).get(RECEIPT_COOKIE)?.value);
}
