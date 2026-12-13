// Núcleo compartido: estado, utilidades y catálogos.

export const VERSION = "0.7.0";
export const ESQUEMA = 1;

// datos: lo que se sincroniza (obras, ediciones en papel, vínculos con archivos digitales).
// inventario: lo que sube la Estación del lector (archivos de tu carpeta Lecturas).
export const estado = { datos: null, inventario: null };

export const ganchos = { guardar: () => {}, pintar: () => {}, toast: () => {}, abrirFicha: () => {}, irA: () => {} };
export const guardar = (o) => ganchos.guardar(o);
export const pintar = () => ganchos.pintar();
export const toast = (t, o) => ganchos.toast(t, o);
export const abrirFicha = (id) => ganchos.abrirFicha(id);
export const irA = (vista, extra) => ganchos.irA(vista, extra);

// ---------- movimiento ----------
// Lista viva (efecto 9): las tarjetas o filas se deslizan a su nuevo lugar cuando la lista cambia
// (otro filtro, otro orden). `cambio` repinta y reemplaza el contenedor `sel`; aquí se conserva el
// contenedor viejo con las piezas nuevas para que Movimiento.reordenar compare posiciones por data-mv-id.
export function reordenarVivo(sel, cambio) {
  const vieja = document.querySelector(sel);
  if (!window.Movimiento || !vieja) { cambio(); return; }
  window.Movimiento.reordenar(vieja, () => {
    cambio();
    const nueva = document.querySelector(sel);
    if (nueva && nueva !== vieja) {
      vieja.className = nueva.className;
      vieja.replaceChildren(...nueva.childNodes);
      nueva.replaceWith(vieja);
    }
  });
}

// ---------- utilidades ----------
export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
export const clonar = (o) => JSON.parse(JSON.stringify(o));

export function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// "Psicología Clínica" → "psicologiaclinica" (para comparar sin tildes, mayúsculas ni signos)
export function plano(s) {
  return String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}
// Igual, pero conservando espacios (para buscar palabras)
export function plano2(s) {
  return String(s ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function preferencia(clave, porDefecto) {
  try {
    const v = localStorage.getItem(`biblioteca:${clave}`);
    return v === null ? porDefecto : JSON.parse(v);
  } catch {
    return porDefecto;
  }
}
export function guardarPreferencia(clave, valor) {
  try { localStorage.setItem(`biblioteca:${clave}`, JSON.stringify(valor)); } catch {}
}

export function numero(texto) {
  const t = String(texto ?? "").trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export const porcentaje = (x) => `${Math.round((x || 0) * 100)} %`;

// ---------- fechas ----------
export function hoyISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export function fechaCorta(iso) {
  if (!iso) return "";
  const d = new Date(iso.length <= 10 ? iso + "T12:00" : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
}
export function hace(iso) {
  if (!iso) return "";
  const d = new Date(iso.length <= 10 ? iso + "T12:00" : iso);
  const s = (Date.now() - d.getTime()) / 1000;
  if (Number.isNaN(s)) return "";
  if (s < 3600) return "hace un rato";
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  const dias = Math.floor(s / 86400);
  if (dias === 1) return "ayer";
  if (dias < 7) return `hace ${dias} días`;
  if (dias < 60) return `hace ${Math.floor(dias / 7)} sem.`;
  return fechaCorta(iso);
}

// ---------- catálogos ----------
export const ESTADOS_LECTURA = {
  "por-leer": "Por leer",
  leyendo: "Leyendo",
  terminado: "Terminado",
  abandonado: "Abandonado",
};

// Categorías por defecto (las mismas carpetas de Lecturas). Se suman las que traiga el inventario.
export const CATEGORIAS_BASE = ["Literatura", "Filosofía-Teoría Politica", "Psicología", "Manga", "Novelas ligeras"];

export const PALETAS = [
  { id: "morado", nombre: "Morado", color: "#7F77DD" },
  { id: "verde", nombre: "Verde", color: "#1D9E75" },
  { id: "azul", nombre: "Azul", color: "#378ADD" },
  { id: "coral", nombre: "Coral", color: "#D85A30" },
  { id: "rosa", nombre: "Rosa", color: "#D4537E" },
  { id: "ambar", nombre: "Ámbar", color: "#BA7517" },
];

// Lo que quieres conseguir: en qué formato y qué tan pronto.
export const FORMATOS_DESEO = { papel: "En papel", digital: "En digital", cualquiera: "Papel o digital" };
export const PRIORIDADES = { 1: "Pronto", 2: "Cuando pueda", 3: "Algún día" };

// Colores de subrayado de KOReader y lo que significa cada uno para ti (los mismos de tus notas HTML).
export const COLORES_SUBRAYADO = {
  purple: { nombre: "Morado", hex: "#8e4ec6", significa: "Ideas centrales" },
  yellow: { nombre: "Amarillo", hex: "#e0b400", significa: "Definiciones" },
  red: { nombre: "Rojo", hex: "#e5484d", significa: "Clave para el parcial" },
  cyan: { nombre: "Cian", hex: "#0fa5c4", significa: "Ejemplo / Otros" },
  gray: { nombre: "Gris", hex: "#8b8d98", significa: "Extras" },
  orange: { nombre: "Naranja", hex: "#f76b15", significa: "" },
  green: { nombre: "Verde", hex: "#30a46c", significa: "" },
  blue: { nombre: "Azul", hex: "#3e63dd", significa: "" },
};
export const colorSubrayado = (c) => COLORES_SUBRAYADO[c === "olive" ? "cyan" : c] || COLORES_SUBRAYADO.yellow;

// "45.900" / "45900" / "$ 45 900" → 45900 (pesos)
export function pesos(texto) {
  const n = Number(String(texto ?? "").replace(/[^0-9]/g, ""));
  return n > 0 ? n : null;
}
export const formatoPesos = (n) => (n ? "$" + Math.round(n).toLocaleString("es-CO") : "");

// Color estable a partir de un texto (para las portadas sin imagen).
export function colorDe(texto) {
  const tonos = ["#534AB7", "#0F6E56", "#185FA5", "#993C1D", "#993556", "#854F0B", "#3B6D11", "#5F5E5A", "#A32D2D", "#0C447C"];
  let h = 0;
  for (const c of String(texto)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return tonos[h % tonos.length];
}
