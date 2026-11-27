// Rutas de lectura: listas ordenadas que mezclan libros en papel, archivos digitales, deseos y pasos de texto.
import { $, estado, escapar, guardar, pintar, toast, nuevoId, plano2, preferencia, guardarPreferencia, porcentaje, FORMATOS_DESEO } from "../nucleo.js";
import { construir, resumenRuta, autoresTexto } from "../modelo.js";
import { enlacesTiendas } from "../isbn.js";
import { portada, barra, vacio } from "./piezas.js";

let abierta = preferencia("ruta-abierta", null);
const ahora = () => new Date().toISOString();
const rutas = () => estado.datos.rutas;
const rutaDe = (id) => rutas().find((r) => r.id === id);

export function abrirRuta(id) {
  abierta = id;
  guardarPreferencia("ruta-abierta", id);
}

function guardarRuta(r) {
  r.actualizada = ahora();
  guardar();
  pintar();
}

// El botón + de abajo (celular): en una ruta abierta agrega un paso; en la lista, crea una ruta.
export function agregarEnRutas() {
  const r = abierta && rutaDe(abierta);
  if (r) abrirDialogoPaso(r); else abrirDialogoRuta(null);
}

export function iniciarRutas() {
  const raiz = $("#vista-rutas");
  raiz.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ruta-accion]");
    if (!b) return;
    e.stopPropagation();
    const r = rutaDe(abierta);
    const i = Number(b.dataset.i);
    switch (b.dataset.rutaAccion) {
      case "abrir": abrirRuta(b.dataset.ruta); pintarRutas(); window.scrollTo(0, 0); break;
      case "volver": abrirRuta(null); pintarRutas(); break;
      case "nueva": abrirDialogoRuta(null); break;
      case "editar": abrirDialogoRuta(r); break;
      case "borrar":
        if (!confirm(`¿Borrar la ruta “${r.nombre}”? Los libros no se tocan.`)) return;
        estado.datos.rutas = rutas().filter((x) => x.id !== r.id);
        abrirRuta(null);
        guardar(); pintar();
        toast("Ruta borrada");
        break;
      case "paso": abrirDialogoPaso(r); break;
      case "subir": case "bajar": {
        const j = b.dataset.rutaAccion === "subir" ? i - 1 : i + 1;
        if (j < 0 || j >= r.pasos.length) return;
        [r.pasos[i], r.pasos[j]] = [r.pasos[j], r.pasos[i]];
        guardarRuta(r);
        break;
      }
      case "quitar":
        if (!confirm("¿Quitar este paso de la ruta?")) return;
        r.pasos.splice(i, 1);
        guardarRuta(r);
        break;
      case "nota": {
        const t = prompt("Nota para este paso (por ejemplo: “solo los capítulos 1 a 4”, “leer junto con…”)", r.pasos[i].nota || "");
        if (t === null) return;
        r.pasos[i].nota = t.trim();
        guardarRuta(r);
        break;
      }
      case "hecho":
        r.pasos[i].hecho = !r.pasos[i].hecho;
        guardarRuta(r);
        break;
      case "a-deseos": {
        const p = r.pasos[i];
        const o = { id: nuevoId(), titulo: p.texto, autores: [], categoria: r.categoria || null, creada: ahora(), actualizado: ahora(),
          deseo: { formato: "papel", prioridad: 2, agregado: ahora() } };
        estado.datos.obras.push(o);
        Object.assign(p, { tipo: "obra", ref: o.id });
        delete p.texto;
        guardarRuta(r);
        toast("Agregado a tus deseos. Ábrelo para escribir el autor o buscar su ISBN.");
        break;
      }
    }
  });
  iniciarDialogos();
}

export function pintarRutas() {
  const raiz = $("#vista-rutas");
  const r = abierta && rutaDe(abierta);
  if (r) return pintarDetalle(raiz, r);
  const entradas = construir();
  const lista = [...rutas()].sort((a, b) => (b.actualizada || b.creada || "").localeCompare(a.actualizada || a.creada || ""));
  raiz.innerHTML = `
    <div class="cabeza"><h1>Rutas de lectura</h1><div class="espaciador"></div>
      <button class="boton primario" data-ruta-accion="nueva">+ Nueva ruta</button></div>
    ${!lista.length ? vacio("Todavía no tienes rutas",
      "Una ruta es una lista en orden de lo que quieres leer sobre un tema: libros en papel, PDFs de tu carpeta Lecturas, cosas que aún no tienes (van a tus deseos) o pasos de texto como “cap. 3 de…”.",
      `<button class="boton primario" data-ruta-accion="nueva">Crear una ruta</button>`)
    : `<div class="rejilla-rutas">${lista.map((x) => tarjetaRuta(x, resumenRuta(x, entradas))).join("")}</div>`}`;
}

function tarjetaRuta(r, s) {
  const tapas = s.pasos.filter((x) => x.entrada).slice(0, 4).map((x) => portada(x.entrada, "mini")).join("");
  const sig = s.siguiente;
  return `<button type="button" class="ruta-tarjeta" data-ruta-accion="abrir" data-ruta="${escapar(r.id)}">
    <div class="ruta-tapas">${tapas || `<span class="ruta-tapas-vacio">Sin libros aún</span>`}</div>
    <b class="ruta-nombre">${escapar(r.nombre)}</b>
    ${r.descripcion ? `<span class="ruta-desc">${escapar(r.descripcion)}</span>` : ""}
    <div class="leyendo-avance">${barra(s.avance)}<small>${s.hechos} de ${s.total}</small></div>
    <span class="detalle">${s.total ? sig ? `Sigue: ${escapar(tituloPaso(sig))}` : s.hechos === s.total ? "Terminada" : "" : "Vacía: agrégale pasos"}</span>
  </button>`;
}

export const tituloPaso = (x) => x.entrada?.titulo || x.paso.texto || "Paso sin título";

function dondeEsta(e) {
  if (!e) return "";
  if (e.soloDeseo) return `<span class="insignia deseo-${escapar(e.deseo.formato)}">Deseo · ${escapar(FORMATOS_DESEO[e.deseo.formato] || "")}</span>`;
  const b = [];
  if (e.enPapel) b.push(`<span class="insignia papel">Papel</span>`);
  const g = e.digitales[0];
  if (g) b.push(`<span class="insignia ${g.enLector ? "lector" : "digital"}" title="${escapar(g.carpeta)}">${escapar(g.formato)} · ${g.enLector ? "en el lector" : "solo en el PC"}</span>`);
  if (e.deseo) b.push(`<span class="insignia deseo-${escapar(e.deseo.formato)}">Lo quieres ${e.deseo.formato === "papel" ? "en papel" : "en digital"}</span>`);
  return b.join("");
}

function pintarDetalle(raiz, r) {
  const s = resumenRuta(r);
  raiz.innerHTML = `
    <div class="cabeza">
      <button class="boton fantasma" data-ruta-accion="volver">‹ Rutas</button>
      <div class="espaciador"></div>
      <button class="boton" data-ruta-accion="editar">Editar</button>
      <button class="boton fantasma peligro" data-ruta-accion="borrar">Borrar</button>
    </div>
    <h1 class="ruta-titulo">${escapar(r.nombre)}</h1>
    ${r.descripcion ? `<p class="ruta-descripcion">${escapar(r.descripcion)}</p>` : ""}
    <div class="ruta-resumen">${barra(s.avance)}<b>${s.hechos} de ${s.total}</b>${s.total ? `<small>${porcentaje(s.avance)}</small>` : ""}</div>
    <ol class="pasos">${s.pasos.map((x) => pasoHTML(x, s)).join("")}</ol>
    <button class="boton primario" data-ruta-accion="paso">+ Agregar paso</button>
    <p class="ayuda-chica">Un paso queda hecho cuando marcas el libro como <b>Terminado</b>, o con la casilla (útil si solo lees unos capítulos).</p>`;
}

function pasoHTML(x, s) {
  const { paso: p, i, entrada: e, hecho } = x;
  const auto = !p.hecho && hecho;
  const esSiguiente = s.siguiente?.i === i;
  const titulo = e ? `<button type="button" class="enlace-titulo" data-ficha="${escapar(e.id)}">${escapar(e.titulo)}</button>`
    : `<b>${escapar(p.texto || "Este libro ya no está en tu biblioteca")}</b>`;
  const lectura = e?.estado === "leyendo" ? `<span class="insignia lector">Leyendo${e.avance != null ? ` · ${porcentaje(e.avance)}` : ""}</span>` : "";
  return `<li class="paso ${hecho ? "hecho" : ""} ${esSiguiente ? "siguiente" : ""}">
    <button type="button" class="paso-check" data-ruta-accion="hecho" data-i="${i}" ${auto ? "disabled title=\"Terminado\"" : ""} aria-pressed="${hecho}" aria-label="Hecho">${hecho ? "✓" : i + 1}</button>
    ${e ? portada(e, "mini") : `<div class="portada mini portada-paso"><span>¶</span></div>`}
    <div class="paso-info">
      ${titulo}
      ${e?.autores?.length ? `<span class="libro-autor">${escapar(autoresTexto(e.autores))}</span>` : ""}
      <span class="insignias">${dondeEsta(e)}${lectura}${esSiguiente ? `<span class="insignia siguiente">Sigue</span>` : ""}</span>
      ${p.nota ? `<small class="paso-nota">${escapar(p.nota)}</small>` : ""}
      ${p.tipo === "texto" ? `<div class="botones-fila">
        <button type="button" class="boton chico" data-ruta-accion="a-deseos" data-i="${i}">Agregar a deseos</button>
        ${enlacesTiendas(p.texto).slice(0, 1).map(([n, u]) => `<a class="boton chico" href="${escapar(u)}" target="_blank" rel="noopener">${n}</a>`).join("")}</div>` : ""}
    </div>
    <div class="paso-acciones">
      <button type="button" class="boton boton-icono fantasma" data-ruta-accion="subir" data-i="${i}" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button>
      <button type="button" class="boton boton-icono fantasma" data-ruta-accion="bajar" data-i="${i}" ${i === s.total - 1 ? "disabled" : ""} aria-label="Bajar">↓</button>
      <button type="button" class="boton boton-icono fantasma" data-ruta-accion="nota" data-i="${i}" aria-label="Nota" title="Nota">✎</button>
      <button type="button" class="boton boton-icono fantasma" data-ruta-accion="quitar" data-i="${i}" aria-label="Quitar" title="Quitar">✕</button>
    </div>
  </li>`;
}

// ---------- diálogos: crear/editar ruta y agregar pasos ----------
let editando = null;
function abrirDialogoRuta(r) {
  editando = r?.id || null;
  const f = $("#form-ruta");
  f.reset();
  f.nombre.value = r?.nombre || "";
  f.descripcion.value = r?.descripcion || "";
  $("#titulo-ruta").textContent = r ? "Editar ruta" : "Nueva ruta";
  $("#dialogo-ruta").showModal();
  f.nombre.focus();
}

let rutaPaso = null;
function abrirDialogoPaso(r) {
  rutaPaso = r.id;
  $("#paso-buscar").value = "";
  $("#paso-titulo").textContent = `Agregar a “${r.nombre}”`;
  pintarOpcionesPaso();
  $("#dialogo-paso").showModal();
  $("#paso-buscar").focus();
}

function pintarOpcionesPaso() {
  const r = rutaDe(rutaPaso);
  if (!r) return;
  const t = $("#paso-buscar").value.trim();
  const q = plano2(t).split(" ").filter(Boolean);
  const ya = new Set(r.pasos.filter((p) => p.tipo !== "texto").map((p) => p.ref));
  const entradas = construir().filter((e) => {
    if (q.length && !q.every((p) => plano2(`${e.titulo} ${e.autores.join(" ")} ${e.digitales.map((g) => g.archivo).join(" ")}`).includes(p))) return false;
    return true;
  }).sort((a, b) => (a.universidad - b.universidad) || a.titulo.localeCompare(b.titulo, "es")).slice(0, 50);
  const fila = (e) => {
    const ref = e.obra ? e.obra.id : e.digitales[0].huella;
    const donde = e.soloDeseo ? "En tus deseos" : [e.enPapel ? "Papel" : "", e.digitales[0] ? `${e.digitales[0].formato} · ${e.digitales[0].carpeta}` : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="fila-elegir" data-paso-tipo="${e.obra ? "obra" : "archivo"}" data-paso-ref="${escapar(ref)}" ${ya.has(ref) ? "disabled" : ""}>
      <b>${escapar(e.titulo)}${ya.has(ref) ? " · ya está" : ""}</b><span>${escapar([autoresTexto(e.autores), donde].filter(Boolean).join(" — "))}</span></button>`;
  };
  $("#paso-lista").innerHTML = (t ? `
      <button type="button" class="fila-elegir fila-nueva" data-paso-nuevo="deseo"><b>+ “${escapar(t)}” a mis deseos y a la ruta</b><span>Algo que todavía no tienes</span></button>
      <button type="button" class="fila-elegir fila-nueva" data-paso-nuevo="texto"><b>+ “${escapar(t)}” como paso de texto</b><span>Un capítulo, un artículo, una película…</span></button>` : "")
    + (entradas.map(fila).join("") || (t ? "" : `<p class="vacio">Tu biblioteca está vacía.</p>`));
}

function iniciarDialogos() {
  $("#form-ruta").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const nombre = f.nombre.value.trim();
    if (!nombre) return;
    let r = editando && rutaDe(editando);
    if (r) Object.assign(r, { nombre, descripcion: f.descripcion.value.trim() });
    else {
      r = { id: nuevoId(), nombre, descripcion: f.descripcion.value.trim(), pasos: [], creada: ahora() };
      rutas().push(r);
      abrirRuta(r.id);
    }
    $("#dialogo-ruta").close();
    guardarRuta(r);
    if (!editando) abrirDialogoPaso(r);
  });
  $("#paso-buscar").addEventListener("input", pintarOpcionesPaso);
  $("#paso-buscar").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("#paso-lista .fila-elegir:not([disabled])")?.click(); }
  });
  $("#paso-lista").addEventListener("click", (e) => {
    const r = rutaDe(rutaPaso);
    const b = e.target.closest(".fila-elegir");
    if (!r || !b || b.disabled) return;
    const t = $("#paso-buscar").value.trim();
    if (b.dataset.pasoNuevo === "texto") r.pasos.push({ id: nuevoId(), tipo: "texto", texto: t });
    else if (b.dataset.pasoNuevo === "deseo") {
      const o = { id: nuevoId(), titulo: t, autores: [], creada: ahora(), actualizado: ahora(),
        deseo: { formato: "papel", prioridad: 2, agregado: ahora() } };
      estado.datos.obras.push(o);
      r.pasos.push({ id: nuevoId(), tipo: "obra", ref: o.id });
    } else r.pasos.push({ id: nuevoId(), tipo: b.dataset.pasoTipo, ref: b.dataset.pasoRef });
    guardarRuta(r);
    $("#paso-buscar").value = "";
    pintarOpcionesPaso();
    $("#paso-buscar").focus();
    toast(`Paso ${r.pasos.length} agregado`);
  });
}
