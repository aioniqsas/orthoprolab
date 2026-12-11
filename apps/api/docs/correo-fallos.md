# Mail failures visibility

Outgoing mail goes through `MailQueueService.enqueue` (BullMQ `mail` queue, 6 attempts, exponential backoff).

- **Response field**: `POST /clinicas`, `POST /usuarios` and `POST /usuarios/:id/regenerar-credenciales` add an optional `envioCorreo: { enviado: boolean; motivo?: 'smtp_no_configurado' | 'fallo_envio' }`. `enviado: false` means the mail was skipped or could not be queued: the recipient will not get the generated password. Existing fields are unchanged (the clinic response keeps its own `correo` field).
- **Exhausted retries**: `MailProcessor` logs an error when the last attempt fails and drops the body (`html`/`text`/attachments) from the failed job, since it may contain a generated password.
- **Query**: `GET /correos/fallidos?limit=50` (role `administrador`, max 200) lists failed jobs from Redis (kept 7 days, `removeOnFail`): `id`, `asunto`, `destinatarios`, `intentos`, `error`, `fecha`. It never returns the body.
- **Recovery**: an admin can set a password with `PATCH /usuarios/:id/reset-password` (`{ nuevaPassword }`, 12+ chars); the admin UI exposes it as "Definir contraseña" on the user detail.
- No migration or new table: failures are read from the BullMQ failed set.

## Canales de envío (SMTP y Brevo)

El worker de correo envía por una lista ordenada de canales (`src/queues/mail-transport*.ts`):

1. **SMTP** (nodemailer) si existen `SMTP_HOST`, `SMTP_USER` y `SMTP_PASS`. Con Brevo: `smtp-relay.brevo.com`, puerto `587`, usuario `<id>@smtp-brevo.com` y como contraseña la **clave SMTP** de Brevo (no la clave de API).
2. **Brevo por API HTTPS** si existe `BREVO_API_KEY` (clave `xkeysib-…`). Usa el puerto 443, que los hosts que bloquean SMTP (Railway) permiten.

Si el primer canal no está disponible (puerto bloqueado, DNS, conexión rechazada, credenciales inválidas), el worker pasa al siguiente y lo recuerda 60 s para no pagar el timeout (8 s) en cada correo. Si el canal responde pero rechaza el correo (destinatario inválido), el trabajo falla y BullMQ lo reintenta: no se reenvía por otro proveedor. `SMTP_FROM` debe ser un remitente verificado en Brevo. Cualquiera de los dos canales funciona solo.
