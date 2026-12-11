import Link from "next/link";

export const AVISO_CORREO_PARAM = "correo";
export const AVISO_CORREO_NO_ENVIADO = "no-enviado";

/** Shape of the additive `envioCorreo` field the API adds to credential responses. */
export type EnvioCorreo = { enviado: boolean; motivo?: string };

export const correoNoEnviado = (body: unknown): boolean =>
  (body as { envioCorreo?: EnvioCorreo } | null)?.envioCorreo?.enviado === false;

export const MENSAJE_CORREO_NO_ENVIADO =
  "No se pudo enviar el correo con la contraseña. Define una contraseña nueva desde el detalle del usuario.";

/** Warning shown after the API reported the credentials mail was not sent. */
export function AvisoCorreo({ usuarioHref }: { usuarioHref?: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p>{MENSAJE_CORREO_NO_ENVIADO}</p>
      {usuarioHref ? (
        <Link href={usuarioHref} className="mt-2 inline-block font-medium underline underline-offset-4">
          Ir al usuario
        </Link>
      ) : null}
    </div>
  );
}
