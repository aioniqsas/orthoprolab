/** Pure helpers for the free-text service field of an order line. */

export interface ServicioSugerencia {
  id: string;
  nombre: string;
  precio: string;
  material?: string | null;
}

/** Lowercase, NFD without diacritics, spaces collapsed, digits preserved. */
export function normalizeServicio(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** True when `termino` starts at a word boundary of `nombre`. */
function empiezaPalabra(nombre: string, termino: string): boolean {
  if (!termino) return false;
  return nombre.split(" ").some((palabra) => palabra.startsWith(termino));
}

/**
 * Up to five suggestions, in order: name prefix, word start, then contains.
 * Within each strategy: shorter name first, then alphabetical. No fuzzy match.
 * Inactive services are expected to be filtered out by the caller.
 */
export function matchServicios(
  texto: string,
  servicios: readonly ServicioSugerencia[],
): ServicioSugerencia[] {
  const termino = normalizeServicio(texto);
  if (termino.length < 2) return [];

  const estratégia = (s: ServicioSugerencia): number => {
    const nombre = normalizeServicio(s.nombre);
    if (nombre.startsWith(termino)) return 0;
    if (empiezaPalabra(nombre, termino)) return 1;
    if (nombre.includes(termino)) return 2;
    return -1;
  };

  const porEstrategia = new Map<number, ServicioSugerencia[]>();
  for (const servicio of servicios) {
    const nivel = estratégia(servicio);
    if (nivel < 0) continue;
    const grupo = porEstrategia.get(nivel) ?? [];
    grupo.push(servicio);
    porEstrategia.set(nivel, grupo);
  }

  const resultado: ServicioSugerencia[] = [];
  for (const nivel of [0, 1, 2]) {
    const grupo = porEstrategia.get(nivel) ?? [];
    grupo.sort((a, b) => {
      const longitud = a.nombre.length - b.nombre.length;
      return longitud !== 0
        ? longitud
        : a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" });
    });
    for (const servicio of grupo) {
      if (resultado.length >= 5) return resultado;
      resultado.push(servicio);
    }
  }
  return resultado;
}

/**
 * Adds or completes a canonical name in the free text, segment-aware: the
 * last `;` segment is the one being typed, so a prefix there completes in
 * place instead of appending a duplicate fragment. Existing text is never
 * removed; a trailing `;` never doubles.
 */
export function aplicarSugerencia(texto: string, nombreCanonico: string): string {
  if (!nombreCanonico) return texto;
  if (!texto.trim()) return nombreCanonico;
  const canonico = normalizeServicio(nombreCanonico);
  const segmentos = texto.split(";");
  if (segmentos.some((s) => normalizeServicio(s) === canonico)) return texto;
  const ultimo = normalizeServicio(segmentos[segmentos.length - 1] ?? "");
  if (ultimo && canonico.startsWith(ultimo)) {
    const previos = segmentos
      .slice(0, -1)
      .map((s) => s.trim())
      .filter(Boolean);
    return [...previos, nombreCanonico].join("; ");
  }
  // Later segments are search fragments for the next work class: when one
  // matched this suggestion (prefix, word start or contains), completing
  // replaces the fragment instead of leaving it as a phantom segment.
  const hayPrevios = segmentos.slice(0, -1).some((s) => s.trim());
  if (
    hayPrevios &&
    ultimo &&
    (canonico.includes(ultimo) ||
      canonico.split(" ").some((palabra) => palabra.startsWith(ultimo)))
  ) {
    const previos = segmentos
      .slice(0, -1)
      .map((s) => s.trim())
      .filter(Boolean);
    return [...previos, nombreCanonico].join("; ");
  }
  const base = texto.trimEnd().replace(/;+$/, "").trimEnd();
  return base ? `${base}; ${nombreCanonico}` : nombreCanonico;
}

/**
 * Split the single "Clase de trabajo" field into one backend detail per
 * non-empty `;` segment. Text is kept verbatim except for surrounding spaces.
 */
export function partirClasesDeTrabajo(texto: string): string[] {
  return texto
    .split(";")
    .map((segmento) => segmento.trim())
    .filter(Boolean);
}

/** Split a line's text into normalised, non-empty `;` segments. */
function segmentosDe(texto: string): string[] {
  return texto
    .split(";")
    .map((s) => normalizeServicio(s))
    .filter(Boolean);
}

/**
 * Resolve the catalog id to send with a line, or undefined for free text.
 * An accepted suggestion wins only while its exact name survives as a segment.
 * Otherwise a single exact full-text match resolves; duplicates without an
 * acceptance are left as plain text.
 */
export function resolverServicioId(
  texto: string,
  servicios: readonly ServicioSugerencia[],
  aceptado?: { id: string; nombre: string } | null,
  aceptadosPorNombre?: Readonly<Record<string, string>>,
): string | undefined {
  const completo = normalizeServicio(texto);
  const idAceptado =
    aceptado?.id && segmentosDe(texto).includes(normalizeServicio(aceptado.nombre))
      ? aceptado.id
      : aceptadosPorNombre?.[completo];
  if (idAceptado) {
    return servicios.some((s) => s.id === idAceptado) ? idAceptado : undefined;
  }
  if (!completo) return undefined;
  const exactos = servicios.filter((s) => normalizeServicio(s.nombre) === completo);
  return exactos.length === 1 ? exactos[0]!.id : undefined;
}

/** Visible disambiguator for suggestions with the same name. Only the
 * material: the component already renders the formatted price separately. */
export function desambiguador(servicio: ServicioSugerencia): string | null {
  const material = servicio.material?.trim();
  return material ? material : null;
}
