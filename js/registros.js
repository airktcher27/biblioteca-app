// Cómo se parte el documento de la Biblioteca en registros para el módulo común (y cómo se rearma).
// Cada obra, cada ejemplar en papel, cada vínculo con un archivo digital, cada ruta de lectura, cada referencia académica
// y cada colección de referencias es un registro aparte.
//
// Las colecciones que esta versión no conoce (las que agregue una versión futura, o otra app como Tesis) se guardan
// tal cual en `otros` y se devuelven igual: así esta versión nunca las borra al guardar.
const CONOCIDAS = new Set(["ajustes", "obras", "ediciones", "digitales", "rutas", "referencias", "colecciones"]);

const sin = (obj, ...claves) => {
  const c = { ...obj };
  for (const k of claves) delete c[k];
  return c;
};

export function aRegistros(d) {
  const r = [];
  r.push({ ...(d.ajustes || {}), col: "ajustes", id: "general" });
  (d.obras || []).forEach((o) => r.push({ ...sin(o, "id"), col: "obras", id: o.id }));
  (d.ediciones || []).forEach((e) => r.push({ ...sin(e, "id"), col: "ediciones", id: e.id }));
  // id = huella del archivo (la misma que usa KOReader), así el vínculo sobrevive a renombres y mudanzas.
  (d.digitales || []).forEach((x) => r.push({ ...sin(x, "id"), col: "digitales", id: x.id }));
  (d.rutas || []).forEach((x) => r.push({ ...sin(x, "id"), col: "rutas", id: x.id }));
  (d.referencias || []).forEach((x) => r.push({ ...sin(x, "id"), col: "referencias", id: x.id }));
  (d.colecciones || []).forEach((x) => r.push({ ...sin(x, "id"), col: "colecciones", id: x.id }));
  (d.otros || []).forEach((x) => { if (x && x.col && x.id && !CONOCIDAS.has(x.col)) r.push({ ...x }); });
  return r;
}

const limpiar = (r, ...extra) => sin(r, "col", "updatedAt", "dev", "deleted", "trash", ...extra);

export function desdeRegistros(registros) {
  const de = (col) => registros.filter((r) => r.col === col && !r.deleted);
  const ajustes = de("ajustes").find((r) => r.id === "general");
  return {
    esquema: 1,
    ajustes: ajustes ? limpiar(ajustes, "id") : undefined,
    obras: de("obras").map((o) => limpiar(o)),
    ediciones: de("ediciones").map((e) => limpiar(e)),
    digitales: de("digitales").map((x) => limpiar(x)),
    rutas: de("rutas").map((x) => limpiar(x)),
    referencias: de("referencias").map((x) => limpiar(x)),
    colecciones: de("colecciones").map((x) => limpiar(x)),
    otros: registros.filter((r) => !r.deleted && !CONOCIDAS.has(r.col)).map((x) => sin(x, "updatedAt", "dev", "deleted", "trash")),
  };
}
