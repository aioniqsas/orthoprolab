import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { MAIL_JOB, MAIL_QUEUE } from './queues.constants.js';

export interface EnviarResult {
  sent: boolean;
  error?: string;
}

/** A mail that exhausted its retries. Never carries the body (it may hold credentials). */
export interface FailedMail {
  id: string | null;
  asunto: string;
  destinatarios: string[];
  intentos: number;
  error: string | null;
  fecha: string | null;
}

export interface MailAttachment {
  filename: string;
  contentBase64: string;
}

/**
 * Attachments the WORKER builds at send time from ids. Nothing binary travels
 * in the job, so Redis keeps no base64 and a retry rebuilds the same files.
 */
export type MailAttachmentSource = {
  kind: 'cuenta-cobro';
  cuentaCobroId: string;
};

export interface MailMessage {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: MailAttachment[];
  attachmentSource?: MailAttachmentSource;
}

export interface MailJobPayload {
  to: string[];
  subject: string;
  text: string | null;
  html: string | null;
  attachments: MailAttachment[];
  attachmentSource?: MailAttachmentSource;
}

/**
 * Every outgoing email goes through the queue: a failed send is retried with
 * exponential backoff instead of being lost. The worker (MailProcessor) owns
 * the SMTP transport, so producers only describe the message.
 */
@Injectable()
export class MailQueueService {
  private readonly logger = new Logger(MailQueueService.name);

  constructor(
    @InjectQueue(MAIL_QUEUE) private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  async enqueue(mail: MailMessage): Promise<EnviarResult> {
    if (!this.smtpConfigured()) {
      this.logger.warn(`SMTP not configured; skipped "${mail.subject}"`);
      return { sent: false, error: 'SMTP not configured' };
    }

    const payload: MailJobPayload = {
      to: (Array.isArray(mail.to) ? mail.to : [mail.to]).filter(Boolean),
      subject: mail.subject,
      text: mail.text ?? null,
      html: mail.html ?? null,
      attachments: mail.attachments ?? [],
      ...(mail.attachmentSource ? { attachmentSource: mail.attachmentSource } : {}),
    };

    try {
      await this.queue.add(MAIL_JOB, payload, {
        attempts: 6,
        backoff: { type: 'exponential', delay: 5_000 },
      });
      return { sent: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Could not queue "${mail.subject}": ${msg}`);
      return { sent: false, error: msg };
    }
  }

  /** Failed jobs stay in Redis (removeOnFail), so they double as the failure log. */
  async listFailed(limit = 50): Promise<FailedMail[]> {
    const size = Math.min(Math.max(Math.trunc(limit) || 50, 1), 200);
    const jobs = await this.queue.getFailed(0, size - 1);
    return jobs.map((job) => {
      const data = job.data as Partial<MailJobPayload>;
      return {
        id: job.id ?? null,
        asunto: data.subject ?? '',
        destinatarios: data.to ?? [],
        intentos: job.attemptsMade,
        error: job.failedReason ?? null,
        fecha: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
      };
    });
  }

  private smtpConfigured(): boolean {
    return Boolean(
      this.config.get<string>('SMTP_HOST') &&
        this.config.get<string>('SMTP_USER') &&
        this.config.get<string>('SMTP_PASS'),
    );
  }
}
