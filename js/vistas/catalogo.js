// Catálogo: todos tus libros (papel y digitales, sin las lecturas de la universidad), con búsqueda y filtros.
import { $, escapar, plano2, preferencia, guardarPreferencia, reordenarVivo } from "../nucleo.js";
import { construir, categorias, autoresTexto } from "../modelo.js";
import { completarTodos } from "../ficha.js";
import { toast } from "../nucleo.js";
import { tarjetaLibro, vacio } from "./piezas.js";

let filtro = preferencia("filtro", "todo");
let orden = preferencia("orden", "titulo");
let texto = "";

const FILTROS_FIJOS = [
  ["todo", "Todo"], ["papel", "En papel"], ["digital", "Digitales"], ["lector", "En el lector"],
  ["leyendo", "Leyendo"], ["por-leer", "Por leer"], ["terminado", "Terminados"],
];

export function iniciarCatalogo() {
  const raiz = $("#vista-catalogo");
  raiz.addEventListener("input", (e) => {
    if (e.target.id !== "buscar") return;
    texto = e.target.value;
    pintarLista();
  });
  raiz.addEventListener("click", (e) => {
    if (e.target.closest("#completar-todos")) {
      const b = e.target.closest("#completar-todos");
      b.disabled = true;
      completarTodos((i, n) => { b.textContent = `Buscando ${i} de ${n}…`; })
        .then(({ hallados, total }) => toast(`Encontré ${hallados} de ${total}`));
      return;
    }
    const f = e.target.closest("[data-filtro]");
    // Al cambiar de filtro los libros que quedan se deslizan a su lugar (lista viva).
    if (f) { filtro = f.dataset.filtro; guardarPreferencia("filtro", filtro); reordenarVivo("#lista-libros > .rejilla-libros", pintarCatalogo); }
  });
  raiz.addEventListener("change", (e) => {
    if (e.target.id !== "orden") return;
    orden = e.target.value;
    guardarPreferencia("orden", orden);
    reordenarVivo("#lista-libros > .rejilla-libros", pintarLista);
  });
}

export function pintarCatalogo() {
  const raiz = $("#vista-catalogo");
  const cats = categorias();
  const sinDatos = construir().filter((e) => e.obra?.sinDatos && !e.soloDeseo).length;
  if (filtro === "sin-datos" && !sinDatos) filtro = "todo";
  const enfocado = document.activeElement?.id === "buscar";
  raiz.innerHTML = `
    <div class="cabeza">
      <h1>Biblioteca</h1>
      <div class="espaciador"></div>
      <button class="boton primario" data-accion="agregar">+ Agregar libro</button>
    </div>
    <div class="controles">
      <input id="buscar" class="buscador" type="search" placeholder="Buscar por título, autor, editorial o traductor…" value="${escapar(texto)}" autocomplete="off">
      <select id="orden" class="selector" aria-label="Ordenar">
        <option value="titulo">Título</option><option value="autor">Autor</option>
        <option value="reciente">Agregados recientes</option><option value="anio">Año</option>
      </select>
    </div>
    <div class="chips">
      ${FILTROS_FIJOS.map(([id, t]) => `<button class="chip" data-filtro="${id}" aria-pressed="${filtro === id}">${t}</button>`).join("")}
      ${sinDatos ? `<button class="chip chip-aviso" data-filtro="sin-datos" aria-pressed="${filtro === "sin-datos"}">Sin datos · ${sinDatos}</button>` : ""}
      <span class="separador"></span>
      ${cats.map((c) => `<button class="chip" data-filtro="cat:${escapar(c)}" aria-pressed="${filtro === "cat:" + c}">${escapar(c)}</button>`).join("")}
    </div>
    ${filtro === "sin-datos" ? `<div class="aviso-sin-datos"><p>Libros que guardaste solo con su ISBN. Puedo volver a buscarlos en todas las fuentes, o abre cada uno para escribir sus datos.</p>
      <button class="boton primario" id="completar-todos">Buscar todos otra vez</button></div>` : ""}
    <p class="contador-resultados" id="contador"></p>
    <div id="lista-libros"></div>`;
  $("#orden").value = orden;
  if (enfocado) { const b = $("#buscar"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  pintarLista();
}

function pasaFiltro(e) {
  if (filtro === "sin-datos") return !!e.obra?.sinDatos;
  if (filtro === "papel") return e.enPapel;
  if (filtro === "digital") return e.digitales.length > 0;
  if (filtro === "lector") return e.enLector;
  if (["leyendo", "por-leer", "terminado"].includes(filtro)) return e.estado === filtro;
  if (filtro.startsWith("cat:")) return e.categoria === filtro.slice(4);
  return true;
}

function pintarLista() {
  const q = plano2(texto).split(" ").filter(Boolean);
  let lista = construir().filter((e) => !e.universidad && !e.soloDeseo).filter(pasaFiltro);
  if (q.length) {
    lista = lista.filter((e) => {
      const hay = plano2([e.titulo, autoresTexto(e.autores), ...(e.autores || []), e.categoria,
        ...e.ediciones.flatMap((x) => [x.editorial, x.traductor, x.isbn]), ...e.digitales.map((g) => g.archivo)].join(" "));
      return q.every((p) => hay.includes(p));
    });
  }
  const cmp = {
    titulo: (a, b) => a.titulo.localeCompare(b.titulo, "es"),
    autor: (a, b) => autoresTexto(a.autores).localeCompare(autoresTexto(b.autores), "es") || a.titulo.localeCompare(b.titulo, "es"),
    reciente: (a, b) => (b.creada || "").localeCompare(a.creada || "") || a.titulo.localeCompare(b.titulo, "es"),
    anio: (a, b) => (b.anio || 0) - (a.anio || 0),
  }[orden];
  lista.sort(cmp);
  $("#contador").textContent = `${lista.length} ${lista.length === 1 ? "libro" : "libros"}`;
  $("#lista-libros").innerHTML = lista.length
    ? `<div class="rejilla-libros">${lista.map((e) => tarjetaLibro(e, "mv-aparece")).join("")}</div>`
    : vacio("No hay nada aquí", q.length ? "Prueba con otras palabras." : "Agrega libros o cambia el filtro.");
}
