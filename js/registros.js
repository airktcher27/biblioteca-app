// Cómo se parte el documento de la Biblioteca en registros para el módulo común (y cómo se rearma).
// Cada obra, cada ejemplar en papel, cada vínculo con un archivo digital y cada ruta de lectura es un registro aparte.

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
  };
}
