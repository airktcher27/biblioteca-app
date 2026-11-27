// Une lo que guardas en la Biblioteca (obras y ejemplares en papel) con lo que sube la Estación
// (los archivos de tu carpeta Lecturas, con su avance en KOReader) en "entradas" listas para mostrar.
import { estado, plano, CATEGORIAS_BASE } from "./nucleo.js";

// ---------- ISBN ----------
export function normalizarISBN(texto) {
  const s = String(texto ?? "").toUpperCase().replace(/[^0-9X]/g, "");
  if (s.length === 13 && /^\d{13}$/.test(s)) return validoISBN13(s) ? s : null;
  if (s.length === 10 && /^\d{9}[\dX]$/.test(s)) {
    let suma = 0;
    for (let i = 0; i < 10; i++) suma += (s[i] === "X" ? 10 : Number(s[i])) * (10 - i);
    if (suma % 11) return null;
    const base = "978" + s.slice(0, 9);
    return base + digitoISBN13(base);
  }
  return null;
}
function digitoISBN13(doce) {
  let suma = 0;
  for (let i = 0; i < 12; i++) suma += Number(doce[i]) * (i % 2 ? 3 : 1);
  return String((10 - (suma % 10)) % 10);
}
const validoISBN13 = (s) => digitoISBN13(s.slice(0, 12)) === s[12];

// ---------- nombres de archivo → título y autor ----------
const RUIDO = [
  /\s*\((?:z-library|z-lib)[^)]*\)/gi,
  /\s*-\s*libgen\.[a-z]+/gi,
  /\s*\[\d+\]\s*\(r\d[^)]*\)/gi,
  /\s*\(r\d+\.\d+[^)]*\)/gi,
];

export function desdeNombre(archivo, categoria = "") {
  let base = archivo.split("/").pop().replace(/\.[a-z0-9]{2,5}$/i, "");
  for (const r of RUIDO) base = base.replace(r, "");
  base = base.replace(/^\[[^\]]{1,12}\]\s*/, "").replace(/\s*\[[A-Z]{1,5}\]$/, "");
  base = base.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const res = { titulo: base, autores: [], anio: null };
  if (/manga|novelas/i.test(categoria)) return res;
  if (base.includes(" -- ")) {
    const p = base.split(" -- ").map((x) => x.trim());
    res.titulo = p[0];
    if (p[1] && !/^\d{4}/.test(p[1])) res.autores = p[1].split(/;\s*/).filter(Boolean).slice(0, 3);
    const a = p.find((x) => /^\d{4}\b/.test(x));
    if (a) res.anio = Number(a.slice(0, 4));
    return res;
  }
  let m = base.match(/^(.+?) \((\d{4}|s\. f\.)\) - (.+)$/); // Autor (Año) - Título  (lo que deja el renombrador)
  if (m) return { titulo: m[3].replace(/\s*\[[^\]]+\]$/, ""), autores: [m[1]], anio: Number(m[2]) || null };
  m = base.match(/^(.+?) - (.+?)(?: \((\d{4})\))?$/); // Autor - Título (Año)
  if (m && (m[1].includes(",") || m[1].split(" ").length <= 4) && !/^(clase|tomo|cap)/i.test(m[2])) {
    return { titulo: m[2], autores: [m[1]], anio: m[3] ? Number(m[3]) : null };
  }
  m = base.match(/^(.+) \(([^()]{4,60})\)$/); // Título (Autor)
  if (m && !/\d{4}/.test(m[2])) return { titulo: m[1], autores: [m[2]], anio: null };
  return res;
}

export function apellido(nombre) {
  const n = String(nombre ?? "").trim();
  if (!n) return "";
  if (n.includes(",")) return n.split(",")[0].trim();
  const p = n.split(/\s+/);
  return p[p.length - 1];
}

export function autoresTexto(autores) {
  const a = (autores || []).filter(Boolean);
  if (!a.length) return "";
  const bonito = (x) => (x.includes(",") ? x.split(",").slice(1).join(",").trim() + " " + x.split(",")[0].trim() : x);
  return a.length > 2 ? `${bonito(a[0])} y otros` : a.map(bonito).join(" y ");
}

export const portadaISBN = (isbn) => (isbn ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false` : null);

// ---------- archivos digitales (inventario) ----------
// Días sin abrir un archivo para dejar de contarlo como "leyendo" (si no lo marcaste tú).
export const DIAS_ACTIVO = 30;
const reciente = (iso, dias) => !!iso && Date.now() - new Date(iso).getTime() < dias * 864e5;

function estadoDigital(item, rec) {
  if (rec?.estado === "ninguno") return null; // lo quitaste a mano
  if (rec?.estado) return rec.estado;
  const l = item.lectura || {};
  if (l.estado === "complete") return "terminado";
  if (l.estado === "abandoned") return "abandonado";
  if (typeof l.avance === "number") {
    if (l.avance >= 0.995) return "terminado";
    if (l.avance >= 0.01 && reciente(l.ultima_vez, DIAS_ACTIVO)) return "leyendo";
  }
  return null;
}

export function archivosDigitales() {
  const inv = estado.inventario?.archivos || [];
  const vinc = new Map((estado.datos.digitales || []).map((x) => [x.id, x]));
  return inv.filter((a) => a.huella).map((a) => {
    const m = a.metadatos || {};
    const n = desdeNombre(a.archivo, a.categoria);
    const rec = vinc.get(a.huella);
    const titulo = rec?.titulo || m.titulo || n.titulo;
    return {
      huella: a.huella,
      archivo: a.archivo,
      carpeta: a.archivo.split("/").slice(0, -1).join("/"),
      formato: (a.archivo.split(".").pop() || "").toUpperCase(),
      categoria: a.categoria,
      universidad: plano(a.categoria) === "universidad",
      semestre: a.semestre || null,
      materia: a.materia || null,
      semestreActivo: !!a.semestre_activo,
      titulo,
      autores: m.autores?.length ? m.autores : n.autores,
      anio: m.anio || n.anio || null,
      isbn: normalizarISBN(m.isbn),
      doi: m.doi || null,
      revista: m.revista || null,
      editorial: m.editorial || null,
      enLector: !!a.en_lector,
      lectura: a.lectura || null,
      estado: estadoDigital(a, rec),
      rec,
    };
  });
}

// ---------- entradas (lo que se muestra) ----------
export function construir() {
  const d = estado.datos;
  const digitales = archivosDigitales();
  const porObra = new Map(d.obras.map((o) => [o.id, { obra: o, ediciones: [], digitales: [] }]));
  for (const e of d.ediciones) porObra.get(e.obra)?.ediciones.push(e);

  // Vinculación automática: mismo ISBN, o mismo título y apellido del primer autor.
  const porISBN = new Map();
  const porTitulo = new Map();
  for (const [id, x] of porObra) {
    for (const e of x.ediciones) if (e.isbn) porISBN.set(e.isbn, id);
    if (x.obra.deseo?.isbn) porISBN.set(x.obra.deseo.isbn, id);
    porTitulo.set(plano(x.obra.titulo) + "|" + plano(apellido(x.obra.autores?.[0])), id);
  }
  const sueltos = [];
  for (const it of digitales) {
    let obraId = it.rec?.obra || null;
    if (!obraId && !it.rec?.separado && !it.universidad) {
      obraId = (it.isbn && porISBN.get(it.isbn)) || porTitulo.get(plano(it.titulo) + "|" + plano(apellido(it.autores?.[0]))) || null;
      it.automatico = !!obraId;
    }
    if (obraId && porObra.has(obraId)) porObra.get(obraId).digitales.push(it);
    else sueltos.push(it);
  }

  const entradas = [];
  for (const [id, x] of porObra) {
    const o = x.obra;
    const papel = x.ediciones.filter((e) => e.formato !== "digital");
    const conLectura = x.digitales.filter((g) => g.estado === "leyendo").sort((a, b) => (b.lectura?.ultima_vez || "").localeCompare(a.lectura?.ultima_vez || ""));
    let est = o.estado === "ninguno" ? null : o.estado || conLectura[0]?.estado || x.digitales.find((g) => g.estado)?.estado || null;
    let avance = null, fuente = null, ultima = o.actualizado || null;
    const ed = papel.find((e) => e.pagina && e.paginas);
    if (est === "leyendo" && ed && (!conLectura.length || (o.actualizado || "") > (conLectura[0].lectura?.ultima_vez || ""))) {
      avance = Math.min(1, ed.pagina / ed.paginas);
      fuente = "papel";
    } else if (conLectura.length) {
      avance = conLectura[0].lectura?.avance ?? null;
      fuente = "lector";
      ultima = [ultima, conLectura[0].lectura?.ultima_vez].filter(Boolean).sort().pop();
    }
    const isbn = papel.find((e) => e.isbn)?.isbn || x.digitales.find((g) => g.isbn)?.isbn || o.deseo?.isbn || null;
    const deseo = deseoActivo(o, papel, x.digitales);
    const soloDeseo = !!deseo && !papel.length && !x.digitales.length;
    let tapa = papel.some((e) => e.portada === "ninguna") ? null : papel.find((e) => e.portada)?.portada || null;
    if (!tapa && soloDeseo && o.deseo.portada !== "ninguna") tapa = o.deseo.portada || null;
    if (!tapa && !(soloDeseo && o.deseo.portada === "ninguna") && !papel.some((e) => e.portada === "ninguna")) tapa = portadaISBN(isbn);
    entradas.push({
      id: `o:${id}`, tipo: "obra", obra: o, ediciones: papel, digitales: x.digitales,
      titulo: o.titulo, autores: o.autores || [], anio: o.anio || null,
      categoria: o.categoria || x.digitales[0]?.categoria || "Sin categoría",
      estado: est, avance, fuente, ultimaVez: ultima,
      enPapel: papel.length > 0, enLector: x.digitales.some((g) => g.enLector),
      portada: tapa, deseo, soloDeseo,
      universidad: false, fin: o.fin || null, creada: o.creada || null,
    });
  }
  for (const it of sueltos) {
    entradas.push({
      id: `d:${it.huella}`, tipo: "digital", obra: null, ediciones: [], digitales: [it],
      titulo: it.titulo, autores: it.autores || [], anio: it.anio,
      categoria: it.categoria, estado: it.estado,
      avance: it.estado === "leyendo" ? it.lectura?.avance ?? null : null, fuente: "lector",
      ultimaVez: it.lectura?.ultima_vez || null,
      enPapel: false, enLector: it.enLector, portada: portadaISBN(it.isbn), deseo: null, soloDeseo: false,
      universidad: it.universidad, semestre: it.semestre, materia: it.materia, fin: null, creada: null,
    });
  }
  return entradas;
}

// Un deseo deja de estar activo cuando ya tienes el libro en el formato que querías.
export function deseoCumplido(o, papel, digitales) {
  const f = o.deseo?.formato || "papel";
  if (f === "papel") return papel.length > 0;
  if (f === "digital") return digitales.length > 0;
  return papel.length > 0 || digitales.length > 0;
}
function deseoActivo(o, papel, digitales) {
  return o.deseo && !deseoCumplido(o, papel, digitales) ? o.deseo : null;
}

// Subrayados que subió la Estación para los archivos de una entrada (en el orden del libro).
export function subrayadosDe(e) {
  const todos = estado.inventario?.subrayados || {};
  return e.digitales.flatMap((g) => (todos[g.huella] || []).map((s) => ({ ...s, archivo: g.archivo })));
}

// ---------- rutas de lectura ----------
// Un paso apunta a una obra, a un archivo (por su huella) o es solo un texto ("Cap. 3 de …").
export function entradaDePaso(p, entradas) {
  if (p.tipo === "obra") return entradas.find((e) => e.obra?.id === p.ref) || null;
  if (p.tipo === "archivo") return entradas.find((e) => e.digitales.some((g) => g.huella === p.ref)) || null;
  return null;
}
export function pasoHecho(p, e) {
  if (p.hecho) return true;
  return e?.estado === "terminado";
}
export function resumenRuta(r, entradas = construir()) {
  const pasos = (r.pasos || []).map((p, i) => {
    const e = entradaDePaso(p, entradas);
    return { paso: p, i, entrada: e, hecho: pasoHecho(p, e), perdido: p.tipo !== "texto" && !e };
  });
  const hechos = pasos.filter((x) => x.hecho).length;
  const siguiente = pasos.find((x) => !x.hecho && !x.perdido) || null;
  return { pasos, hechos, total: pasos.length, siguiente, avance: pasos.length ? hechos / pasos.length : 0 };
}
export function rutasCon(e) {
  return (estado.datos.rutas || []).map((r) => {
    const i = (r.pasos || []).findIndex((p) => (p.tipo === "obra" && p.ref === e.obra?.id) || (p.tipo === "archivo" && e.digitales.some((g) => g.huella === p.ref)));
    return i >= 0 ? { ruta: r, i } : null;
  }).filter(Boolean);
}

export function buscarEntrada(id) {
  return construir().find((e) => e.id === id) || null;
}

export function categorias(entradas = construir()) {
  const s = new Set(CATEGORIAS_BASE);
  for (const e of entradas) if (!e.universidad && !e.soloDeseo && e.categoria && e.categoria !== "Sin categoría") s.add(e.categoria);
  return [...s].sort((a, b) => a.localeCompare(b, "es"));
}
