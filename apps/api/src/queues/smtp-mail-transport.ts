import nodemailer from 'nodemailer';
import {
  TransportUnavailableError,
  type MailTransport,
  type OutgoingMail,
} from './mail-transport.js';

export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
}

/** nodemailer / socket codes meaning "the channel is down", not "the mail is bad". */
const UNAVAILABLE_CODES = new Set([
  'ETIMEDOUT',
  'ECONNREFUSED',
  'ECONNRESET',
  'ECONNECTION',
  'ESOCKET',
  'EDNS',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAUTH',
]);

/**
 * Short timeouts on purpose: a provider that silently drops the SMTP port
 * would otherwise hold every job for minutes before the fallback can run.
 */
const TIMEOUT_MS = 8_000;

export class SmtpMailTransport implements MailTransport {
  readonly name = 'smtp';

  constructor(private readonly settings: SmtpSettings) {}

  async send(mail: OutgoingMail): Promise<{ via: string }> {
    const { host, port, user, pass } = this.settings;
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS * 2,
    });
    try {
      await transport.sendMail({
        from: mail.from,
        to: mail.to.join(', '),
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments,
      });
      return { via: this.name };
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code && UNAVAILABLE_CODES.has(code)) {
        throw new TransportUnavailableError(this.name, err);
      }
      throw err;
    } finally {
      transport.close();
    }
  }
}
