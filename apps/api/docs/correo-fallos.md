# Mail failures visibility

Outgoing mail goes through `MailQueueService.enqueue` (BullMQ `mail` queue, 6 attempts, exponential backoff).

- **Response field**: `POST /clinicas`, `POST /usuarios` and `POST /usuarios/:id/regenerar-credenciales` add an optional `envioCorreo: { enviado: boolean; motivo?: 'smtp_no_configurado' | 'fallo_envio' }`. `enviado: false` means the mail was skipped or could not be queued: the recipient will not get the generated password. Existing fields are unchanged (the clinic response keeps its own `correo` field).
- **Exhausted retries**: `MailProcessor` logs an error when the last attempt fails and drops the body (`html`/`text`/attachments) from the failed job, since it may contain a generated password.
- **Query**: `GET /correos/fallidos?limit=50` (role `administrador`, max 200) lists failed jobs from Redis (kept 7 days, `removeOnFail`): `id`, `asunto`, `destinatarios`, `intentos`, `error`, `fecha`. It never returns the body.
- **Recovery**: an admin can set a password with `PATCH /usuarios/:id/reset-password` (`{ nuevaPassword }`, 12+ chars); the admin UI exposes it as "Definir contraseña" on the user detail.
- No migration or new table: failures are read from the BullMQ failed set.
