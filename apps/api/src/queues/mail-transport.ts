/**
 * Port for delivering one email. Adapters (SMTP, Brevo HTTP API) implement it;
 * the mail worker only knows this interface, so the provider is a config
 * decision, not a code change.
 */
export interface OutgoingMail {
  from: string;
  to: string[];
  subject: string;
  text?: string;
  html?: string;
  attachments: { filename: string; content: Buffer }[];
}

export interface MailTransport {
  readonly name: string;
  /** Resolves with the name of the transport that delivered the mail. */
  send(mail: OutgoingMail): Promise<{ via: string }>;
}

/**
 * The channel itself is unreachable or unusable (blocked port, DNS, refused
 * connection, bad credentials). Another channel may still work, so the
 * fallback transport moves on. Any other error (a rejected recipient, a
 * malformed message) is the mail's fault and is NOT retried elsewhere.
 */
export class TransportUnavailableError extends Error {
  constructor(
    readonly transport: string,
    cause?: unknown,
  ) {
    super(
      `${transport} unavailable: ${cause instanceof Error ? cause.message : String(cause)}`,
    );
    this.name = 'TransportUnavailableError';
  }
}
