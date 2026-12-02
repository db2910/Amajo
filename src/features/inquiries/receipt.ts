import { createHmac, timingSafeEqual } from "node:crypto";
import type { ConfirmedInquiry } from "./contracts";

export const RECEIPT_COOKIE = "amajo_quote_receipt";
export const RECEIPT_MAX_AGE_SECONDS = 60 * 60;

const sign = (secret: string, body: string) =>
  createHmac("sha256", secret).update(`amajo-receipt:${body}`).digest("base64url");

/** Signed receipt token: contains only the reference and time, never personal details. */
export function createReceiptToken(
  secret: string,
  receipt: ConfirmedInquiry,
  now = Date.now(),
): string {
  const body = Buffer.from(
    JSON.stringify({
      r: receipt.reference,
      a: receipt.acceptedAt,
      e: Math.floor(now / 1000) + RECEIPT_MAX_AGE_SECONDS,
    }),
  ).toString("base64url");
  return `${body}.${sign(secret, body)}`;
}

export function readReceiptToken(
  secret: string,
  token: string | undefined,
  now = Date.now(),
): ConfirmedInquiry | null {
  if (!token || token.length > 512) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(secret, body));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const value = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (
      typeof value?.r !== "string" ||
      !/^AMJ-Q-[A-Z2-9]{10}$/.test(value.r) ||
      typeof value.a !== "string" ||
      typeof value.e !== "number" ||
      value.e * 1000 <= now
    )
      return null;
    return { reference: value.r, acceptedAt: value.a };
  } catch {
    return null;
  }
}
