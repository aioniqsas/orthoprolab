import { Logger } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import type { Job } from 'bullmq';
import { CuentaCobroMailAttachmentsService } from '../cuentas-cobro/cuenta-cobro-mail-attachments.service.js';
import { MAIL_CONCURRENCY, MAIL_JOB, MAIL_QUEUE } from './queues.constants.js';
import type { MailJobPayload } from './mail-queue.service.js';
import { buildMailTransport } from './mail-transport.factory.js';
import type { MailTransport, OutgoingMail } from './mail-transport.js';

/**
 * Sends queued email. A delivery failure throws so BullMQ retries with the
 * backoff configured by the producer; exhausted jobs stay in the failed set
 * for inspection instead of disappearing.
 */
@Processor(MAIL_QUEUE, { concurrency: MAIL_CONCURRENCY })
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(
    private readonly config: ConfigService,
    private readonly cuentaCobroAttachments: CuentaCobroMailAttachmentsService,
  ) {
    super();
  }

  /** Built lazily on the first job; tests may assign one directly. */
  transport: MailTransport | null = null;

  async process(job: Job<MailJobPayload>): Promise<{ delivered: number }> {
    if (job.name !== MAIL_JOB) {
      throw new Error(`Unknown mail job "${job.name}"`);
    }

    // Built once and kept: the fallback transport remembers which channel is down.
    this.transport ??= buildMailTransport(this.config);
    if (!this.transport) {
      throw new Error('SMTP not configured');
    }

    const attachments: OutgoingMail['attachments'] = job.data.attachments.map((attachment) => ({
      filename: attachment.filename,
      content: Buffer.from(attachment.contentBase64, 'base64'),
    }));
    if (job.data.attachmentSource?.kind === 'cuenta-cobro') {
      // Built here, at send time, from ids: a retry rebuilds them unchanged.
      attachments.push(
        ...(await this.cuentaCobroAttachments.attachmentsFor(
          job.data.attachmentSource.cuentaCobroId,
        )),
      );
    }

    const { via } = await this.transport.send({
      from:
        this.config.get<string>('SMTP_FROM') ??
        'OrthoPro Lab <no-reply@orthoprolab.com>',
      to: job.data.to,
      subject: job.data.subject,
      text: job.data.text ?? undefined,
      html: job.data.html ?? undefined,
      attachments,
    });
    this.logger.log(`Mail job ${job.id} delivered via ${via}: "${job.data.subject}"`);
    return { delivered: job.data.to.length };
  }

  /**
   * After the last attempt the mail is lost: log it loudly and drop the body,
   * which can hold a generated password. The failed job (subject, recipients,
   * reason) stays queryable through GET /correos/fallidos.
   */
  @OnWorkerEvent('failed')
  async onFailed(job: Job<MailJobPayload> | undefined, error: Error) {
    if (!job) return;
    if (job.attemptsMade < (job.opts.attempts ?? 1)) return;
    this.logger.error(
      `Mail job ${job.id} gave up after ${job.attemptsMade} attempts ("${job.data.subject}"): ${error.message}`,
    );
    await job
      .updateData({ ...job.data, html: null, text: null, attachments: [] })
      .catch(() => undefined);
  }
}
