import type { EnviarResult } from './mail-queue.service.js';

/**
 * What a caller learns about an outgoing mail. `enviado: true` means it was
 * queued (delivery is asynchronous and retried); `false` means it was skipped
 * or could not even be queued, so the recipient will NOT receive it.
 * Additive on purpose: responses keep every existing field.
 */
export interface EnvioCorreo {
  enviado: boolean;
  motivo?: 'smtp_no_configurado' | 'fallo_envio';
}

export function toEnvioCorreo(result: EnviarResult): EnvioCorreo {
  if (result.sent) return { enviado: true };
  return {
    enviado: false,
    motivo:
      result.error === 'SMTP not configured'
        ? 'smtp_no_configurado'
        : 'fallo_envio',
  };
}
