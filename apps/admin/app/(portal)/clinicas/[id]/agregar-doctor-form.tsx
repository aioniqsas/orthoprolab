"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { ActionButton } from "@repo/ui/action-button";
import { crearDoctorClinica, type AgregarDoctorResult } from "./actions";

const inputCls =
  "rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-highlight";

export function AgregarDoctorForm({ clinicaId }: { clinicaId: string }) {
  const [mostrar, setMostrar] = useState(false);
  const [state, formAction, isPending] = useActionState(
    (prev: AgregarDoctorResult | null, formData: FormData) =>
      crearDoctorClinica(clinicaId, prev, formData),
    null,
  );

  // On success the server action revalidates and redirects to this page, so
  // the refreshed doctor list/count replaces this form.

  if (!mostrar) {
    return (
      <ActionButton intent="outline" type="button" onClick={() => setMostrar(true)}>
        Agregar doctor
      </ActionButton>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="doctor-nombres" className="text-sm font-medium text-body">
          Nombres <span className="text-destructive">*</span>
        </label>
        <input
          id="doctor-nombres"
          name="nombres"
          required
          maxLength={100}
          autoComplete="given-name"
          className={inputCls}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="doctor-apellidos" className="text-sm font-medium text-body">
          Apellidos <span className="text-destructive">*</span>
        </label>
        <input
          id="doctor-apellidos"
          name="apellidos"
          required
          maxLength={100}
          autoComplete="family-name"
          className={inputCls}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="doctor-correo" className="text-sm font-medium text-body">
          Correo (opcional)
        </label>
        <input
          id="doctor-correo"
          name="correo"
          type="email"
          maxLength={200}
          autoComplete="email"
          className={inputCls}
        />
      </div>
      {state && !state.ok && state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <ActionButton type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden />}
          Guardar doctor
        </ActionButton>
        <ActionButton
          intent="outline"
          type="button"
          disabled={isPending}
          onClick={() => setMostrar(false)}
        >
          Cancelar
        </ActionButton>
      </div>
    </form>
  );
}
