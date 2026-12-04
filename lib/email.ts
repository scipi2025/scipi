import { mkdir, writeFile } from 'fs/promises';
import path from 'path';

/**
 * Transactional e-mails, sent through the Resend REST API (server only).
 *
 * Env: RESEND_API_KEY
 *      EMAIL_FROM                 (default "SCIPI <noreply@scipi.ro>"; the domain must be verified in Resend)
 *      EMAIL_REPLY_TO             (default secretariat.scipi@gmail.com)
 *      ADMIN_NOTIFICATION_EMAILS  (comma-separated; who is told about new registrations)
 *
 * Without RESEND_API_KEY nothing is sent: in development each message is written to
 * storage/dev-emails/ instead, in production an error is logged. See docs/emails-resend.md.
 */
const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_FROM = 'SCIPI <noreply@scipi.ro>';
const DEFAULT_REPLY_TO = 'secretariat.scipi@gmail.com';
const DEFAULT_ADMIN_NOTIFICATION_EMAILS = 'secretariat.scipi@gmail.com';
const REQUEST_TIMEOUT_MS = 15_000;

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string | string[];
}

export interface SendEmailResult {
  ok: boolean;
  /** true when the message was not handed to Resend (no API key) */
  skipped?: boolean;
  /** Resend message id */
  id?: string;
}

function list(value: string | string[] | undefined | null): string[] {
  const items = Array.isArray(value) ? value : (value ?? '').split(',');
  return items.map((item) => item.trim()).filter(Boolean);
}

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

/** Addresses notified about new platform registrations. */
export function adminNotificationEmails(): string[] {
  const configured = list(process.env.ADMIN_NOTIFICATION_EMAILS);
  return configured.length > 0 ? configured : list(DEFAULT_ADMIN_NOTIFICATION_EMAILS);
}

/** Sends one e-mail. Never throws: failures are logged and reported as { ok: false }. */
export async function sendEmail(message: EmailMessage): Promise<SendEmailResult> {
  let to: string[] = [];

  try {
    to = list(message.to);
    const replyTo = list(message.replyTo ?? (process.env.EMAIL_REPLY_TO?.trim() || DEFAULT_REPLY_TO));
    const from = process.env.EMAIL_FROM?.trim() || DEFAULT_FROM;

    if (to.length === 0) {
      console.error(`[email] "${message.subject}" has no recipient, not sent`);
      return { ok: false };
    }

    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      if (process.env.NODE_ENV === 'production') {
        console.error(`[email] RESEND_API_KEY is not set: "${message.subject}" to ${to.join(', ')} was not sent`);
        return { ok: false, skipped: true };
      }
      return await writeDevEmail({ ...message, to, replyTo }, from);
    }

    const body = JSON.stringify({
      from,
      to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(replyTo.length > 0 && { reply_to: replyTo }),
    });

    let response = await postToResend(apiKey, body);
    // Resend allows a few requests per second: wait a moment and retry once when rate limited
    if (response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 1100));
      response = await postToResend(apiKey, body);
    }

    const data = (await response.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!response.ok) {
      console.error(
        `[email] Resend error ${response.status} for "${message.subject}" to ${to.join(', ')}: ${
          data?.message ?? response.statusText
        }`
      );
      return { ok: false };
    }

    return { ok: true, id: data?.id };
  } catch (error) {
    console.error(
      `[email] "${message.subject}" to ${to.join(', ')} could not be sent:`,
      error instanceof Error ? error.message : error
    );
    return { ok: false };
  }
}

function postToResend(apiKey: string, body: string) {
  return fetch(RESEND_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

/** Development without RESEND_API_KEY: save the message as an HTML file that can be opened in a browser. */
async function writeDevEmail(
  message: EmailMessage & { to: string[]; replyTo: string[] },
  from: string
): Promise<SendEmailResult> {
  const dir = path.join(/* turbopackIgnore: true */ process.cwd(), 'storage', 'dev-emails');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const slug =
    message.subject
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'email';
  const file = path.join(dir, `${timestamp}-${slug}.html`);

  // Headers and the plain-text version go in a comment at the top ("-->" would end the comment early)
  const comment = [
    `From: ${from}`,
    `To: ${message.to.join(', ')}`,
    `Reply-To: ${message.replyTo.join(', ')}`,
    `Subject: ${message.subject}`,
    '',
    message.text,
  ]
    .join('\n')
    .replace(/--!?>/g, '- ->');

  await mkdir(dir, { recursive: true });
  await writeFile(file, `<!--\n${comment}\n-->\n${message.html}`, 'utf8');
  console.log(`[email] (dev, not sent) to ${message.to.join(', ')} | "${message.subject}" | ${file}`);
  return { ok: true, skipped: true };
}
