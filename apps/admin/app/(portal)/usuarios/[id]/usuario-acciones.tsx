"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@repo/ui/action-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@repo/ui/components/dialog";
import { MENSAJE_CORREO_NO_ENVIADO } from "../aviso-correo";
import { establecerPassword, regenerarCredenciales, toggleActivoUsuario } from "./actions";

export function UsuarioAcciones({
  id,
  activo,
}: {
  id: string;
  activo: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [credsSent, setCredsSent] = useState(false);
  const [mailFailed, setMailFailed] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwDone, setPwDone] = useState(false);
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(false);

  async function handleToggle() {
    setPending(true);
    setError(null);
    const result = await toggleActivoUsuario(id, !activo);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "No se pudo cambiar el estado");
      return;
    }
    router.refresh();
  }

  async function handleRegenerar() {
    setPending(true);
    setError(null);
    const result = await regenerarCredenciales(id);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "No se pudo regenerar las credenciales");
      return;
    }
    setCredsSent(result.correoEnviado !== false);
    setMailFailed(result.correoEnviado === false);
    setOpen(false);
  }

  async function handleEstablecer() {
    setPending(true);
    setError(null);
    const result = await establecerPassword(id, password);
    setPending(false);
    if (!result.ok) {
      setError(result.error ?? "No se pudo definir la contraseña");
      return;
    }
    setPassword("");
    setMailFailed(false);
    setCredsSent(false);
    setPwDone(true);
    setPwOpen(false);
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <ActionButton
          variant={activo ? "destructive" : "outline"}
          disabled={pending}
          onClick={handleToggle}
        >
          {activo ? "Desactivar" : "Activar"}
        </ActionButton>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<ActionButton intent="outline" >Regenerar credenciales</ActionButton>} />
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>¿Regenerar credenciales?</DialogTitle>
              <DialogDescription>
                Se generará una nueva contraseña aleatoria y se enviará al correo
                del usuario. La contraseña anterior quedará invalidada.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose render={<ActionButton intent="outline" >Cancelar</ActionButton>} />
              <ActionButton disabled={pending} onClick={handleRegenerar}>
                {pending ? "Enviando…" : "Sí, regenerar y enviar"}
              </ActionButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={pwOpen} onOpenChange={setPwOpen}>
          <DialogTrigger render={<ActionButton intent="outline">Definir contraseña</ActionButton>} />
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>Definir contraseña</DialogTitle>
              <DialogDescription>
                Escribe una contraseña nueva (mínimo 12 caracteres). No se envía por
                correo: compártela con el usuario por un canal seguro.
              </DialogDescription>
            </DialogHeader>
            <input
              type="password"
              autoComplete="new-password"
              aria-label="Nueva contraseña"
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-highlight"
            />
            <DialogFooter>
              <DialogClose render={<ActionButton intent="outline">Cancelar</ActionButton>} />
              <ActionButton disabled={pending || password.length < 12} onClick={handleEstablecer}>
                {pending ? "Guardando…" : "Guardar contraseña"}
              </ActionButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {credsSent ? (
        <p className="text-sm text-green-600">
          Credenciales regeneradas y enviadas al correo del usuario.
        </p>
      ) : null}
      {mailFailed ? (
        <p role="alert" className="text-sm text-amber-700">
          {MENSAJE_CORREO_NO_ENVIADO}
        </p>
      ) : null}
      {pwDone ? <p className="text-sm text-green-600">Contraseña actualizada.</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
