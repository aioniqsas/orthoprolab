import { Logger } from '@nestjs/common';
import {
  TransportUnavailableError,
  type MailTransport,
  type OutgoingMail,
} from './mail-transport.js';

/**
 * Tries transports in order and uses the first one that works. Only a
 * TransportUnavailableError moves on to the next one; a transport that is
 * reachable but refuses the mail fails the job (BullMQ retries it), so a bad
 * recipient is never sent twice through two providers.
 *
 * A transport that just proved unreachable is skipped for `cooldownMs`, so a
 * blocked SMTP port costs one timeout per minute instead of one per mail.
 */
export class FallbackMailTransport implements MailTransport {
  readonly name = 'fallback';
  private readonly logger = new Logger(FallbackMailTransport.name);
  private readonly downUntil = new Map<string, number>();

  constructor(
    private readonly transports: MailTransport[],
    private readonly cooldownMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async send(mail: OutgoingMail): Promise<{ via: string }> {
    const current = this.now();
    const live = this.transports.filter(
      (t) => (this.downUntil.get(t.name) ?? 0) <= current,
    );
    // Everything cooling down: better to try again than to refuse outright.
    const candidates = live.length ? live : this.transports;

    const failures: string[] = [];
    for (const transport of candidates) {
      try {
        const result = await transport.send(mail);
        this.downUntil.delete(transport.name);
        return result;
      } catch (err) {
        if (!(err instanceof TransportUnavailableError)) throw err;
        this.downUntil.set(transport.name, this.now() + this.cooldownMs);
        failures.push(err.message);
        this.logger.warn(`${err.message}; trying the next mail transport`);
      }
    }
    throw new Error(`No mail transport available: ${failures.join(' | ')}`);
  }
}
