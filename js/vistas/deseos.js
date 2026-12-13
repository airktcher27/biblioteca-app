// Deseos: lo que quieres conseguir (en papel o en digital) y la bitácora de decisiones de edición.
import { $, estado, escapar, plano2, preferencia, guardarPreferencia, reordenarVivo, FORMATOS_DESEO, PRIORIDADES, pesos, formatoPesos, fechaCorta } from "../nucleo.js";
import { construir, autoresTexto } from "../modelo.js";
import { enlacesTiendas } from "../isbn.js";
import { abrirAgregar, yaLoTengo } from "../ficha.js";
import { portada, vacio, decisionHTML } from "./piezas.js";

let pestana = preferencia("deseos-pestana", "conseguir");
let formato = preferencia("deseos-formato", "todo");
let texto = "";

export function iniciarDeseos() {
  const raiz = $("#vista-deseos");
  raiz.addEventListener("click", (e) => {
    const p = e.target.closest("[data-pestana-deseos]");
    if (p) { pestana = p.dataset.pestanaDeseos; guardarPreferencia("deseos-pestana", pestana); pintarDeseos(); return; }
    const f = e.target.closest("[data-formato-deseo]");
    if (f) { formato = f.dataset.formatoDeseo; guardarPreferencia("deseos-formato", formato); reordenarVivo(".lista-deseos", pintarDeseos); return; }
    const a = e.target.closest("[data-deseo-accion]");
    if (!a) return;
    e.stopPropagation();
    const id = a.dataset.obra;
    if (a.dataset.deseoAccion === "nuevo") abrirAgregar({ modo: "deseo" });
    else if (a.dataset.deseoAccion === "editar") abrirAgregar({ modo: "deseo-editar", obraId: id });
    else if (a.dataset.deseoAccion === "tengo") yaLoTengo(id);
  });
  raiz.addEventListener("input", (e) => {
    if (e.target.id !== "buscar-decisiones") return;
    texto = e.target.value;
    pintarDecisiones();
  });
}

export function pintarDeseos() {
  const raiz = $("#vista-deseos");
  const enfocado = document.activeElement?.id === "buscar-decisiones";
  raiz.innerHTML = `
    <div class="cabeza">
      <h1>Deseos</h1>
      <div class="segmentado" role="tablist">
        <button type="button" data-pestana-deseos="conseguir" aria-pressed="${pestana === "conseguir"}">Por conseguir</button>
        <button type="button" data-pestana-deseos="decisiones" aria-pressed="${pestana === "decisiones"}">Decisiones de edición</button>
      </div>
      <div class="espaciador"></div>
      <button class="boton primario" data-deseo-accion="nuevo">+ Agregar deseo</button>
    </div>
    <div id="deseos-contenido"></div>`;
  if (pestana === "decisiones") {
    $("#deseos-contenido").innerHTML = `
      <input id="buscar-decisiones" class="buscador" type="search" placeholder="Buscar por título, autor, editorial o traductor…" value="${escapar(texto)}" autocomplete="off">
      <p class="ayuda-chica">Qué edición elegiste de cada libro y por qué, y cuáles descartaste. Se anota desde la ficha de cada libro.</p>
      <div id="lista-decisiones"></div>`;
    if (enfocado) { const b = $("#buscar-decisiones"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
    pintarDecisiones();
  } else pintarConseguir();
}

function pintarConseguir() {
  const todos = construir().filter((e) => e.deseo);
  const pasa = (e) => formato === "todo" || e.deseo.formato === formato || e.deseo.formato === "cualquiera";
  const lista = todos.filter(pasa).sort((a, b) =>
    (a.deseo.prioridad || 2) - (b.deseo.prioridad || 2) || (b.deseo.agregado || "").localeCompare(a.deseo.agregado || ""));
  const enPapel = todos.filter((e) => e.deseo.formato !== "digital");
  const total = enPapel.reduce((s, e) => s + (pesos(e.deseo.precio) || 0), 0);
  const conPrecio = enPapel.filter((e) => pesos(e.deseo.precio)).length;
  const n = (f) => todos.filter((e) => e.deseo.formato === f || e.deseo.formato === "cualquiera").length;
  $("#deseos-contenido").innerHTML = !todos.length
    ? vacio("Nada en la lista", "Agrega libros que quieres conseguir: escanéalos en una librería, o desde la ficha de un PDF que ya tienes, con <b>Lo quiero en papel</b>.",
      `<button class="boton primario" data-deseo-accion="nuevo">Agregar deseo</button>`)
    : `<div class="chips">
        <button class="chip" data-formato-deseo="todo" aria-pressed="${formato === "todo"}">Todo · ${todos.length}</button>
        <button class="chip" data-formato-deseo="papel" aria-pressed="${formato === "papel"}">En papel · ${n("papel")}</button>
        <button class="chip" data-formato-deseo="digital" aria-pressed="${formato === "digital"}">En digital · ${n("digital")}</button>
        ${total ? `<span class="resumen-chico total-deseos">En papel suman <b>${formatoPesos(total)}</b>${conPrecio < enPapel.length ? ` (${conPrecio} de ${enPapel.length} con precio)` : ""}</span>` : ""}
      </div>
      <div class="lista-deseos">${lista.map(filaDeseo).join("") || `<p class="vacio">Nada en este formato.</p>`}</div>
      <p class="ayuda-chica">Lo que pides en digital sale solo de aquí cuando el archivo llega a tu carpeta Lecturas y se une con su ficha (mismo ISBN, o mismo título y autor).</p>`;
}

function filaDeseo(e) {
  const d = e.deseo;
  const o = e.obra;
  const elegida = o.decision?.elegida || {};
  const edicion = [d.editorial || elegida.editorial, d.traductor || elegida.traductor ? `trad. ${d.traductor || elegida.traductor}` : ""].filter(Boolean).join(" · ");
  const tiene = d.formato === "papel" && e.digitales.length ? `<span class="insignia digital">Ya lo tienes en ${escapar(e.digitales[0].formato)}</span>`
    : d.formato === "digital" && e.enPapel ? `<span class="insignia papel">Ya lo tienes en papel</span>` : "";
  const busqueda = d.isbn || [e.titulo, autoresTexto(e.autores)].filter(Boolean).join(" ");
  const tiendas = enlacesTiendas(busqueda);
  return `<div class="deseo mv-aparece" data-ficha="${escapar(e.id)}" data-mv-id="${escapar(e.id)}">
    ${portada(e, "chica")}
    <div class="deseo-info">
      <b>${escapar(e.titulo)}</b>
      <span class="libro-autor">${escapar(autoresTexto(e.autores))}</span>
      <span class="insignias">
        <span class="insignia deseo-${escapar(d.formato || "papel")}">${escapar(FORMATOS_DESEO[d.formato] || FORMATOS_DESEO.papel)}</span>
        <span class="insignia prioridad-${d.prioridad || 2}">${escapar(PRIORIDADES[d.prioridad || 2])}</span>
        ${tiene}
      </span>
      ${edicion ? `<small>${escapar(edicion)}</small>` : ""}
      ${d.nota ? `<small class="deseo-nota">${escapar(d.nota)}</small>` : ""}
    </div>
    <div class="deseo-lado">
      ${pesos(d.precio) ? `<b class="precio">${formatoPesos(pesos(d.precio))}</b>` : ""}
      <div class="botones-fila">
        ${tiendas.slice(0, 1).map(([n, u]) => `<a class="boton chico" href="${escapar(u)}" target="_blank" rel="noopener" data-deseo-accion="tienda">${n}</a>`).join("")}
        <button type="button" class="boton chico" data-deseo-accion="editar" data-obra="${escapar(o.id)}">Editar</button>
        <button type="button" class="boton chico primario" data-deseo-accion="tengo" data-obra="${escapar(o.id)}">Ya lo tengo</button>
      </div>
    </div>
  </div>`;
}

function pintarDecisiones() {
  const q = plano2(texto).split(" ").filter(Boolean);
  const entradas = construir().filter((e) => e.obra?.decision);
  const lista = entradas.filter((e) => {
    if (!q.length) return true;
    const dd = e.obra.decision;
    const hay = plano2([e.titulo, ...(e.autores || []), dd.motivo, dd.elegida?.editorial, dd.elegida?.traductor,
      ...(dd.descartadas || []).flatMap((x) => [x.editorial, x.traductor, x.motivo])].join(" "));
    return q.every((p) => hay.includes(p));
  }).sort((a, b) => (b.obra.decision.fecha || "").localeCompare(a.obra.decision.fecha || ""));
  $("#lista-decisiones").innerHTML = !entradas.length
    ? vacio("Todavía no hay decisiones", "Abre un libro (o un deseo) y toca <b>Anotar decisión de edición</b>: qué edición o traducción elegiste, por qué, y cuáles descartaste.")
    : lista.map((e) => `<button type="button" class="decision-fila" data-ficha="${escapar(e.id)}">
        <div class="decision-cabeza"><b>${escapar(e.titulo)}</b><span class="libro-autor">${escapar(autoresTexto(e.autores))}</span>
          <small>${escapar(fechaCorta(e.obra.decision.fecha))}</small></div>
        ${decisionHTML(e.obra.decision)}
      </button>`).join("") || `<p class="vacio">Nada coincide.</p>`;
}
