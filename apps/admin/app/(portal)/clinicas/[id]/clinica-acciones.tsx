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
import { eliminarClinica } from "./actions";

export function ClinicaAcciones({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleDelete() {
    setPending(true);
    setError(null);
    try {
      const result = await eliminarClinica(id);
      if (!result.ok) {
        // Stay on the detail page and show the backend message inside the
        // dialog, where the user can actually read it.
        setError(result.error ?? "No se pudo eliminar la clínica");
        return;
      }
      setOpen(false);
      router.push("/clinicas");
      router.refresh();
    } catch {
      setError("No se pudo eliminar la clínica");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <div className="flex flex-col items-end gap-2">
        <DialogTrigger render={<ActionButton intent="danger" >Eliminar</ActionButton>} />
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>¿Eliminar clínica?</DialogTitle>
            <DialogDescription>
              Esta acción no se puede deshacer. La clínica solo puede eliminarse
              si no tiene doctores asociados.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <DialogClose render={<ActionButton intent="outline" disabled={pending} >Cancelar</ActionButton>} />
            <ActionButton intent="danger"  disabled={pending} onClick={handleDelete}>
              {pending ? "Eliminando…" : "Sí, eliminar"}
            </ActionButton>
          </DialogFooter>
        </DialogContent>
      </div>
    </Dialog>
  );
}
