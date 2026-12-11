import { describe, expect, it } from "vitest";
import {
  aplicarSugerencia,
  matchServicios,
  normalizeServicio,
  partirClasesDeTrabajo,
  resolverServicioId,
  type ServicioSugerencia,
} from "./servicio-sugerencias";

const servicios: ServicioSugerencia[] = [
  { id: "corta", nombre: "Corona", precio: "60000", material: "Zirconia" },
  { id: "larga", nombre: "Corona de zirconia", precio: "70000", material: "Zirconia" },
  { id: "duplicada-a", nombre: "Incrustación de cerámica", precio: "80000", material: "E-max" },
  { id: "duplicada-b", nombre: "Incrustación de cerámica", precio: "90000", material: "Zirconia" },
];

describe("partirClasesDeTrabajo", () => {
  it("un texto legacy de un solo segmento produce un detalle", () => {
    expect(partirClasesDeTrabajo("Corona de zirconia")).toEqual([
      "Corona de zirconia",
    ]);
  });

  it("descarta segmentos vacíos y `;` repetidos, recorta espacios", () => {
    expect(
      partirClasesDeTrabajo("  Corona ; ; Puente  ;;;  ; Carilla "),
    ).toEqual(["Corona", "Puente", "Carilla"]);
    expect(partirClasesDeTrabajo(" ; ; ")).toEqual([]);
    expect(partirClasesDeTrabajo("")).toEqual([]);
  });

  it("conserva el texto de cada segmento dentro de la línea", () => {
    expect(partirClasesDeTrabajo("A2 corona;  diente 11 ")).toEqual([
      "A2 corona",
      "diente 11",
    ]);
  });
});

describe("normalizeServicio", () => {
  it("quita tildes, baja a minúsculas y colapsa espacios conservando dígitos", () => {
    expect(normalizeServicio("  Corona   de  ZIRCONIA 11 ")).toBe("corona de zirconia 11");
  });
});

describe("matchServicios", () => {
  it("exige mínimo 2 caracteres", () => {
    expect(matchServicios("c", servicios)).toEqual([]);
    expect(matchServicios("  ", servicios)).toEqual([]);
  });

  it("prefijo de nombre va primero y ordena por nombre más corto", () => {
    expect(matchServicios("corona", servicios).map((s) => s.id)).toEqual([
      "corta",
      "larga",
    ]);
  });

  it("encuentra inicio de palabra y luego contiene, sin fuzzy", () => {
    expect(matchServicios("zirconia", servicios).map((s) => s.id)).toEqual([
      "larga",
    ]);
    expect(matchServicios("de zirconia", servicios).map((s) => s.id)).toEqual([
      "larga",
    ]);
    expect(matchServicios("ceramica", servicios).map((s) => s.id)).toEqual([
      "duplicada-a",
      "duplicada-b",
    ]);
    expect(matchServicios("gsd", servicios)).toEqual([]);
  });

  it("respeta tildes del texto contra nombres sin tilde y limita a 5", () => {
    expect(matchServicios("INCRUSTACIÓN", servicios).map((s) => s.id)).toEqual([
      "duplicada-a",
      "duplicada-b",
    ]);
    const muchos = Array.from({ length: 8 }, (_, i) => ({
      id: `x${i}`,
      nombre: `Corona ${i}`,
      precio: "1",
    }));
    expect(matchServicios("corona", muchos)).toHaveLength(5);
  });
});

describe("aplicarSugerencia", () => {
  it("texto vacío produce el nombre canónico", () => {
    expect(aplicarSugerencia("", "Corona de zirconia")).toBe("Corona de zirconia");
  });

  it("prefijo (con tilde y mayúsculas) se completa al nombre", () => {
    expect(aplicarSugerencia("CORONA DE ZIRCON", "Corona de zirconia")).toBe(
      "Corona de zirconia",
    );
  });

  it("término completo en un segmento es no-op marcado como aplicado", () => {
    expect(
      aplicarSugerencia("Corona de zirconia", "Corona de zirconia"),
    ).toBe("Corona de zirconia");
    expect(
      aplicarSugerencia("Corona; Corona de zirconia", "Corona de zirconia"),
    ).toBe("Corona; Corona de zirconia");
  });

  it("cualquier otro caso agrega con '; ', sin tocar el cursor ni reemplazar compuesto", () => {
    expect(aplicarSugerencia("Corona   ", "Puente")).toBe("Corona; Puente");
    expect(aplicarSugerencia("zirconia", "Corona de zirconia")).toBe(
      "zirconia; Corona de zirconia",
    );
  });

  it("por segmentos: el prefijo del último segmento se completa en su lugar", () => {
    expect(aplicarSugerencia("Corona; coron", "Corona de zirconia")).toBe(
      "Corona; Corona de zirconia",
    );
    expect(aplicarSugerencia("Puente; remo", "Removible")).toBe("Puente; Removible");
  });

  it("por segmentos: un fragmento de búsqueda tras `;` se reemplaza, no queda fantasma", () => {
    expect(
      aplicarSugerencia("Ortodoncia Fija; remo", "Ortodoncia Removible"),
    ).toBe("Ortodoncia Fija; Ortodoncia Removible");
    expect(aplicarSugerencia("Corona; zircon", "Corona de zirconia")).toBe(
      "Corona; Corona de zirconia",
    );
  });

  it("por segmentos: no duplica `;` final ni un nombre ya presente como segmento", () => {
    expect(aplicarSugerencia("Corona;", "Puente")).toBe("Corona; Puente");
    expect(
      aplicarSugerencia("Corona de zirconia; Corona", "Corona de zirconia"),
    ).toBe("Corona de zirconia; Corona");
    expect(aplicarSugerencia("Corona; Puente", "Corona")).toBe("Corona; Puente");
  });
});

describe("resolverServicioId", () => {
  it("coincidencia exacta única resuelve, incluso con tildes y mayúsculas", () => {
    expect(resolverServicioId("  CORONA DE ZIRCONIA ", servicios)).toBe("larga");
  });

  it("duplicado exacto sin aceptación omite", () => {
    expect(resolverServicioId("Incrustación de cerámica", servicios)).toBeUndefined();
  });

  it("aceptado con segmento exacto superviviente resuelve su id", () => {
    expect(
      resolverServicioId("Corona; Incrustación de cerámica", servicios, {
        id: "duplicada-b",
        nombre: "Incrustación de cerámica",
      }),
    ).toBe("duplicada-b");
  });

  it("aceptado cuyo segmento fue editado omite, y legacy sin match omite", () => {
    expect(
      resolverServicioId("Corona; otra cosa", servicios, {
        id: "duplicada-b",
        nombre: "Incrustación de cerámica",
      }),
    ).toBeUndefined();
    expect(resolverServicioId("Trabajo especial sin catálogo", servicios)).toBeUndefined();
  });

  it("un duplicado exacto se resuelve por el mapa de sugerencias aceptadas", () => {
    const aceptados = { "incrustacion de ceramica": "duplicada-b" };
    expect(
      resolverServicioId("Incrustación de cerámica", servicios, null, aceptados),
    ).toBe("duplicada-b");
  });
});
