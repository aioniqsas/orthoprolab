import {
  TransportUnavailableError,
  type MailTransport,
  type OutgoingMail,
} from './mail-transport.js';

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_MS = 15_000;

/** `"Name <a@b.co>"` or a bare address → Brevo's `{ name?, email }`. */
export function parseSender(from: string): { name?: string; email: string } {
  const match = /^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/.exec(from);
  if (!match) return { email: from.trim() };
  const name = match[1]?.trim();
  return name ? { name, email: match[2].trim() } : { email: match[2].trim() };
}

/**
 * Brevo transactional email over HTTPS (port 443), which hosts that block SMTP
 * (Railway among them) still allow.
 */
export class BrevoMailTransport implements MailTransport {
  readonly name = 'brevo';

  constructor(
    private readonly apiKey: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async send(mail: OutgoingMail): Promise<{ via: string }> {
    let res: Response;
    try {
      res = await this.fetchFn(BREVO_URL, {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: parseSender(mail.from),
          to: mail.to.map((email) => ({ email })),
          subject: mail.subject,
          ...(mail.html ? { htmlContent: mail.html } : {}),
          ...(mail.text ? { textContent: mail.text } : {}),
          ...(mail.attachments.length
            ? {
                attachment: mail.attachments.map((a) => ({
                  name: a.filename,
                  content: a.content.toString('base64'),
                })),
              }
            : {}),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new TransportUnavailableError(this.name, err);
    }

    if (res.ok) return { via: this.name };
    const detail = (await res.text().catch(() => '')).slice(0, 300);
    // A rejected key is a channel problem; anything else is about this mail.
    if (res.status === 401 || res.status === 403) {
      throw new TransportUnavailableError(this.name, `HTTP ${res.status} ${detail}`);
    }
    throw new Error(`Brevo rejected the mail (HTTP ${res.status}): ${detail}`);
  }
}
