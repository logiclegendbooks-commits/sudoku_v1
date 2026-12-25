import "server-only";
import { Resend } from "resend";
import { SITE_CONFIG } from "@/config/site";

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendTransactionalEmail(params: SendEmailParams): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || SITE_CONFIG.emailFromAddress;

  if (!apiKey) {
    // Only allow printing emails (codes/links) to the terminal in local development.
    // In production (or any non-development environment), fail loudly and never log codes/tokens.
    if (process.env.NODE_ENV !== "development") {
      throw new Error(
        "Email service is not configured: RESEND_API_KEY is missing in this environment."
      );
    }

    console.info(
      `[DEV EMAIL FALLBACK]\nFrom: ${from}\nTo: ${params.to}\nSubject: ${params.subject}\n${params.text}\n`
    );
    return;
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
  });

  if (error) {
    throw new Error(`Email delivery failed: ${error.message}`);
  }
}
