import type { ConfigService } from '@nestjs/config';
import { BrevoMailTransport } from './brevo-mail-transport.js';
import { FallbackMailTransport } from './fallback-mail-transport.js';
import type { MailTransport } from './mail-transport.js';
import { SmtpMailTransport } from './smtp-mail-transport.js';

/**
 * Transports in priority order: SMTP when its three variables are present,
 * then Brevo when BREVO_API_KEY is. Either alone also works.
 */
export function buildMailTransports(config: ConfigService): MailTransport[] {
  const transports: MailTransport[] = [];
  const host = config.get<string>('SMTP_HOST');
  const user = config.get<string>('SMTP_USER');
  const pass = config.get<string>('SMTP_PASS');
  if (host && user && pass) {
    transports.push(
      new SmtpMailTransport({
        host,
        user,
        pass,
        port: config.get<number>('SMTP_PORT') ?? 587,
      }),
    );
  }
  const brevoKey = config.get<string>('BREVO_API_KEY');
  if (brevoKey) transports.push(new BrevoMailTransport(brevoKey));
  return transports;
}

export function hasMailTransport(config: ConfigService): boolean {
  return buildMailTransports(config).length > 0;
}

export function buildMailTransport(config: ConfigService): MailTransport | null {
  const transports = buildMailTransports(config);
  return transports.length ? new FallbackMailTransport(transports) : null;
}
