"use client";

/** Permanent dentition, FDI two-digit numbering (mirrors the API contract). */
const DIENTES_FDI = [
  11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 23, 24, 25, 26, 27, 28, 31, 32, 33, 34,
  35, 36, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48,
];

/** Tooth name by FDI unit digit (1–8). */
const NOMBRE_POR_DIGITO: Record<number, string> = {
  1: "Incisivo central",
  2: "Incisivo lateral",
  3: "Canino",
  4: "Primer premolar",
  5: "Segundo premolar",
  6: "Primer molar",
  7: "Segundo molar",
  8: "Tercer molar",
};

/** Quadrant name by FDI tens digit (1–4). */
const CUADRANTE_POR_DIGITO: Record<number, string> = {
  1: "superior derecho",
  2: "superior izquierdo",
  3: "inferior izquierdo",
  4: "inferior derecho",
};

interface Props {
  dientes: number[];
  onChange: (dientes: number[]) => void;
  error?: string;
}

/**
 * Visible, tappable alternative to the odontogram drawing: every FDI number
 * with its tooth name. Shares the same selection state as the drawing.
 * Small screens only: on larger viewports the drawing is big enough and
 * this grid stays hidden.
 */
export function SelectorDientesLista({ dientes, onChange, error }: Props) {
  const seleccionados = new Set(dientes);

  function toggle(numero: number) {
    const next = new Set(seleccionados);
    if (next.has(numero)) {
      next.delete(numero);
    } else {
      next.add(numero);
    }
    onChange([...next].sort((a, b) => a - b));
  }

  return (
    <div className="flex flex-col gap-2 sm:hidden">
      <p className="text-sm font-medium text-body">
        Dientes a trabajar <span className="text-destructive">*</span>
      </p>
      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
        {DIENTES_FDI.map((numero) => {
          const activo = seleccionados.has(numero);
          const nombre = NOMBRE_POR_DIGITO[numero % 10];
          const cuadrante = CUADRANTE_POR_DIGITO[Math.floor(numero / 10)];
          return (
            <button
              key={numero}
              type="button"
              aria-pressed={activo}
              aria-label={`Diente ${numero}: ${nombre} (${cuadrante})`}
              onClick={() => toggle(numero)}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 focus:outline-none focus:ring-2 focus:ring-highlight ${
                activo
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-body hover:border-highlight"
              }`}
            >
              <span className="text-sm font-semibold tabular-nums">{numero}</span>
              <span className="text-center text-[10px] leading-tight">{nombre}</span>
            </button>
          );
        })}
      </div>
      {dientes.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Seleccionados: {[...dientes].sort((a, b) => a - b).join(", ")}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Toca un número para elegir el diente, o márcalo en el dibujo.
        </p>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
