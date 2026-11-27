// Inicio: lo que estás leyendo (en papel y en el lector), lo que sigue y lo que terminaste este año.
import { $, estado, escapar, hace } from "../nucleo.js";
import { construir, resumenRuta } from "../modelo.js";
import { tarjetaLeyendo, tarjetaLibro, vacio } from "./piezas.js";

export function pintarInicio() {
  const raiz = $("#vista-inicio");
  const todas = construir();
  const libros = todas.filter((e) => !e.universidad && !e.soloDeseo);
  // Las lecturas de clase (que se leen por capítulos) no van aquí: tienen su propia pestaña.
  const leyendo = libros.filter((e) => e.estado === "leyendo")
    .sort((a, b) => (b.ultimaVez || "").localeCompare(a.ultimaVez || ""));
  const semana = Date.now() - 7 * 864e5;
  const clase = todas.filter((e) => e.universidad && e.ultimaVez && new Date(e.ultimaVez).getTime() > semana)
    .sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez));
  const porLeer = libros.filter((e) => e.estado === "por-leer");
  const anio = String(new Date().getFullYear());
  const terminados = libros.filter((e) => e.estado === "terminado" &&
    ((e.fin || e.ultimaVez || "").startsWith(anio)));

  const enPapel = libros.filter((e) => e.enPapel).length;
  const digitales = todas.filter((e) => e.digitales.length).length;
  const enLector = todas.filter((e) => e.enLector).length;
  const inv = estado.inventario;

  if (!libros.length && !inv) {
    raiz.innerHTML = `<div class="cabeza"><h1>Tu biblioteca</h1></div>` + vacio(
      "Empieza agregando un libro",
      "Escanea el código de barras de un libro en papel, o conecta la Estación del lector para ver aquí lo que tienes en tu PC y en el PocketBook.",
      `<button class="boton primario" data-accion="agregar">Agregar libro</button>`);
    return;
  }

  raiz.innerHTML = `
    <div class="cabeza">
      <h1>Leyendo ahora</h1>
      <div class="espaciador"></div>
      <span class="resumen-chico">${enPapel} en papel · ${digitales} digitales · ${enLector} en el lector</span>
    </div>
    ${leyendo.length
      ? `<div class="rejilla-leyendo">${leyendo.map(tarjetaLeyendo).join("")}</div>`
      : `<p class="vacio">Nada a medias. Marca un libro como <b>Leyendo</b> desde su ficha, o empieza uno en el lector.</p>`}

    ${clase.length ? `<h2 class="titulo-seccion">De la universidad, esta semana <span class="contador">${clase.length}</span>
        <a href="#universidad" data-vista="universidad" class="ver-todo">Ver todo</a></h2>
      <div class="lista-clase">${clase.slice(0, 6).map((e) => `<button type="button" class="fila-clase" data-ficha="${escapar(e.id)}">
        <b>${escapar(e.titulo)}</b><small>${escapar(e.materia || "")} · ${escapar(hace(e.ultimaVez))}</small></button>`).join("")}</div>` : ""}

    ${seccionRutas(todas)}

    <h2 class="titulo-seccion">Por leer <span class="contador">${porLeer.length}</span></h2>
    ${porLeer.length ? `<div class="carrusel">${porLeer.map(tarjetaLibro).join("")}</div>`
      : `<p class="vacio">Marca libros como <b>Por leer</b> y aparecerán aquí.</p>`}

    <h2 class="titulo-seccion">Terminados en ${anio} <span class="contador">${terminados.length}</span></h2>
    ${terminados.length ? `<div class="carrusel">${terminados.map(tarjetaLibro).join("")}</div>`
      : `<p class="vacio">Todavía ninguno este año.</p>`}

    <p class="ayuda-chica pie-inventario">${inv
      ? `Datos del lector: ${escapar(inv.datos_del_lector ? hace(inv.datos_del_lector) : "sin conectar todavía")} · inventario de la Estación: ${escapar(hace(inv.generado))}`
      : "La Estación todavía no ha subido el inventario de tu carpeta Lecturas."}</p>`;
}

// Lo que sigue en cada ruta que tienes a medias (máximo 4).
function seccionRutas(entradas) {
  const filas = (estado.datos.rutas || []).map((r) => ({ r, s: resumenRuta(r, entradas) }))
    .filter(({ s }) => s.siguiente)
    .sort((a, b) => (b.r.actualizada || b.r.creada || "").localeCompare(a.r.actualizada || a.r.creada || ""))
    .slice(0, 4);
  if (!filas.length) return "";
  return `<h2 class="titulo-seccion">Sigue en tus rutas <a href="#rutas" data-vista="rutas" class="ver-todo">Ver rutas</a></h2>
    <div class="lista-clase">${filas.map(({ r, s }) => {
      const x = s.siguiente;
      const t = x.entrada?.titulo || x.paso.texto;
      const attr = x.entrada ? `data-ficha="${escapar(x.entrada.id)}"` : `data-ir-ruta="${escapar(r.id)}"`;
      return `<button type="button" class="fila-clase" ${attr}>
        <b>${escapar(t)}</b><small>${escapar(r.nombre)} · paso ${x.i + 1} de ${s.total}${x.entrada?.soloDeseo ? " · todavía no lo tienes" : ""}</small></button>`;
    }).join("")}</div>`;
}
