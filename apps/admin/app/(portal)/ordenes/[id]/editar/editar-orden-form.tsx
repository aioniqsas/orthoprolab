"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActionButton } from "@repo/ui/action-button";
import { Odontograma } from "@repo/ui/odontograma";
import { Section } from "@repo/ui/section";
import type { Orden } from "@/lib/data/types";
import {
  partirClasesDeTrabajo,
  resolverServicioId,
} from "@/lib/servicio-sugerencias";
import { SelectorDientesLista } from "../../_components/selector-dientes-lista";
import {
  ServicioInput,
  type ServicioSugerencia,
} from "../../_components/servicio-sugerencias";
import { API_URL } from "@/lib/api";

const inputCls =
  "rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-highlight";

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export function EditarOrdenForm({
  orden,
  servicios,
}: {
  orden: Orden;
  servicios: ServicioSugerencia[];
}) {
  const router = useRouter();
  const iniciales = partirClasesDeTrabajo(
    orden.detalles.map((d) => d.servicio).join("; "),
  );
  const primera = orden.detalles[0];
  const [clase, setClase] = useState(iniciales.join("; "));
  const [cantidad, setCantidad] = useState(primera?.cantidad ?? 1);
  const [dientes, setDientes] = useState<number[]>(primera?.dientes ?? []);
  const [colorDiente, setColorDiente] = useState(primera?.colorDiente ?? "");
  const [observaciones, setObservaciones] = useState(primera?.observaciones ?? "");
  const [urgente, setUrgente] = useState(orden.urgente);
  const [fechaEntrega, setFechaEntrega] = useState(orden.fechaEntrega ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<string[]>([]);
  const [erroresCampo, setErroresCampo] = useState<Record<string, string>>({});
  const [aceptados, setAceptados] = useState<Record<string, string>>({});

  const segmentos = partirClasesDeTrabajo(clase);
  const difieren = orden.detalles.some(
    (d) =>
      d.cantidad !== cantidad ||
      JSON.stringify([...d.dientes].sort((a, b) => a - b)) !==
        JSON.stringify([...dientes].sort((a, b) => a - b)) ||
      (d.colorDiente ?? "") !== colorDiente,
  );

  function limpiarError(clave: string) {
    setErroresCampo((prev) => {
      if (!(clave in prev)) return prev;
      const next = { ...prev };
      delete next[clave];
      return next;
    });
  }

  function aceptarSugerencia(nombre: string, id: string) {
    setAceptados((prev) => ({ ...prev, [normalizar(nombre)]: id }));
    limpiarError("servicio");
  }

  function validar() {
    const campo: Record<string, string> = {};
    const lista: string[] = [];
    if (segmentos.length === 0) {
      campo["servicio"] = "Escribe la clase de trabajo.";
      lista.push("Escribe la clase de trabajo.");
    }
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 99) {
      campo["cantidad"] = "La cantidad debe estar entre 1 y 99.";
      lista.push("La cantidad debe estar entre 1 y 99.");
    }
    if (dientes.length === 0) {
      campo["dientes"] = "Selecciona al menos un diente.";
      lista.push("Selecciona al menos un diente.");
    }
    if (!colorDiente.trim()) {
      campo["color"] = "Indica el color del trabajo.";
      lista.push("Indica el color del trabajo.");
    }
    return { campo, lista };
  }

  async function guardar() {
    const { campo, lista } = validar();
    setErroresCampo(campo);
    setResumen(lista);
    setError(null);
    if (lista.length > 0) return;

    setPending(true);
    try {
      // Preserve each original line's notes: the visible field edits the
      // first line; other lines keep theirs by index while the segment
      // count is unchanged, or by matching segment text when it changed.
      const notasPorIndice = segmentos.length === orden.detalles.length;
      const notaPorTexto = new Map(
        orden.detalles.map((d) => [normalizar(d.servicio), d.observaciones]),
      );
      const detalles = segmentos.map((segmento, i) => ({
        servicio: segmento,
        ...(() => {
          const id = resolverServicioId(segmento, servicios, null, aceptados);
          return id ? { servicioId: id } : {};
        })(),
        cantidad: Number(cantidad) || 1,
        dientes,
        colorDiente: colorDiente.trim(),
        observaciones:
          (i === 0
            ? observaciones
            : notasPorIndice
              ? orden.detalles[i]?.observaciones
              : notaPorTexto.get(normalizar(segmento))) ||
          undefined,
      }));
      const res = await fetch(`${API_URL}/ordenes/${orden.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          detalles,
          urgente,
          fechaEntrega: fechaEntrega || null,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = (body as { message?: string | string[] }).message;
        throw new Error(
          Array.isArray(msg) ? msg.join(", ") : msg || "No se pudo guardar",
        );
      }
      router.push(`/ordenes/${orden.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setPending(false);
    }
  }

  const resueltos = segmentos
    .map((segmento) => resolverServicioId(segmento, servicios, null, aceptados))
    .filter(Boolean).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Editar orden #{orden.id}</h1>
        <div className="flex gap-2">
          <ActionButton intent="outline" onClick={() => router.back()}>
            Cancelar
          </ActionButton>
          <ActionButton onClick={guardar} disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </ActionButton>
        </div>
      </div>

      {resumen.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <p className="text-sm font-medium text-destructive">
            Revisa los campos marcados:
          </p>
          <ul className="mt-1 list-disc pl-5 text-sm text-destructive">
            {resumen.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}

      <Section className="flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={urgente}
            onChange={(e) => setUrgente(e.target.checked)}
          />
          Urgente
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Fecha de entrega
          <input
            type="date"
            value={fechaEntrega}
            onChange={(e) => setFechaEntrega(e.target.value)}
            className="rounded-lg border border-border bg-background px-2 py-1"
          />
        </label>
      </Section>

      <Section className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor="edit-servicio" className="text-sm font-medium text-body">
              Clase de trabajo <span className="text-destructive">*</span>
            </label>
            <ServicioInput
              id="edit-servicio"
              value={clase}
              servicios={servicios}
              onChange={(texto) => {
                setClase(texto);
                limpiarError("servicio");
              }}
              onAccept={aceptarSugerencia}
              invalid={!!erroresCampo["servicio"]}
              describedBy={
                erroresCampo["servicio"] ? "edit-servicio-error" : undefined
              }
            />
            <div className="min-h-10 text-xs text-muted-foreground">
              Separa varias clases con ; para crear un trabajo por cada una.
              {resueltos > 0 && (
                <p>Los precios del catálogo se aplican al crear la orden.</p>
              )}
            </div>
            {erroresCampo["servicio"] && (
              <p
                id="edit-servicio-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {erroresCampo["servicio"]}
              </p>
            )}
          </div>
          <div className="flex w-24 shrink-0 flex-col gap-1">
            <label htmlFor="edit-cantidad" className="text-sm font-medium text-body">
              Cantidad <span className="text-destructive">*</span>
            </label>
            <input
              id="edit-cantidad"
              type="number"
              inputMode="numeric"
              min={1}
              value={cantidad}
              onChange={(e) => {
                setCantidad(Number(e.target.value));
                limpiarError("cantidad");
              }}
              aria-invalid={!!erroresCampo["cantidad"]}
              aria-describedby={
                erroresCampo["cantidad"] ? "edit-cantidad-error" : undefined
              }
              className={inputCls}
            />
            <div className="min-h-10">
              {erroresCampo["cantidad"] && (
                <p
                  id="edit-cantidad-error"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {erroresCampo["cantidad"]}
                </p>
              )}
            </div>
          </div>
        </div>

        {difieren && (
          <p role="status" className="text-sm text-muted-foreground">
            Los trabajos originales tenían valores distintos; la cantidad, los
            dientes y el color de este formulario se aplicarán a todos los
            trabajos al guardar.
          </p>
        )}

        {/* Odontograma primero, rejilla numerada debajo. */}
        <div>
          <Odontograma
            idPrefix={`edit-${orden.id}`}
            dientes={dientes}
            color={colorDiente}
            onDientesChange={(valor) => {
              setDientes(valor);
              limpiarError("dientes");
            }}
            onColorChange={(valor) => {
              setColorDiente(valor);
              limpiarError("color");
            }}
          />
        </div>
        <SelectorDientesLista
          dientes={dientes}
          onChange={(valor) => {
            setDientes(valor);
            limpiarError("dientes");
          }}
          error={erroresCampo["dientes"]}
        />
        {erroresCampo["color"] && (
          <p role="alert" className="text-sm text-destructive">
            {erroresCampo["color"]}
          </p>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="edit-observaciones" className="text-sm font-medium text-body">
            Observaciones
          </label>
          <textarea
            id="edit-observaciones"
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Observaciones"
            className="min-h-16 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
        </div>
      </Section>
    </div>
  );
}
