"use client";
import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { ActionButton } from "@repo/ui/action-button";
import { Odontograma } from "@repo/ui/components/odontograma";
import type { DoctorOpcion } from "@/lib/data/types";
import { partirClasesDeTrabajo } from "@/lib/servicio-sugerencias";
import { SelectorDientesLista } from "../_components/selector-dientes-lista";
import {
  ServicioInput,
  resolverServicioId,
  type ServicioSugerencia,
} from "../_components/servicio-sugerencias";
import { crearOrden } from "./actions";
import { PacienteCedulaField } from "./_components/paciente-cedula-field";

interface Props {
  doctores: DoctorOpcion[];
  servicios: ServicioSugerencia[];
}

const inputCls =
  "rounded-lg border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-highlight";

export function NuevaOrdenForm({ doctores, servicios }: Props) {
  const [state, formAction, isPending] = useActionState(crearOrden, null);

  const [doctorId, setDoctorId] = useState("");
  const [paciente, setPaciente] = useState({ cedula: "", nombre: "", pacienteId: "" });
  const [clase, setClase] = useState("");
  const [cantidad, setCantidad] = useState(1);
  const [dientes, setDientes] = useState<number[]>([]);
  const [color, setColor] = useState("");
  const [fechaEntrega, setFechaEntrega] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [resumen, setResumen] = useState<string[]>([]);
  // Canonical ids of accepted suggestions, keyed by normalised name; used to
  // disambiguate duplicate exact names when the text is later split.
  const [aceptados, setAceptados] = useState<Record<string, string>>({});

  function limpiarError(clave: string) {
    setErrores((prev) => {
      if (!(clave in prev)) return prev;
      const next = { ...prev };
      delete next[clave];
      return next;
    });
  }

  function aceptarSugerencia(nombre: string, id: string) {
    setAceptados((prev) => ({
      ...prev,
      [nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim()]: id,
    }));
    limpiarError("servicio");
  }

  function validar() {
    const campo: Record<string, string> = {};
    const lista: string[] = [];

    if (!doctorId) {
      campo["doctorId"] = "Selecciona un doctor.";
      lista.push("Selecciona un doctor.");
    }
    if (!paciente.pacienteId && !paciente.cedula.trim()) {
      campo["pacienteCedula"] = "Ingresa la cédula del paciente.";
      lista.push("Ingresa la cédula del paciente.");
    }
    if (!paciente.pacienteId && !paciente.nombre.trim()) {
      campo["pacienteNombre"] = "Ingresa el nombre del paciente.";
      lista.push("Ingresa el nombre del paciente.");
    }
    if (partirClasesDeTrabajo(clase).length === 0) {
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
    if (!color.trim()) {
      campo["color"] = "Indica el color del trabajo.";
      lista.push("Indica el color del trabajo.");
    }
    return { campo, lista };
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const { campo, lista } = validar();
    setErrores(campo);
    setResumen(lista);
    if (lista.length > 0) {
      e.preventDefault();
      return;
    }
    const formData = new FormData(e.currentTarget);
    // One backend detail per `;` segment: expand every indexed field, not
    // just servicioId, or the server action only ever reads index 0.
    partirClasesDeTrabajo(clase).forEach((segmento, i) => {
      formData.set(`servicio_${i}`, segmento);
      formData.set(`cantidad_${i}`, String(cantidad));
      formData.set(`dientes_${i}`, JSON.stringify(dientes));
      formData.set(`color_${i}`, color);
      const id = resolverServicioId(segmento, servicios, null, aceptados);
      if (id) formData.set(`servicioId_${i}`, id);
      else formData.delete(`servicioId_${i}`);
    });
    formAction(formData);
    e.preventDefault();
  }

  const segmentos = partirClasesDeTrabajo(clase);
  const resueltos = segmentos
    .map((segmento) => resolverServicioId(segmento, servicios, null, aceptados))
    .filter(Boolean).length;

  return (
    <form action={formAction} onSubmit={handleSubmit} className="flex flex-col gap-6">
      {resumen.length > 0 && (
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
      )}
      {state?.error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {state.error}
        </p>
      )}

      {/* Doctor */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-title">Doctor</h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="doctorId" className="text-sm font-medium text-body">
            Doctor responsable <span className="text-destructive">*</span>
          </label>
          <select
            id="doctorId"
            name="doctorId"
            value={doctorId}
            onChange={(e) => {
              setDoctorId(e.target.value);
              limpiarError("doctorId");
            }}
            aria-invalid={!!errores["doctorId"]}
            aria-describedby={errores["doctorId"] ? "doctorId-error" : undefined}
            className={inputCls}
          >
            <option value="">Selecciona un doctor</option>
            {doctores.map((d) => (
              <option key={d.id} value={d.id}>
                {d.apellidos}, {d.nombres} — {d.correo}
              </option>
            ))}
          </select>
          {errores["doctorId"] && (
            <p id="doctorId-error" role="alert" className="text-sm text-destructive">
              {errores["doctorId"]}
            </p>
          )}
        </div>
      </div>

      {/* Paciente */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-title">Paciente</h2>
        <PacienteCedulaField
          onFound={() => {}}
          onCleared={() => {}}
          onValueChange={(value) => {
            setPaciente(value);
            if (value.cedula.trim()) limpiarError("pacienteCedula");
            if (value.nombre.trim()) limpiarError("pacienteNombre");
          }}
        />
        {(errores["pacienteCedula"] || errores["pacienteNombre"]) && (
          <div role="alert" className="flex flex-col gap-1">
            {errores["pacienteCedula"] && (
              <p className="text-sm text-destructive">{errores["pacienteCedula"]}</p>
            )}
            {errores["pacienteNombre"] && (
              <p className="text-sm text-destructive">{errores["pacienteNombre"]}</p>
            )}
          </div>
        )}
      </div>

      {/* Clase de trabajo (única) */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-title">Clase de trabajo</h2>
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <label htmlFor="servicio" className="text-sm font-medium text-body">
              Clase de trabajo <span className="text-destructive">*</span>
            </label>
            <ServicioInput
              id="servicio"
              value={clase}
              servicios={servicios}
              onChange={(texto) => {
                setClase(texto);
                limpiarError("servicio");
              }}
              onAccept={aceptarSugerencia}
              invalid={!!errores["servicio"]}
              describedBy={errores["servicio"] ? "servicio-error" : undefined}
            />
            <div className="min-h-10 text-xs text-muted-foreground">
              {servicios.length === 0
                ? "No se pudo cargar el catálogo; escribe la clase de trabajo libremente."
                : "Separa varias clases con ; para crear un trabajo por cada una."}
              {resueltos > 0 && (
                <p>Los precios del catálogo se aplican al crear la orden.</p>
              )}
            </div>
            {errores["servicio"] && (
              <p id="servicio-error" role="alert" className="text-sm text-destructive">
                {errores["servicio"]}
              </p>
            )}
          </div>
          <div className="flex w-24 shrink-0 flex-col gap-1">
            <label htmlFor="cantidad" className="text-sm font-medium text-body">
              Cantidad <span className="text-destructive">*</span>
            </label>
            <input
              id="cantidad"
              name="cantidad_0"
              type="number"
              inputMode="numeric"
              value={cantidad}
              onChange={(e) => {
                setCantidad(Number(e.target.value));
                limpiarError("cantidad");
              }}
              aria-invalid={!!errores["cantidad"]}
              aria-describedby={errores["cantidad"] ? "cantidad-error" : undefined}
              className={inputCls}
            />
            <div className="min-h-10">
              {errores["cantidad"] && (
                <p id="cantidad-error" role="alert" className="text-sm text-destructive">
                  {errores["cantidad"]}
                </p>
              )}
            </div>
          </div>
        </div>

        <input type="hidden" name="servicio_0" value={clase} />
        <input type="hidden" name="dientes_0" value={JSON.stringify(dientes)} />
        <input type="hidden" name="color_0" value={color} />

        {/* Odontograma primero, rejilla numerada debajo. */}
        <div>
          <Odontograma
            idPrefix="detalle_0"
            dientes={dientes}
            color={color}
            onDientesChange={(valor) => {
              setDientes(valor);
              limpiarError("dientes");
            }}
            onColorChange={(valor) => {
              setColor(valor);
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
          error={errores["dientes"]}
        />
        {errores["color"] && (
          <p role="alert" className="text-sm text-destructive">
            {errores["color"]}
          </p>
        )}
      </div>

      {/* Opciones adicionales */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col gap-4">
        <h2 className="font-semibold text-title">Opciones</h2>
        <div className="flex flex-col gap-1">
          <label htmlFor="fechaEntrega" className="text-sm font-medium text-body">
            Fecha de entrega
          </label>
          <input
            id="fechaEntrega"
            name="fechaEntrega"
            type="date"
            value={fechaEntrega}
            onChange={(e) => setFechaEntrega(e.target.value)}
            className={inputCls + " w-48"}
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            id="urgente"
            name="urgente"
            type="checkbox"
            checked={urgente}
            onChange={(e) => setUrgente(e.target.checked)}
            className="rounded border-border"
          />
          <label htmlFor="urgente" className="text-sm font-medium text-body">
            Marcar como urgente
          </label>
        </div>
      </div>

      <div className="flex justify-end">
        <ActionButton type="submit" disabled={isPending}>
          {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden />}
          Crear orden
        </ActionButton>
      </div>
    </form>
  );
}
