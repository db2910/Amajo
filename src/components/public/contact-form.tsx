"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Send } from "lucide-react";
import { contactSchema, type ContactInput } from "@/features/inquiries/schemas";
import { submitContact } from "@/features/inquiries/actions";
import { submissionMessages } from "@/features/inquiries/messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ErrorSummary } from "@/components/ui/field";
import {
  checkboxClass,
  DeliveryNotice,
  HoneypotField,
  InquiryField,
  useInquiryReady,
} from "./inquiry-controls";

const fields = [
  "fullName",
  "email",
  "phone",
  "subject",
  "message",
  "privacyConsent",
] as const;
const empty: ContactInput = {
  fullName: "",
  email: "",
  phone: "",
  subject: "",
  message: "",
  privacyConsent: false,
};

export function ContactForm() {
  const ready = useInquiryReady();
  const {
    register,
    handleSubmit,
    setFocus,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    shouldFocusError: false,
    defaultValues: empty,
  });
  const [sendError, setSendError] = useState("");
  const [sentReference, setSentReference] = useState("");
  const idempotencyKey = useRef("");
  const honeypot = useRef<HTMLInputElement>(null);
  const summary = Object.entries(errors).map(([key, value]) => ({
    id: `contact-${key}`,
    message: value.message ?? "Check this field.",
  }));

  const onValid = async (data: ContactInput) => {
    setSendError("");
    setSentReference("");
    idempotencyKey.current ||= crypto.randomUUID();
    const result = await submitContact(data, {
      idempotencyKey: idempotencyKey.current,
      website: honeypot.current?.value ?? "",
    }).catch(() => null);
    if (!result) {
      // Network failure: nothing confirmed. Entries stay; a retry reuses the same key.
      setSendError(submissionMessages.error);
      return;
    }
    if (result.success) {
      // Only after the server confirmed the message was stored.
      setSentReference(result.reference);
      idempotencyKey.current = "";
      reset(empty);
      return;
    }
    if (result.status === "conflict") idempotencyKey.current = "";
    const known = fields.filter((key) => result.fieldErrors[key]?.length);
    for (const key of known)
      setError(key, { message: result.fieldErrors[key][0] });
    setSendError(result.formError);
    if (known[0]) setFocus(known[0] as FieldPath<ContactInput>);
  };

  return (
    <form
      onChange={() => setSendError("")}
      noValidate
      onSubmit={(event) =>
        handleSubmit(onValid, (invalid) => {
          const first = fields.find((key) => invalid[key]);
          if (first) setFocus(first);
        })(event)
      }
      className="space-y-6"
      aria-label="Contact AMAJO"
    >
      <fieldset disabled={!ready} className="min-w-0 space-y-6">
        <legend className="sr-only">Contact details</legend>
        <DeliveryNotice />
        <ErrorSummary errors={summary} />
        <div className="grid gap-6 sm:grid-cols-2">
          <InquiryField
            id="contact-fullName"
            label="Full name (required)"
            error={errors.fullName?.message}
          >
            {(a) => (
              <Input
                {...register("fullName")}
                {...a}
                autoComplete="name"
                maxLength={100}
              />
            )}
          </InquiryField>
          <InquiryField
            id="contact-email"
            label="Email (required)"
            error={errors.email?.message}
          >
            {(a) => (
              <Input
                {...register("email")}
                {...a}
                type="email"
                autoComplete="email"
                maxLength={254}
              />
            )}
          </InquiryField>
        </div>
        <InquiryField
          id="contact-phone"
          label="Phone (optional)"
          description="Include the country code."
          error={errors.phone?.message}
        >
          {(a) => (
            <Input
              {...register("phone")}
              {...a}
              type="tel"
              autoComplete="tel"
              maxLength={40}
            />
          )}
        </InquiryField>
        <InquiryField
          id="contact-subject"
          label="Subject (required)"
          error={errors.subject?.message}
        >
          {(a) => <Input {...register("subject")} {...a} maxLength={160} />}
        </InquiryField>
        <InquiryField
          id="contact-message"
          label="Message (required)"
          description="Please leave out passport, payment and medical details."
          error={errors.message?.message}
        >
          {(a) => (
            <Textarea
              {...register("message")}
              {...a}
              rows={5}
              maxLength={3000}
            />
          )}
        </InquiryField>
        <div>
          <label
            className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm"
            htmlFor="contact-privacyConsent"
          >
            <input
              id="contact-privacyConsent"
              type="checkbox"
              className={checkboxClass}
              {...register("privacyConsent")}
              aria-invalid={Boolean(errors.privacyConsent)}
              aria-describedby={
                errors.privacyConsent
                  ? "contact-privacyConsent-error"
                  : undefined
              }
            />
            <span>
              I consent to AMAJO storing my details to reply to my message.
              Read the{" "}
              <Link href="/privacy" className="text-primary underline">
                draft privacy notice
              </Link>
              .
            </span>
          </label>
          {errors.privacyConsent && (
            <p
              id="contact-privacyConsent-error"
              className="text-sm text-destructive"
            >
              {errors.privacyConsent.message}
            </p>
          )}
        </div>
        <HoneypotField inputRef={honeypot} id="contact-website" />
        <Button type="submit" disabled={isSubmitting}>
          <Send aria-hidden="true" />
          {isSubmitting ? "Sending…" : "Send message"}
        </Button>
        <p role="alert" className="text-sm font-medium text-destructive empty:hidden">
          {sendError}
        </p>
        <div role="status">
          {sentReference && (
            <p className="flex items-start gap-3 rounded-lg border border-sage/30 bg-sage/5 p-4 text-sm">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-sage" />
              <span>
                Thank you — your message has been received and saved.
                Reference: <strong>{sentReference}</strong>
              </span>
            </p>
          )}
        </div>
        <div hidden={ready}>
          <p>Enable JavaScript to send a message.</p>
        </div>
      </fieldset>
    </form>
  );
}
