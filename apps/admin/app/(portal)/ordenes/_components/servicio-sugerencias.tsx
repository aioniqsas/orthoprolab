"use client";

import { useId, useMemo, useRef, useState } from "react";
import { formatCop } from "@/lib/data/helpers";
import {
  aplicarSugerencia,
  desambiguador,
  matchServicios,
  normalizeServicio,
  type ServicioSugerencia,
} from "@/lib/servicio-sugerencias";

export {
  aplicarSugerencia,
  matchServicios,
  resolverServicioId,
} from "@/lib/servicio-sugerencias";

export type { ServicioSugerencia } from "@/lib/servicio-sugerencias";

interface Props {
  id: string;
  value: string;
  servicios: readonly ServicioSugerencia[];
  onChange: (texto: string) => void;
  onAccept: (nombre: string, id: string) => void;
  invalid?: boolean;
  describedBy?: string;
  error?: string;
}

/**
 * Free-text service input with additive suggestions. Accepting a suggestion
 * appends or completes the text; blur, Esc and click-outside never change it.
 */
export function ServicioInput({
  id,
  value,
  servicios,
  onChange,
  onAccept,
  invalid,
  describedBy,
  error,
}: Props) {
  const listaId = `${id}-sugerencias`;
  const generatedPrefix = useId();
  const [abierto, setAbierto] = useState(false);
  const [resaltado, setResaltado] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const opcionesRef = useRef<(HTMLLIElement | null)[]>([]);
  const composingRef = useRef(false);

  // Suggestions match the segment being typed (after the last `;`), so a
  // second work class added to the same field can use them too.
  const ultimoSegmento = value.split(";").pop() ?? "";
  const opciones = useMemo(
    () => (abierto ? matchServicios(ultimoSegmento, servicios) : []),
    [abierto, ultimoSegmento, servicios],
  );

  function refrescar(texto: string) {
    onChange(texto);
    setResaltado(-1);
    setAbierto(true);
  }

  function aceptar(opcion: ServicioSugerencia) {
    const texto = aplicarSugerencia(value, opcion.nombre);
    onChange(texto);
    onAccept(opcion.nombre, opcion.id);
    setAbierto(false);
    setResaltado(-1);
    // Tap/Enter puts the caret back where the user was typing.
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      const fin = texto.length;
      inputRef.current?.setSelectionRange(fin, fin);
    });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      // Always block implicit submit on this input (even with no panel).
      e.preventDefault();
      if (abierto && resaltado >= 0 && opciones[resaltado]) {
        aceptar(opciones[resaltado]!);
      }
      return;
    }
    if (e.key === "Tab") {
      if (abierto && resaltado >= 0 && opciones[resaltado]) {
        e.preventDefault();
        aceptar(opciones[resaltado]!);
        // Move on from the accepted value.
        requestAnimationFrame(() => {
          const focusables = Array.from(
            document.querySelectorAll<HTMLElement>(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]',
            ),
          );
          const actual = focusables.indexOf(inputRef.current!);
          focusables[actual + 1]?.focus();
        });
      }
      return;
    }
    if (e.key === "Escape") {
      setAbierto(false);
      setResaltado(-1);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (opciones.length === 0) return;
      e.preventDefault();
      setAbierto(true);
      setResaltado((prev) => {
        const base = e.key === "ArrowDown" ? prev + 1 : prev - 1;
        return (base + opciones.length) % opciones.length;
      });
      return;
    }
    if (e.key === "Home" || e.key === "End") {
      setResaltado(-1);
    }
  }

  function resaltar(i: number) {
    setResaltado(i);
    requestAnimationFrame(() =>
      opcionesRef.current[i]?.scrollIntoView({ block: "nearest" }),
    );
  }

  const idsEstables = opciones.map(
    (opcion, i) => `${generatedPrefix}-opcion-${normalizeServicio(opcion.nombre)}-${i}`,
  );

  return (
    <div className="relative flex flex-col gap-1">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={abierto && opciones.length > 0}
        aria-controls={listaId}
        aria-activedescendant={
          abierto && resaltado >= 0 ? idsEstables[resaltado] : undefined
        }
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          composingRef.current = Boolean(
            (e.nativeEvent as InputEvent).isComposing,
          );
          if (!composingRef.current) refrescar(e.target.value);
        }}
        onCompositionEnd={(e) => refrescar(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setAbierto(true)}
        onBlur={() => {
          setAbierto(false);
          setResaltado(-1);
        }}
        className="rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-highlight"
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {abierto && opciones.length > 0 ? (
        <ul
          id={listaId}
          role="listbox"
          aria-label="Sugerencias de servicios"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
          onMouseDown={(e) => {
            // Keep focus/caret on the input; blur must never change the text.
            e.preventDefault();
          }}
        >
          {opciones.map((opcion, i) => {
            const detalle = desambiguador(opcion);
            const etiqueta = detalle ? `${opcion.nombre} (${detalle})` : opcion.nombre;
            return (
              <li
                key={idsEstables[i]}
                ref={(nodo) => {
                  opcionesRef.current[i] = nodo;
                }}
                id={idsEstables[i]}
                role="option"
                aria-selected={resaltado === i}
                aria-label={`${etiqueta} — ${formatCop(opcion.precio)}`}
                onMouseEnter={() => resaltar(i)}
                onClick={() => aceptar(opcion)}
                className={`flex min-h-11 cursor-pointer flex-col items-start justify-center rounded-md px-3 py-2 text-sm ${
                  resaltado === i
                    ? "bg-accent text-accent-foreground"
                    : "text-popover-foreground hover:bg-muted"
                }`}
              >
                <span className="font-medium">{opcion.nombre}</span>
                <span className="text-xs text-muted-foreground">
                  {detalle ? `${detalle} · ` : ""}
                  {formatCop(opcion.precio)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
