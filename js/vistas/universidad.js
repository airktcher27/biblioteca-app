// Universidad: las lecturas de cada semestre, agrupadas por materia (y por clase, si las tienes en carpetas).
import { $, escapar, porcentaje, preferencia, guardarPreferencia, hace } from "../nucleo.js";
import { construir } from "../modelo.js";
import { barra, vacio } from "./piezas.js";

const SWITCH = `<div class="segmentado solo-movil" role="tablist"><button type="button" data-vista="universidad" aria-pressed="true">Lecturas</button><button type="button" data-vista="referencias" aria-pressed="false">Referencias</button></div>`;
let semestre = preferencia("semestre", null);

export function iniciarUniversidad() {
  $("#vista-universidad").addEventListener("click", (e) => {
    const s = e.target.closest("[data-semestre]");
    if (s) { semestre = s.dataset.semestre; guardarPreferencia("semestre", semestre); pintarUniversidad(); }
  });
}

const numSem = (s) => Number((s || "").match(/\d+/)?.[0] || 0);

export function pintarUniversidad() {
  const raiz = $("#vista-universidad");
  const lecturas = construir().filter((e) => e.universidad);
  if (!lecturas.length) {
    raiz.innerHTML = `<div class="cabeza">${SWITCH}<h1 class="solo-escritorio">Universidad</h1></div>` +
      vacio("Sin lecturas todavía", "Aquí aparecen los archivos de <b>Lecturas/Universidad</b> cuando la Estación sube su inventario.");
    return;
  }
  const semestres = [...new Set(lecturas.map((e) => e.semestre).filter(Boolean))].sort((a, b) => numSem(b) - numSem(a));
  const activos = new Set(lecturas.filter((e) => e.digitales[0]?.semestreActivo).map((e) => e.semestre));
  if (!semestres.includes(semestre)) semestre = semestres.find((s) => activos.has(s)) || semestres[0];
  const del = lecturas.filter((e) => e.semestre === semestre);
  const materias = [...new Set(del.map((e) => e.materia))].sort((a, b) => a.localeCompare(b, "es"));

  raiz.innerHTML = `
    <div class="cabeza">
      ${SWITCH}
      <h1 class="solo-escritorio">Universidad</h1>
      <div class="espaciador"></div>
      <div class="chips sin-margen">${semestres.map((s) => `<button class="chip" data-semestre="${escapar(s)}" aria-pressed="${s === semestre}">${escapar(s)}${activos.has(s) ? " · actual" : ""}</button>`).join("")}</div>
    </div>
    <div class="materias">${materias.map((m) => materia(m, del.filter((e) => e.materia === m))).join("")}</div>`;
}

function materia(nombre, lista) {
  const leidas = lista.filter((e) => e.estado === "terminado").length;
  // Subcarpetas dentro de la materia (Clase 1, Clase 2…)
  const grupos = new Map();
  for (const e of lista) {
    const partes = e.digitales[0].carpeta.split("/");
    const sub = partes.slice(3).join(" › ") || "";
    if (!grupos.has(sub)) grupos.set(sub, []);
    grupos.get(sub).push(e);
  }
  const orden = [...grupos.keys()].sort((a, b) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b, "es", { numeric: true })));
  return `<section class="materia">
    <div class="materia-cabeza"><h2>${escapar(nombre)}</h2><span class="contador">${lista.length} lecturas · ${leidas} terminadas</span></div>
    ${orden.map((sub) => `${sub ? `<h3 class="subtitulo">${escapar(sub)}</h3>` : ""}
      ${grupos.get(sub).sort((a, b) => a.titulo.localeCompare(b.titulo, "es")).map(fila).join("")}`).join("")}
  </section>`;
}

function fila(e) {
  const g = e.digitales[0];
  const l = g.lectura || {};
  const av = typeof l.avance === "number" ? l.avance : null;
  return `<button type="button" class="fila-lectura mv-aparece" data-ficha="${escapar(e.id)}">
    <span class="formato">${escapar(g.formato)}</span>
    <span class="fila-texto"><b>${escapar(e.titulo)}</b>
      <small>${[e.autores?.[0], l.ultima_vez ? hace(l.ultima_vez) : "", l.subrayados ? `${l.subrayados} subrayados` : ""].filter(Boolean).map(escapar).join(" · ")}</small></span>
    ${av != null ? `<span class="fila-avance">${barra(av)}<small>${porcentaje(av)}</small></span>` : `<span class="fila-avance"></span>`}
    <span class="punto-lector ${g.enLector ? "si" : ""}" title="${g.enLector ? "En el lector" : "No está en el lector"}"></span>
  </button>`;
}
