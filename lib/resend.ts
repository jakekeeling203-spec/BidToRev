import { Resend } from "resend";

export function isResendConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Email isn't configured yet. Add RESEND_API_KEY.");
  }
  return new Resend(apiKey);
}

export const REMINDER_FROM_ADDRESS = "BidToRev <onboarding@resend.dev>";
