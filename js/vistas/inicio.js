// Inicio: lo que estás leyendo (en papel y en el lector), lo que sigue y lo que terminaste este año.
import { $, estado, escapar, hace } from "../nucleo.js";
import { construir } from "../modelo.js";
import { tarjetaLeyendo, tarjetaLibro, vacio } from "./piezas.js";

export function pintarInicio() {
  const raiz = $("#vista-inicio");
  const todas = construir();
  const libros = todas.filter((e) => !e.universidad);
  const leyendo = todas.filter((e) => e.estado === "leyendo")
    .sort((a, b) => (b.ultimaVez || "").localeCompare(a.ultimaVez || ""));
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
