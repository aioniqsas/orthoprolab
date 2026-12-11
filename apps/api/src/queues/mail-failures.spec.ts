import type { Job, Queue } from 'bullmq';
import { MailProcessor } from './mail.processor.js';
import { toEnvioCorreo } from './mail-envio.js';
import { MailQueueService } from './mail-queue.service.js';

describe('toEnvioCorreo', () => {
  it('reports a queued mail as sent, with no reason', () => {
    expect(toEnvioCorreo({ sent: true })).toEqual({ enviado: true });
  });

  it('flags an unconfigured SMTP', () => {
    expect(toEnvioCorreo({ sent: false, error: 'SMTP not configured' })).toEqual({
      enviado: false,
      motivo: 'smtp_no_configurado',
    });
  });

  it('flags any other failure without leaking its message', () => {
    expect(toEnvioCorreo({ sent: false, error: 'connect ETIMEDOUT 10.0.0.1:587' })).toEqual({
      enviado: false,
      motivo: 'fallo_envio',
    });
  });
});

describe('MailQueueService.listFailed', () => {
  it('lists failed jobs without exposing the body', async () => {
    const getFailed = vi.fn().mockResolvedValue([
      {
        id: '7',
        attemptsMade: 6,
        failedReason: 'connect ETIMEDOUT',
        finishedOn: Date.parse('2026-12-01T10:00:00Z'),
        data: { to: ['a@x.co'], subject: 'Bienvenido', html: '<p>clave: s3cret</p>', text: null },
      },
    ]);
    const service = new MailQueueService({ getFailed } as unknown as Queue, {} as never);

    const result = await service.listFailed(10);

    expect(getFailed).toHaveBeenCalledWith(0, 9);
    expect(result).toEqual([
      {
        id: '7',
        asunto: 'Bienvenido',
        destinatarios: ['a@x.co'],
        intentos: 6,
        error: 'connect ETIMEDOUT',
        fecha: '2026-12-01T10:00:00.000Z',
      },
    ]);
    expect(JSON.stringify(result)).not.toContain('s3cret');
  });

  it('caps the page size', async () => {
    const getFailed = vi.fn().mockResolvedValue([]);
    const service = new MailQueueService({ getFailed } as unknown as Queue, {} as never);
    await service.listFailed(100000);
    expect(getFailed).toHaveBeenCalledWith(0, 199);
  });
});

describe('MailProcessor.onFailed', () => {
  const build = (attemptsMade: number) => {
    const updateData = vi.fn().mockResolvedValue(undefined);
    const job = {
      id: '9',
      attemptsMade,
      opts: { attempts: 6 },
      data: { to: ['a@x.co'], subject: 's', html: '<p>s3cret</p>', text: 't', attachments: [] },
      updateData,
    } as unknown as Job;
    return { job, updateData, processor: new MailProcessor({} as never, {} as never) };
  };

  it('drops the body once retries are exhausted', async () => {
    const { job, updateData, processor } = build(6);
    await processor.onFailed(job as never, new Error('boom'));
    expect(updateData).toHaveBeenCalledWith(
      expect.objectContaining({ html: null, text: null, subject: 's', to: ['a@x.co'] }),
    );
  });

  it('keeps the body while retries remain', async () => {
    const { job, updateData, processor } = build(2);
    await processor.onFailed(job as never, new Error('boom'));
    expect(updateData).not.toHaveBeenCalled();
  });
});
