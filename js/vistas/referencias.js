// Referencias: tus fuentes académicas con su cita APA 7, la matriz de literatura y el puente con Notas, Eco y Tesis.
// Se agregan por DOI, PMID, ISBN o título (Crossref, PubMed, OpenAlex, Open Library). Nada se inventa: lo que no
// viene de una base queda como «sin comprobar».
import { $, $$, estado, escapar, guardar, pintar, toast, abrirFicha, nuevoId, preferencia, guardarPreferencia, plano2 } from "../nucleo.js";
import { archivosDigitales, construir } from "../modelo.js";
import * as R from "../referencias.js";
import * as A from "../academico.js";
import { xlsx } from "../oficina.js";
import { registrosDe, escribirEn, urlApp, TEXTO_SUBIDA } from "../otras-apps.js";
import { buscarEnEco, abrirEnEco, ecoPosible, NOMBRES_ECO } from "../eco.js";

let pestana = preferencia("ref-pestana", "lista"); // lista | matriz | lecturas
let texto = "";
let coleccion = preferencia("ref-coleccion", "todas");
let etiqueta = "";
let soloPendientes = false;

const refs = () => estado.datos.referencias;
const cols = () => estado.datos.colecciones;
const buscarRef = (id) => refs().find((r) => r.id === id);
const ahora = () => new Date().toISOString();
const correo = () => preferencia("correo-academico", "");
A.configurarAcademico({ correo: correo() });

// ---------- copiar ----------
async function copiar(textoPlano, html) {
  try {
    if (html && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([textoPlano], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]);
    } else await navigator.clipboard.writeText(textoPlano);
    return true;
  } catch {
    const t = document.createElement("textarea");
    t.value = textoPlano;
    document.body.append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    return ok;
  }
}
function descargar(nombre, contenido, tipo) {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

// ---------- filtros ----------
function filtradas() {
  const t = plano2(texto);
  return refs().filter((r) => {
    if (coleccion !== "todas" && !(r.colecciones || []).includes(coleccion)) return false;
    if (etiqueta && !(r.etiquetas || []).includes(etiqueta)) return false;
    if (soloPendientes && R.matrizLlena(r) >= 1 && r.verificado) return false;
    if (!t) return true;
    const hay = plano2([r.titulo, R.autoresATexto(r.autores), r.anio, r.revista, r.libro, r.clave, r.doi, (r.etiquetas || []).join(" "), r.resumen].join(" "));
    return t.split(" ").every((w) => hay.includes(w));
  });
}
const sufijosDe = () => R.sufijos(refs());

// ---------- vista ----------
export function iniciarReferencias() {
  const raiz = $("#vista-referencias");
  raiz.addEventListener("click", alClic);
  raiz.addEventListener("input", (e) => {
    if (e.target.id === "buscar-refs") { texto = e.target.value; pintarContenido(); }
  });
  raiz.addEventListener("change", alCambiarMatriz);
  iniciarDialogoAgregar();
  iniciarDialogoEditor();
}

export function pintarReferencias() {
  const raiz = $("#vista-referencias");
  if (coleccion !== "todas" && !cols().some((c) => c.id === coleccion)) coleccion = "todas";
  const enfocado = document.activeElement?.id === "buscar-refs";
  const etiquetas = [...new Set(refs().flatMap((r) => r.etiquetas || []))].sort((a, b) => a.localeCompare(b, "es"));
  raiz.innerHTML = `
    <div class="cabeza">
      <div class="segmentado solo-movil" role="tablist">
        <button type="button" data-vista="universidad" aria-pressed="false">Lecturas</button>
        <button type="button" data-vista="referencias" aria-pressed="true">Referencias</button>
      </div>
      <h1 class="solo-escritorio">Referencias</h1>
      <div class="segmentado" role="tablist">
        <button type="button" data-ref-pestana="lista" aria-pressed="${pestana === "lista"}">Lista</button>
        <button type="button" data-ref-pestana="matriz" aria-pressed="${pestana === "matriz"}">Matriz</button>
        <button type="button" data-ref-pestana="lecturas" aria-pressed="${pestana === "lecturas"}">Tus PDF</button>
      </div>
      <div class="espaciador"></div>
      <details class="desplegable">
        <summary class="boton">Exportar</summary>
        <div class="desplegable-panel">
          <button type="button" class="boton fantasma" data-ref-exportar="apa">Copiar lista APA 7</button>
          <button type="button" class="boton fantasma" data-ref-exportar="bib">BibTeX (.bib)</button>
          <button type="button" class="boton fantasma" data-ref-exportar="ris">RIS (Zotero, Mendeley)</button>
          <button type="button" class="boton fantasma" data-ref-exportar="xlsx">Matriz en Excel</button>
          <button type="button" class="boton fantasma" data-ref-exportar="csv">Matriz en CSV</button>
          <p class="ayuda-chica">Exporta lo que estás viendo (colección y filtros).</p>
        </div>
      </details>
      <button class="boton primario" data-ref-accion="agregar">+ Agregar referencia</button>
    </div>
    <input id="buscar-refs" class="buscador" type="search" placeholder="Buscar por autor, título, año, revista, clave o etiqueta…" value="${escapar(texto)}" autocomplete="off">
    <div class="chips">
      <button class="chip" data-ref-coleccion="todas" aria-pressed="${coleccion === "todas"}">Todas · ${refs().length}</button>
      ${cols().slice().sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((c) => `<button class="chip" data-ref-coleccion="${escapar(c.id)}" aria-pressed="${coleccion === c.id}" style="--c:${escapar(c.color || "")}">${escapar(c.nombre)} · ${refs().filter((r) => (r.colecciones || []).includes(c.id)).length}</button>`).join("")}
      <button class="chip" data-ref-accion="nueva-coleccion" title="Nueva colección">+ Colección</button>
      ${coleccion !== "todas" ? `<button class="chip" data-ref-accion="editar-coleccion" title="Renombrar o borrar esta colección">✎</button>` : ""}
    </div>
    ${etiquetas.length ? `<div class="chips">${etiquetas.map((t) => `<button class="chip chico" data-ref-etiqueta="${escapar(t)}" aria-pressed="${etiqueta === t}">#${escapar(t)}</button>`).join("")}
      <button class="chip chico" data-ref-accion="pendientes" aria-pressed="${soloPendientes}">Falta matriz o comprobar</button></div>` : ""}
    <div id="refs-contenido"></div>`;
  if (enfocado) { const b = $("#buscar-refs"); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
  pintarContenido();
}

function pintarContenido() {
  const c = $("#refs-contenido");
  if (!c) return;
  if (pestana === "matriz") c.innerHTML = htmlMatriz();
  else if (pestana === "lecturas") c.innerHTML = htmlLecturas();
  else c.innerHTML = htmlLista();
}

function htmlLista() {
  const lista = filtradas();
  if (!refs().length) {
    return `<div class="vacio-grande"><b>Aún no tienes referencias</b>
      <p>Pega un DOI, un PMID de PubMed, un ISBN o el título de un artículo y te armo la cita en APA 7. También puedes ponerle DOI a los PDF de tu carpeta Universidad en «Tus PDF».</p>
      <button class="boton primario" data-ref-accion="agregar">+ Agregar referencia</button></div>`;
  }
  if (!lista.length) return `<p class="vacio">Nada coincide con la búsqueda.</p>`;
  const suf = sufijosDe();
  return `<p class="contador">${lista.length} ${lista.length === 1 ? "referencia" : "referencias"} · orden APA</p>
    <div class="lista-refs">${R.ordenarAPA(lista).map((r) => tarjeta(r, suf.get(r.id) || "")).join("")}</div>`;
}

function tarjeta(r, sufijo) {
  const llena = R.matrizLlena(r);
  const colecciones = (r.colecciones || []).map((id) => cols().find((c) => c.id === id)).filter(Boolean);
  const b = [];
  if (r.verificado) b.push(`<span class="insignia bien" title="Los datos vienen de ${escapar(r.verificado.por)}">Comprobada</span>`);
  else b.push(`<span class="insignia cuidado" title="Escrita a mano o sin DOI/PMID: revísala">Sin comprobar</span>`);
  if (r.pmid) b.push(`<span class="insignia">PubMed</span>`);
  if (r.huella) b.push(`<span class="insignia lector">PDF</span>`);
  if (Object.keys(r.propuesto || {}).length) b.push(`<span class="insignia" title="Hay campos que propuso Claude y no has revisado">Propuesto por Claude</span>`);
  b.push(`<span class="insignia" title="Población, muestra, diseño y hallazgo">Matriz ${Math.round(llena * 4)}/4</span>`);
  return `<article class="ref mv-aparece">
    <p class="ref-apa">${R.apaHTML(r, { sufijo })}</p>
    <div class="ref-pie">
      <code class="clave">@${escapar(r.clave)}</code>
      ${colecciones.map((c) => `<span class="chip chico estatico" style="--c:${escapar(c.color || "")}">${escapar(c.nombre)}</span>`).join("")}
      <span class="insignias">${b.join("")}</span>
      <span class="espaciador"></span>
      <button class="boton chico" data-ref-copiar="apa" data-ref="${escapar(r.id)}" title="Copiar en APA 7 (con cursivas)">Copiar APA</button>
      <button class="boton chico" data-ref-copiar="cita" data-ref="${escapar(r.id)}" title="Copiar la cita en el texto">Cita</button>
      <button class="boton chico" data-ref-abrir="${escapar(r.id)}">Abrir</button>
    </div>
  </article>`;
}

// ---------- matriz ----------
function htmlMatriz() {
  const lista = R.ordenarAPA(filtradas());
  if (!lista.length) return `<p class="vacio">${refs().length ? "Nada coincide con la búsqueda." : "Agrega referencias para armar tu matriz de literatura."}</p>`;
  const celda = (r, k) => {
    const v = (r.matriz || {})[k] ?? "";
    const prop = r.propuesto?.[k];
    const marca = prop ? `<button class="aceptar-propuesto" data-ref-aceptar="${escapar(r.id)}" data-campo="${k}" title="Lo propuso ${escapar(prop === "claude" ? "Claude" : prop)}. Tócalo para dejarlo como revisado.">Claude ✓</button>` : "";
    if (k === "relevancia") {
      return `<td><select data-ref-matriz="${escapar(r.id)}" data-campo="relevancia">${Object.entries(R.RELEVANCIA).map(([n, t]) => `<option value="${n}" ${Number(v || 0) === Number(n) ? "selected" : ""}>${t}</option>`).join("")}</select>${marca}</td>`;
    }
    return `<td class="${prop ? "propuesto" : ""}"><textarea rows="2" data-ref-matriz="${escapar(r.id)}" data-campo="${k}" aria-label="${escapar(k)}">${escapar(v)}</textarea>${marca}</td>`;
  };
  return `<p class="ayuda-chica">Escribe en cada celda: se guarda solo. Lo que Claude te propone queda marcado hasta que lo revises.</p>
  <div class="tabla-matriz-caja"><table class="tabla-matriz">
    <thead><tr><th class="fija">Fuente</th>${R.MATRIZ.map(([, n]) => `<th>${escapar(n)}</th>`).join("")}</tr></thead>
    <tbody>${lista.map((r) => `<tr>
      <th class="fija" scope="row"><button class="enlace" data-ref-abrir="${escapar(r.id)}">${escapar(R.filaMatriz(r).autor || r.titulo.slice(0, 40))} (${escapar(R.filaMatriz(r).anio)})</button><small>${escapar(r.titulo.length > 80 ? r.titulo.slice(0, 80) + "…" : r.titulo)}</small></th>
      ${R.MATRIZ.map(([k]) => celda(r, k)).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

function alCambiarMatriz(e) {
  const el = e.target.closest("[data-ref-matriz]");
  if (!el) return;
  const r = buscarRef(el.dataset.refMatriz);
  if (!r) return;
  r.matriz ||= {};
  const k = el.dataset.campo;
  r.matriz[k] = k === "relevancia" ? Number(el.value) : el.value.trim();
  if (r.propuesto?.[k]) delete r.propuesto[k];
  r.actualizado = ahora();
  guardar();
  el.closest("td")?.classList.remove("propuesto");
  el.parentElement.querySelector(".aceptar-propuesto")?.remove();
}

// ---------- tus PDF ----------
function htmlLecturas() {
  const conRef = new Set(refs().map((r) => r.huella).filter(Boolean));
  const archivos = archivosDigitales().filter((a) => (a.universidad || a.doi) && /PDF|EPUB|DJVU/.test(a.formato));
  if (!estado.inventario) return `<p class="vacio">Aquí aparecen los PDF de tu carpeta Universidad cuando la Estación del lector sube su inventario.</p>`;
  const sin = archivos.filter((a) => !conRef.has(a.huella));
  const t = plano2(texto);
  const lista = sin.filter((a) => !t || plano2(`${a.titulo} ${(a.autores || []).join(" ")} ${a.materia || ""}`).includes(t));
  return `<p class="ayuda-chica">Archivos de tus lecturas que todavía no tienen referencia. Busco el DOI por el título en Crossref y tú eliges el correcto; así la cita queda unida a su PDF.</p>
    <p class="contador">${sin.length} sin referencia · ${archivos.length - sin.length} ya unidos</p>
    ${lista.length ? `<div class="lista-pdf">${lista.slice(0, 200).map((a) => `<div class="fila-pdf mv-aparece">
      <span class="formato">${escapar(a.formato)}</span>
      <span class="fila-texto"><b>${escapar(a.titulo)}</b><small>${escapar([(a.autores || [])[0], a.anio, a.materia, a.semestre].filter(Boolean).join(" · "))}</small></span>
      ${a.doi ? `<button class="boton chico primario" data-ref-pdf-doi="${escapar(a.huella)}">Usar su DOI</button>` : ""}
      <button class="boton chico" data-ref-pdf-buscar="${escapar(a.huella)}">Buscar DOI</button>
      <button class="boton chico fantasma" data-ref-pdf-mano="${escapar(a.huella)}" title="Libros, capítulos o textos sin DOI">A mano</button>
    </div>`).join("")}</div>` : `<p class="vacio">${sin.length ? "Nada coincide con la búsqueda." : "Todos tus PDF de Universidad ya tienen referencia."}</p>`}`;
}
const archivoDe = (huella) => archivosDigitales().find((a) => a.huella === huella);

// ---------- clics ----------
async function alClic(e) {
  const t = e.target;
  const pest = t.closest("[data-ref-pestana]");
  if (pest) { pestana = pest.dataset.refPestana; guardarPreferencia("ref-pestana", pestana); pintarReferencias(); return; }
  const col = t.closest("[data-ref-coleccion]");
  if (col) { coleccion = col.dataset.refColeccion; guardarPreferencia("ref-coleccion", coleccion); pintarReferencias(); return; }
  const et = t.closest("[data-ref-etiqueta]");
  if (et) { etiqueta = etiqueta === et.dataset.refEtiqueta ? "" : et.dataset.refEtiqueta; pintarReferencias(); return; }
  const ab = t.closest("[data-ref-abrir]");
  if (ab) { abrirReferencia(ab.dataset.refAbrir); return; }
  const cp = t.closest("[data-ref-copiar]");
  if (cp) {
    const r = buscarRef(cp.dataset.ref);
    const sufijo = sufijosDe().get(r.id) || "";
    if (cp.dataset.refCopiar === "apa") { await copiar(R.apaTexto(r, { sufijo }), R.apaHTML(r, { sufijo })); toast("Referencia copiada en APA 7"); }
    else { const c = R.citaParentetica([{ ref: r, sufijo }]); await copiar(c); toast(`Copiado: ${c}`); }
    return;
  }
  const ac = t.closest("[data-ref-aceptar]");
  if (ac) {
    const r = buscarRef(ac.dataset.refAceptar);
    if (r?.propuesto) { delete r.propuesto[ac.dataset.campo]; r.actualizado = ahora(); guardar(); }
    ac.closest("td")?.classList.remove("propuesto");
    ac.remove();
    return;
  }
  const ex = t.closest("[data-ref-exportar]");
  if (ex) { t.closest("details")?.removeAttribute("open"); exportar(ex.dataset.refExportar); return; }
  const pd = t.closest("[data-ref-pdf-doi]");
  if (pd) { const a = archivoDe(pd.dataset.refPdfDoi); abrirAgregarReferencia({ entrada: a.doi, huella: a.huella, buscar: true }); return; }
  const pb = t.closest("[data-ref-pdf-buscar]");
  if (pb) { const a = archivoDe(pb.dataset.refPdfBuscar); abrirAgregarReferencia({ entrada: [a.titulo, (a.autores || [])[0]].filter(Boolean).join(" "), huella: a.huella, buscar: true, anio: a.anio }); return; }
  const pm = t.closest("[data-ref-pdf-mano]");
  if (pm) {
    const a = archivoDe(pm.dataset.refPdfMano);
    abrirEditor(R.nuevaReferencia({ tipo: a.isbn ? "libro" : "capitulo", titulo: a.titulo, autores: (a.autores || []).map(R.partirNombre).filter(Boolean), anio: a.anio ? String(a.anio) : "", isbn: a.isbn || "", editorial: a.editorial || "", huella: a.huella, colecciones: coleccion !== "todas" ? [coleccion] : [] }, { id: nuevoId(), existentes: refs().map((r) => r.clave) }), { nueva: true });
    return;
  }
  const acc = t.closest("[data-ref-accion]")?.dataset.refAccion;
  if (acc === "agregar") abrirAgregarReferencia();
  else if (acc === "pendientes") { soloPendientes = !soloPendientes; pintarReferencias(); }
  else if (acc === "nueva-coleccion") {
    const nombre = prompt("Nombre de la colección (por ejemplo, Tesis: apego en adolescentes)");
    if (!nombre?.trim()) return;
    const c = { id: nuevoId(), nombre: nombre.trim().slice(0, 80), color: "", creada: ahora() };
    cols().push(c);
    coleccion = c.id;
    guardar();
    pintarReferencias();
  } else if (acc === "editar-coleccion") {
    const c = cols().find((x) => x.id === coleccion);
    if (!c) return;
    const nombre = prompt("Nuevo nombre. Déjalo vacío para borrar la colección (las referencias no se borran).", c.nombre);
    if (nombre === null) return;
    if (!nombre.trim()) {
      if (!confirm(`¿Borrar la colección «${c.nombre}»? Las referencias siguen en tu lista.`)) return;
      estado.datos.colecciones = cols().filter((x) => x.id !== c.id);
      for (const r of refs()) if ((r.colecciones || []).includes(c.id)) { r.colecciones = r.colecciones.filter((x) => x !== c.id); r.actualizado = ahora(); }
      coleccion = "todas";
    } else c.nombre = nombre.trim().slice(0, 80);
    guardar();
    pintarReferencias();
  }
}

function exportar(tipo) {
  const lista = R.ordenarAPA(filtradas());
  if (!lista.length) { toast("No hay referencias para exportar."); return; }
  const nombre = coleccion !== "todas" ? cols().find((c) => c.id === coleccion)?.nombre || "referencias" : "referencias";
  const archivo = R.textoPlano(nombre).replace(/\s+/g, "-") || "referencias";
  if (tipo === "apa") {
    const items = R.listaReferencias(lista);
    const textoPlano = items.map((x) => x.partes.map((p) => p.t).join("")).join("\n\n");
    const html = items.map((x) => `<p style="margin-left:0.5in;text-indent:-0.5in">${x.partes.map((p) => (p.i ? `<i>${escapar(p.t)}</i>` : escapar(p.t))).join("")}</p>`).join("");
    copiar(textoPlano, html).then(() => toast(`${items.length} referencias copiadas en APA 7, en orden alfabético`));
  } else if (tipo === "bib") descargar(`${archivo}.bib`, R.bibtex(lista), "application/x-bibtex");
  else if (tipo === "ris") descargar(`${archivo}.ris`, R.ris(lista), "application/x-research-info-systems");
  else if (tipo === "csv") descargar(`${archivo}-matriz.csv`, R.csvMatriz(lista), "text/csv");
  else if (tipo === "xlsx") {
    const filas = lista.map((r) => { const f = R.filaMatriz(r); return R.COLUMNAS_MATRIZ.map(([k]) => (k === "anio" && /^\d{4}$/.test(f[k]) ? Number(f[k]) : f[k])); });
    const anchos = R.COLUMNAS_MATRIZ.map(([k]) => ({ clave: 18, autor: 22, anio: 7, titulo: 40, revista: 26, referencia: 60, hallazgo: 40, notas: 30, limitaciones: 30 }[k] || 20));
    descargar(`${archivo}-matriz.xlsx`, xlsx([{ nombre: "Matriz", columnas: R.COLUMNAS_MATRIZ.map(([, n]) => n), filas, anchos }]));
  }
}

// ---------- agregar ----------
let agregar = { huella: "", candidatos: [], elegido: null };
export function abrirAgregarReferencia({ entrada = "", huella = "", buscar = false, anio = "" } = {}) {
  agregar = { huella, candidatos: [], elegido: null, anio };
  const f = $("#form-nueva-ref");
  f.reset();
  f.entrada.value = entrada;
  $("#nueva-ref-resultados").innerHTML = "";
  $("#nueva-ref-estado").textContent = huella ? `Para el archivo «${archivoDe(huella)?.titulo || ""}».` : "";
  $("#boton-nueva-ref-ok").disabled = true;
  $("#dialogo-nueva-ref").showModal();
  if (buscar && entrada) buscarNueva();
  else f.entrada.focus();
}

function iniciarDialogoAgregar() {
  const f = $("#form-nueva-ref");
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.submitter?.value === "ok" && agregar.elegido) { e.preventDefault(); confirmarNueva(); return; }
    buscarNueva();
  });
  $("#boton-nueva-ref-mano").addEventListener("click", () => {
    const v = f.entrada.value.trim();
    const q = R.queEs(v);
    $("#dialogo-nueva-ref").close();
    abrirEditor(R.nuevaReferencia({ titulo: q.clase === "texto" ? v : "", doi: q.clase === "doi" ? q.valor : "", isbn: q.clase === "isbn" ? q.valor : "", pmid: q.clase === "pmid" ? q.valor : "", huella: agregar.huella, colecciones: coleccion !== "todas" ? [coleccion] : [] }, { id: nuevoId(), existentes: refs().map((r) => r.clave) }), { nueva: true });
  });
  $("#nueva-ref-resultados").addEventListener("click", (e) => {
    const b = e.target.closest("[data-candidato]");
    if (!b) return;
    agregar.elegido = agregar.candidatos[Number(b.dataset.candidato)];
    $$("[data-candidato]", $("#nueva-ref-resultados")).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $("#boton-nueva-ref-ok").disabled = false;
    avisarDuplicado(agregar.elegido);
  });
}

function avisarDuplicado(c) {
  const d = R.duplicadoDe({ ...c, id: "" }, refs());
  $("#nueva-ref-estado").innerHTML = d ? `<span class="error-form">Ya la tienes: <button type="button" class="enlace" data-cerrar-y-abrir="${escapar(d.id)}">${escapar(R.apaTexto(d).slice(0, 90))}…</button></span>` : "";
  const enlace = $("[data-cerrar-y-abrir]", $("#nueva-ref-estado"));
  enlace?.addEventListener("click", () => { $("#dialogo-nueva-ref").close(); abrirReferencia(d.id); });
}

async function buscarNueva() {
  const f = $("#form-nueva-ref");
  const v = f.entrada.value.trim();
  const q = R.queEs(v);
  const res = $("#nueva-ref-resultados");
  const est = $("#nueva-ref-estado");
  agregar.candidatos = [];
  agregar.elegido = null;
  $("#boton-nueva-ref-ok").disabled = true;
  if (q.clase === "vacio") return;
  if (q.clase === "url") { est.textContent = "Pega el DOI, el PMID o el título; con un enlace no puedo saber qué es. También puedes llenarla a mano."; return; }
  est.textContent = q.clase === "texto" ? "Buscando por título en Crossref y PubMed…" : `Buscando ${q.clase.toUpperCase()}…`;
  res.innerHTML = "";
  try {
    if (q.clase === "texto") {
      const [cr, pm] = await Promise.allSettled([A.candidatosPorTitulo(v, { anio: agregar.anio }), A.buscarPubMed(v, { max: 3 })]);
      const lista = [...(cr.status === "fulfilled" ? cr.value : []), ...(pm.status === "fulfilled" ? pm.value.resultados.map((x) => ({ ...x, parecido: R.parecido(v, x.titulo) })) : [])];
      const vistos = new Set();
      agregar.candidatos = lista.filter((x) => { const k = x.doi || x.pmid || R.textoPlano(x.titulo); if (vistos.has(k)) return false; vistos.add(k); return true; }).sort((a, b) => b.parecido - a.parecido).slice(0, 6);
      if (cr.status === "rejected" && pm.status === "rejected") throw cr.reason;
    } else {
      const r = await A.buscarIdentificador(q.clase, q.valor);
      if (r) agregar.candidatos = [r];
    }
  } catch (e) {
    est.textContent = e.message || "No pude buscar.";
    return;
  }
  if (!agregar.candidatos.length) { est.textContent = "No encontré nada. Revisa el dato o llénala a mano."; return; }
  est.textContent = agregar.candidatos.length > 1 ? "Elige la que es:" : "";
  res.innerHTML = agregar.candidatos.map((c, i) => `<button type="button" class="candidato" data-candidato="${i}" aria-pressed="false">
    <span class="ref-apa">${R.apaHTML(c)}</span>
    <small>${escapar([c._fuente, c.parecido != null && agregar.candidatos.length > 1 ? `${Math.round(c.parecido * 100)} % parecido` : "", c.pmid ? `PMID ${c.pmid}` : ""].filter(Boolean).join(" · "))}</small></button>`).join("");
  if (agregar.candidatos.length === 1) $("[data-candidato]", res).click();
}

function confirmarNueva() {
  const c = agregar.elegido;
  const { _fuente, parecido, citas, abierto, openalex, ...datos } = c;
  const r = R.nuevaReferencia({ ...datos, huella: agregar.huella || "", colecciones: coleccion !== "todas" ? [coleccion] : [] }, { id: nuevoId(), existentes: refs().map((x) => x.clave), verificadoPor: _fuente });
  if (abierto) r.abierto = abierto;
  $("#dialogo-nueva-ref").close();
  abrirEditor(r, { nueva: true });
}

// ---------- editor ----------
let editando = null; // { r (copia), nueva }
const CAMPOS_TIPO = {
  articulo: [["revista", "Revista"], ["volumen", "Volumen", "corto"], ["numero", "Número", "corto"], ["paginas", "Páginas", "corto"], ["articulo", "Nº de artículo (si no hay páginas)", "corto"]],
  libro: [["editorial", "Editorial"], ["edicion", "Edición (2, 3…)", "corto"], ["editores", "Editores (si es un libro editado; separa con ;)"]],
  capitulo: [["libro", "Título del libro"], ["editores", "Editores del libro (separa con ;)"], ["paginas", "Páginas del capítulo", "corto"], ["edicion", "Edición", "corto"], ["editorial", "Editorial"]],
  tesis: [["grado", "Tipo", "grado"], ["institucion", "Universidad"], ["editorial", "Repositorio (si está publicada)"]],
  informe: [["editorial", "Institución que lo publica"], ["informe", "Número de informe", "corto"]],
  web: [["sitio", "Nombre del sitio"], ["fecha", "Fecha (por ejemplo, 3 de marzo)", "corto"]],
  ponencia: [["revista", "Congreso o actas"], ["editorial", "Organizador o editorial"]],
  otro: [["editorial", "Editorial o fuente"]],
};

export function abrirReferencia(id) {
  const r = buscarRef(id);
  if (r) abrirEditor(JSON.parse(JSON.stringify(r)), { nueva: false });
}

function abrirEditor(r, { nueva }) {
  r.matriz ||= {};
  r.propuesto ||= {};
  editando = { r, nueva };
  pintarEditor();
  $("#dialogo-referencia").showModal();
  cargarConexiones();
}

function pintarEditor() {
  const { r, nueva } = editando;
  const campo = (k, nombre, clase = "") => {
    if (clase === "grado") {
      const ops = ["Tesis de pregrado", "Tesis de maestría", "Tesis doctoral", "Trabajo de grado"];
      return `<label class="campo"><span>${nombre}</span><select name="${k}">${ops.map((o) => `<option ${r.grado === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
    }
    const v = k === "editores" ? R.autoresATexto(r.editores) : r[k] ?? "";
    return `<label class="campo ${clase}"><span>${nombre}</span><input type="text" name="${k}" value="${escapar(v)}" autocomplete="off"></label>`;
  };
  const especificos = (CAMPOS_TIPO[r.tipo] || CAMPOS_TIPO.otro);
  const cortos = especificos.filter((x) => x[2] === "corto");
  const largos = especificos.filter((x) => x[2] !== "corto");
  $("#ref-titulo-dialogo").textContent = nueva ? "Nueva referencia" : "Referencia";
  $("#ref-campos").innerHTML = `
    <div class="ref-vista-previa" id="ref-previa"></div>
    <div class="fila-campos">
      <label class="campo"><span>Tipo</span><select name="tipo">${Object.entries(R.TIPOS).map(([k, n]) => `<option value="${k}" ${r.tipo === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="campo"><span>Año</span><input type="text" name="anio" value="${escapar(r.anio)}" placeholder="2021, s. f. o en prensa" autocomplete="off"></label>
    </div>
    <label class="campo"><span>Título</span><textarea name="titulo" rows="2">${escapar(r.titulo)}</textarea></label>
    <label class="campo"><span>Autores</span><textarea name="autores" rows="2" placeholder="Apellido, Nombres; Apellido, Nombres. Una institución entre llaves: {Organización Mundial de la Salud}">${escapar(R.autoresATexto(r.autores))}</textarea></label>
    ${largos.map(([k, n, c]) => campo(k, n, c)).join("")}
    ${cortos.length ? `<div class="fila-campos ${cortos.length >= 3 ? "tres" : ""}">${cortos.map(([k, n]) => campo(k, n)).join("")}</div>` : ""}
    <div class="fila-campos">
      ${campo("doi", "DOI")}
      ${campo("pmid", "PMID (PubMed)")}
    </div>
    <div class="fila-campos">
      ${campo("isbn", "ISBN")}
      ${campo("url", "Enlace (solo si no hay DOI)")}
    </div>
    <div class="fila-campos">
      <label class="campo"><span>Clave para citar</span><input type="text" name="clave" value="${escapar(r.clave)}" autocomplete="off" spellcheck="false"></label>
      <label class="campo"><span>Etiquetas</span><input type="text" name="etiquetas" value="${escapar((r.etiquetas || []).join(", "))}" placeholder="apego, adolescentes" autocomplete="off"></label>
    </div>
    <div class="campo"><span>Colecciones</span><div class="chips sin-margen">${cols().map((c) => `<button type="button" class="chip" data-ref-col="${escapar(c.id)}" aria-pressed="${(r.colecciones || []).includes(c.id)}">${escapar(c.nombre)}</button>`).join("") || `<span class="ayuda-chica">Crea colecciones desde la lista (por ejemplo, una por proyecto de tesis).</span>`}</div></div>
    <details class="ref-seccion" ${r.resumen ? "" : ""}><summary>Resumen${r.resumen ? "" : " (vacío)"}</summary>
      <textarea name="resumen" rows="6">${escapar(r.resumen)}</textarea></details>
    <details class="ref-seccion" open><summary>Matriz de literatura</summary>
      <div class="fila-campos">
        ${R.MATRIZ.filter(([k]) => ["pais", "muestra"].includes(k)).map(([k, n]) => matrizCampo(k, n, "input")).join("")}
      </div>
      ${R.MATRIZ.filter(([k]) => !["pais", "muestra", "relevancia"].includes(k)).map(([k, n]) => matrizCampo(k, n)).join("")}
      <label class="campo"><span>Relevancia</span><select name="m:relevancia">${Object.entries(R.RELEVANCIA).map(([n, t]) => `<option value="${n}" ${Number(r.matriz.relevancia || 0) === Number(n) ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    </details>
    <details class="ref-seccion" open><summary>Conexiones</summary><div id="ref-conexiones"><p class="ayuda-chica">Cargando…</p></div></details>
    ${r.verificado ? `<p class="ayuda-chica">Datos tomados de ${escapar(r.verificado.por)}${r.verificado.en ? ` el ${escapar(new Date(r.verificado.en).toLocaleDateString("es-CO"))}` : ""}. Si cambias algo a mano, revisa que siga siendo correcto.</p>` : `<p class="ayuda-chica">Sin comprobar en una base. Si tiene DOI o PMID, usa «Comprobar».</p>`}
    <p class="error-form" id="ref-error"></p>`;
  $("#boton-borrar-ref").classList.toggle("oculto", nueva);
  pintarPrevia();
}
function matrizCampo(k, n, tipo = "textarea") {
  const { r } = editando;
  const v = r.matriz[k] ?? "";
  const prop = r.propuesto[k] ? ` <span class="insignia" title="Lo propuso Claude: revísalo">Claude</span>` : "";
  return tipo === "input"
    ? `<label class="campo"><span>${escapar(n)}${prop}</span><input type="text" name="m:${k}" value="${escapar(v)}" autocomplete="off"></label>`
    : `<label class="campo"><span>${escapar(n)}${prop}</span><textarea name="m:${k}" rows="2">${escapar(v)}</textarea></label>`;
}

// Lee el formulario en editando.r
function leerEditor() {
  const f = $("#form-referencia");
  const r = editando.r;
  const v = (k) => (f.elements[k] ? f.elements[k].value.trim() : undefined);
  r.tipo = v("tipo") || r.tipo;
  for (const k of ["titulo", "anio", "revista", "volumen", "numero", "paginas", "articulo", "editorial", "edicion", "libro", "institucion", "grado", "informe", "sitio", "fecha", "url", "resumen"]) {
    const x = v(k);
    if (x !== undefined) r[k] = x;
  }
  r.titulo = (r.titulo || "").replace(/\s+/g, " ");
  if (f.elements.autores) r.autores = R.autoresDesdeTexto(f.elements.autores.value);
  if (f.elements.editores) r.editores = R.autoresDesdeTexto(f.elements.editores.value);
  if (f.elements.doi) r.doi = R.normalizarDOI(v("doi")) || "";
  if (f.elements.pmid) r.pmid = R.normalizarPMID(v("pmid")) || "";
  if (f.elements.isbn) r.isbn = R.normalizarISBN(v("isbn")) || v("isbn");
  r.clave = (v("clave") || "").replace(/[^\w:.-]/g, "") || r.clave;
  r.etiquetas = (v("etiquetas") || "").split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean);
  for (const [k] of R.MATRIZ) {
    const el = f.elements[`m:${k}`];
    if (!el) continue;
    const nuevo = k === "relevancia" ? Number(el.value) : el.value.trim();
    if (String(nuevo) !== String(r.matriz[k] ?? (k === "relevancia" ? 0 : ""))) { r.matriz[k] = nuevo; delete r.propuesto[k]; }
  }
}
function pintarPrevia() {
  const r = editando.r;
  const sufijo = sufijosDe().get(r.id) || "";
  $("#ref-previa").innerHTML = `<p class="ref-apa">${R.apaHTML(r, { sufijo })}</p>
    <p class="citas-previa"><span>${escapar(R.citaParentetica([{ ref: r, sufijo }]))}</span> · <span>${escapar(R.citaNarrativa({ ref: r, sufijo }))}</span> · <code>[@${escapar(r.clave)}]</code></p>`;
}

function iniciarDialogoEditor() {
  const f = $("#form-referencia");
  f.addEventListener("input", (e) => {
    if (!editando) return;
    leerEditor();
    if (e.target.name === "tipo") return;
    pintarPrevia();
  });
  f.addEventListener("change", (e) => {
    if (e.target.name === "tipo") { leerEditor(); pintarEditor(); cargarConexiones(); }
  });
  f.addEventListener("click", async (e) => {
    const c = e.target.closest("[data-ref-col]");
    if (c) {
      const r = editando.r;
      const id = c.dataset.refCol;
      r.colecciones = (r.colecciones || []).includes(id) ? r.colecciones.filter((x) => x !== id) : [...(r.colecciones || []), id];
      c.setAttribute("aria-pressed", String(r.colecciones.includes(id)));
      return;
    }
    const acc = e.target.closest("[data-editor]")?.dataset.editor;
    if (!acc) return;
    leerEditor();
    const r = editando.r;
    if (acc === "copiar-apa") { await copiar(R.apaTexto(r), R.apaHTML(r)); toast("Referencia copiada en APA 7"); }
    else if (acc === "copiar-bib") { await copiar(R.entradaBib(r)); toast("BibTeX copiado"); }
    else if (acc === "comprobar") comprobar();
    else if (acc === "nueva-nota") nuevaNota();
    else if (acc === "ver-pdf") {
      const e2 = construir().find((x) => x.digitales.some((g) => g.huella === r.huella));
      if (e2) { $("#dialogo-referencia").close(); abrirFichaDesde(e2.id); }
    } else if (acc === "quitar-pdf") { r.huella = ""; cargarConexiones(); }
    else if (acc === "eco-abrir") { try { toast(await abrirEnEco(e.target.closest("[data-eco]").dataset.eco)); } catch { toast("Eco no respondió."); } }
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.submitter?.value !== "ok") return;
    leerEditor();
    const r = editando.r;
    if (!r.titulo) { $("#ref-error").textContent = "Falta el título."; return; }
    if (refs().some((x) => x.id !== r.id && x.clave === r.clave)) { $("#ref-error").textContent = `La clave @${r.clave} ya la usa otra referencia.`; return; }
    const dup = editando.nueva && R.duplicadoDe(r, refs());
    if (dup && !confirm("Ya tienes una referencia con el mismo DOI, PMID o título. ¿Guardarla de todos modos?")) return;
    r.actualizado = ahora();
    if (!Object.keys(r.propuesto).length) delete r.propuesto;
    const i = refs().findIndex((x) => x.id === r.id);
    if (i >= 0) refs()[i] = r; else refs().push(r);
    guardar();
    $("#dialogo-referencia").close();
    pintar();
    toast(editando.nueva ? "Referencia guardada" : "Cambios guardados");
  });
  $("#boton-borrar-ref").addEventListener("click", () => {
    const r = editando?.r;
    if (!r || !confirm("¿Borrar esta referencia? Si la citas en Tesis, esa cita quedará marcada como faltante.")) return;
    estado.datos.referencias = refs().filter((x) => x.id !== r.id);
    guardar();
    $("#dialogo-referencia").close();
    pintar();
    toast("Referencia borrada");
  });
}
function abrirFichaDesde(id) { abrirFicha(id); }

async function comprobar() {
  const r = editando.r;
  $("#ref-error").textContent = "Comprobando…";
  try {
    const v = await A.verificar(r);
    if (!v.ok) { $("#ref-error").textContent = v.motivo; return; }
    const d = v.datos;
    // Completa lo que falte sin pisar lo que escribiste.
    for (const k of ["revista", "volumen", "numero", "paginas", "articulo", "editorial", "libro", "pmid", "pmcid", "isbn", "resumen", "idioma"]) if (!r[k] && d[k]) r[k] = d[k];
    if (!r.autores?.length && d.autores?.length) r.autores = d.autores;
    if (!r.anio && d.anio) r.anio = d.anio;
    r.verificado = { por: d._fuente, en: ahora() };
    pintarEditor();
    cargarConexiones();
    $("#ref-error").textContent = "";
    toast(v.motivo);
  } catch (e) {
    $("#ref-error").textContent = e.message || "No pude comprobarla.";
  }
}

// Notas que la mencionan (por @clave o DOI), su PDF y lo que Eco encuentra en tus lecturas.
async function cargarConexiones() {
  const caja = $("#ref-conexiones");
  if (!caja || !editando) return;
  const r = editando.r;
  const partes = [];
  partes.push(`<div class="botones-fila">
    <button type="button" class="boton chico" data-editor="copiar-apa">Copiar APA</button>
    <button type="button" class="boton chico" data-editor="copiar-bib">Copiar BibTeX</button>
    ${r.doi || r.pmid ? `<button type="button" class="boton chico" data-editor="comprobar">Comprobar en ${r.doi ? "Crossref" : "PubMed"}</button>` : ""}
    ${r.doi ? `<a class="boton chico" href="https://doi.org/${escapar(r.doi)}" target="_blank" rel="noopener">Abrir DOI</a>` : ""}
    ${r.pmid ? `<a class="boton chico" href="https://pubmed.ncbi.nlm.nih.gov/${escapar(r.pmid)}/" target="_blank" rel="noopener">PubMed</a>` : ""}
    ${r.abierto ? `<a class="boton chico" href="${escapar(r.abierto)}" target="_blank" rel="noopener">Versión abierta</a>` : ""}
  </div>`);
  if (r.huella) {
    const a = archivoDe(r.huella);
    partes.push(`<p class="conexion"><b>PDF:</b> ${escapar(a ? a.archivo.split("/").pop() : "un archivo que ya no está en el inventario")}
      ${a ? `<button type="button" class="boton chico" data-editor="ver-pdf">Ver en la Biblioteca</button>` : ""}
      <button type="button" class="boton chico fantasma" data-editor="quitar-pdf">Desunir</button></p>`);
  }
  partes.push(`<div class="conexion"><b>Notas:</b> <span id="ref-notas">buscando…</span> <button type="button" class="boton chico" data-editor="nueva-nota">Nueva nota en Notas</button></div>`);
  if (r.paideia) partes.push(`<p class="conexion"><b>Paideia:</b> <a href="${escapar(new URL(`../paideia-app/#ficha/${encodeURIComponent(r.paideia)}`, location.href).href)}" target="_blank" rel="noopener">Abrir su ficha</a></p>`);
  if (ecoPosible()) partes.push(`<div class="conexion"><b>En tus lecturas (Eco):</b> <span id="ref-eco">buscando…</span></div>`);
  caja.innerHTML = partes.join("");
  // Notas
  try {
    const notas = await registrosDe("notas", { cols: ["notas"] });
    const claves = [`@${r.clave}`.toLowerCase(), r.doi].filter(Boolean);
    const suyas = notas.filter((n) => !n.papelera && claves.some((k) => String(n.md || "").toLowerCase().includes(k)));
    const el = $("#ref-notas");
    if (el) el.innerHTML = suyas.length ? suyas.slice(0, 8).map((n) => `<a href="${escapar(urlApp("notas", `#nota=${encodeURIComponent(n.id)}`))}" target="_blank" rel="noopener">${escapar(n.titulo || "Sin título")}</a>`).join(" · ") : `ninguna todavía (las notas que escriban <code>@${escapar(r.clave)}</code> aparecen aquí)`;
  } catch (e) {
    const el = $("#ref-notas");
    if (el) el.textContent = e.code === "SIN_APP" ? "abre Notas una vez en este dispositivo para verlas aquí" : "no pude leer Notas";
  }
  // Eco
  if (ecoPosible()) {
    const res = await buscarEnEco([r.titulo, r.autores?.[0]?.apellido].filter(Boolean).join(" "), 5);
    const el = $("#ref-eco");
    if (!el) return;
    if (res === null) el.textContent = "Eco no está abierto en este PC.";
    else if (!res.length) el.textContent = "nada parecido.";
    else el.innerHTML = `<ul class="eco-lista">${res.map((x) => `<li><button type="button" class="enlace" data-editor="eco-abrir" data-eco="${escapar(String(x.id))}">${escapar(x.titulo)}</button> <small>${escapar([NOMBRES_ECO[x.fuente] || x.fuente, x.donde].filter(Boolean).join(" · "))}</small><br><small>${escapar(x.texto.length > 180 ? x.texto.slice(0, 180) + "…" : x.texto)}</small></li>`).join("")}</ul>`;
  }
}

async function nuevaNota() {
  const r = editando.r;
  const t = Date.now();
  const nota = {
    col: "notas", id: nuevoId(), titulo: `${R.filaMatriz(r).autor || "Sin autor"} (${R.filaMatriz(r).anio}): ${r.titulo.slice(0, 60)}`,
    md: `${R.apaMarkdown(r)}\n\n@${r.clave}\n\n## Ideas\n\n`, cuadernoId: "tesis", etiquetas: ["referencia", ...(r.etiquetas || []).slice(0, 4)],
    fijada: false, creada: t, editada: t, recordatorio: null, papelera: null,
  };
  try {
    const res = await escribirEn("notas", [nota]);
    toast(res.subido ? "Nota creada en Notas (cuaderno Tesis)" : `Nota creada; ${TEXTO_SUBIDA[res.motivo] || "se subirá después"}`);
    window.open(urlApp("notas", `#nota=${encodeURIComponent(nota.id)}`), "_blank", "noopener");
    cargarConexiones();
  } catch (e) {
    toast(e.code === "SIN_APP" ? "Abre Notas una vez en este dispositivo y vuelve a intentarlo." : `No pude crear la nota: ${e.message}`);
  }
}

// Ajustes: el correo para las bases (opcional, solo en este dispositivo).
export function guardarCorreoAcademico(v) {
  guardarPreferencia("correo-academico", String(v || "").trim());
  A.configurarAcademico({ correo: correo() });
}
export const correoAcademico = correo;
