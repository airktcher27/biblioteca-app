// Ficha de un libro y los diálogos para agregar, editar y unir.
import { $, estado, escapar, guardar, pintar, toast, nuevoId, numero, hoyISO, hace, porcentaje, ESTADOS_LECTURA, plano2 } from "./nucleo.js";
import { construir, buscarEntrada, categorias, autoresTexto, normalizarISBN, portadaISBN } from "./modelo.js";
import { buscarISBN, escanear, puedeEscanear, enlacesTiendas } from "./isbn.js";
import { portada, barra } from "./vistas/piezas.js";

let abierta = null; // id de la entrada en la ficha

const ahora = () => new Date().toISOString();
const obraDe = (id) => estado.datos.obras.find((o) => o.id === id);
const listaAutores = (t) => String(t || "").split(/\s*[;\n]\s*|\s+y\s+/).map((x) => x.trim()).filter(Boolean);

function recDigital(huella) {
  let r = estado.datos.digitales.find((x) => x.id === huella);
  if (!r) { r = { id: huella }; estado.datos.digitales.push(r); }
  return r;
}

// ---------- ficha ----------
export function abrirFicha(id) {
  const e = buscarEntrada(id);
  if (!e) { toast("Ese libro ya no está."); return; }
  abierta = id;
  pintarFicha(e);
  const d = $("#dialogo-ficha");
  if (!d.open) d.showModal();
}

function refrescar(idNuevo = abierta) {
  guardar();
  pintar();
  if ($("#dialogo-ficha").open) {
    const e = buscarEntrada(idNuevo);
    if (e) { abierta = idNuevo; pintarFicha(e); } else $("#dialogo-ficha").close();
  }
}

function pintarFicha(e) {
  const o = e.obra;
  const ed = e.ediciones;
  const est = e.estado;
  const paginaEd = ed.find((x) => x.paginas) || ed[0];
  $("#ficha-cuerpo").innerHTML = `
    <div class="ficha-cabeza">
      ${portada(e, "grande")}
      <div class="ficha-titulos">
        <h2>${escapar(e.titulo)}</h2>
        <p class="ficha-autor">${escapar(autoresTexto(e.autores)) || "Autor desconocido"}</p>
        <p class="ficha-meta">${[e.anio, e.universidad ? `${e.semestre} › ${e.materia}` : e.categoria].filter(Boolean).map(escapar).join(" · ")}</p>
        <div class="segmentado estado-lectura" role="group" aria-label="Estado">
          ${Object.entries(ESTADOS_LECTURA).map(([k, t]) => `<button type="button" data-estado="${k}" aria-pressed="${est === k}">${t}</button>`).join("")}
        </div>
        ${est === "leyendo" && e.avance != null ? `<div class="ficha-avance">${barra(e.avance)}<b>${porcentaje(e.avance)}</b></div>` : ""}
      </div>
    </div>

    ${o?.sinDatos ? `<div class="aviso-sin-datos">
      <p><b>Faltan los datos de este libro.</b> Ninguna fuente lo encontró por su ISBN.</p>
      <div class="botones-fila">
        <button type="button" class="boton primario" data-ficha-accion="reintentar">Buscar otra vez</button>
        ${enlacesTiendas(ed.find((x) => x.isbn)?.isbn || "").map(([n, u]) => `<a class="boton" href="${escapar(u)}" target="_blank" rel="noopener">${n}</a>`).join("")}
        <button type="button" class="boton" data-ficha-accion="editar">Escribirlos</button>
      </div></div>` : ""}

    ${e.tipo === "obra" ? `
    <section class="ficha-seccion">
      <h3>En papel</h3>
      ${ed.length ? ed.map(edicionHTML).join("") : `<p class="vacio">No tienes este libro en papel.</p>`}
      ${est === "leyendo" && paginaEd ? `<label class="campo-pagina">Voy en la página
        <input type="number" min="0" inputmode="numeric" id="ficha-pagina" value="${paginaEd.pagina || ""}" data-edicion="${paginaEd.id}">
        ${paginaEd.paginas ? `de ${paginaEd.paginas}` : ""}</label>` : ""}
      <button type="button" class="boton" data-ficha-accion="ejemplar">+ Agregar ejemplar en papel</button>
    </section>` : ""}

    <section class="ficha-seccion">
      <h3>Digital</h3>
      ${e.digitales.length ? e.digitales.map((g) => digitalHTML(g, e)).join("") : `<p class="vacio">No hay un archivo de este libro en tu carpeta Lecturas.</p>`}
      ${e.tipo === "obra" ? `<button type="button" class="boton" data-ficha-accion="unir-archivo">+ Unir un archivo de Lecturas</button>` : ""}
    </section>

    ${e.tipo === "digital" && !e.universidad ? `
    <section class="ficha-seccion">
      <h3>¿Lo tienes también en papel?</h3>
      <p class="ayuda-chica">Únelo con su ficha para ver el papel y el digital juntos, o crea una ficha para este libro.</p>
      <div class="botones-fila">
        <button type="button" class="boton" data-ficha-accion="unir-obra">Unir con un libro de la biblioteca</button>
        <button type="button" class="boton" data-ficha-accion="crear-ficha">Crear ficha</button>
      </div>
    </section>` : ""}

    ${o ? `<section class="ficha-seccion">
      <h3>Notas</h3>
      <textarea id="ficha-notas" rows="3" placeholder="Por qué lo compraste, qué edición comparaste, a quién se lo prestaste…">${escapar(o.notas || "")}</textarea>
    </section>` : ""}`;

  $("#ficha-pie").innerHTML = o
    ? `<button type="button" class="boton peligro izquierda" data-ficha-accion="borrar">Borrar</button>
       <button type="button" class="boton" data-ficha-accion="editar">Editar datos</button>
       <button type="button" class="boton primario" data-cerrar>Listo</button>`
    : `<button type="button" class="boton" data-ficha-accion="renombrar">Cambiar título</button>
       <button type="button" class="boton primario" data-cerrar>Listo</button>`;
}

function edicionHTML(x) {
  const datos = [x.editorial, x.traductor ? `trad. ${x.traductor}` : "", x.anio, x.paginas ? `${x.paginas} págs.` : ""].filter(Boolean);
  return `<div class="edicion">
    <div><b>${escapar(datos.slice(0, 2).join(" · ") || "Ejemplar en papel")}</b>
      <small>${escapar([...datos.slice(2), x.isbn ? `ISBN ${x.isbn}` : ""].filter(Boolean).join(" · "))}</small></div>
    <button type="button" class="boton fantasma" data-editar-edicion="${x.id}">Editar</button>
  </div>`;
}

function digitalHTML(g, e) {
  const l = g.lectura || {};
  const datos = [
    typeof l.avance === "number" ? `${porcentaje(l.avance)} leído` : "",
    l.subrayados ? `${l.subrayados} subrayados` : "",
    l.minutos ? `${l.minutos} min` : "",
    l.ultima_vez ? `última vez ${hace(l.ultima_vez)}` : "",
  ].filter(Boolean);
  return `<div class="archivo">
    <div class="archivo-cabeza"><span class="formato">${escapar(g.formato)}</span>
      <span class="ruta">${escapar(g.carpeta.replace(/\//g, " › "))}</span>
      <span class="insignia ${g.enLector ? "lector" : ""}">${g.enLector ? "En el lector" : "Solo en el PC"}</span></div>
    <small class="nombre-archivo">${escapar(g.archivo.split("/").pop())}</small>
    ${datos.length ? `<small>${escapar(datos.join(" · "))}</small>` : ""}
    ${g.doi ? `<small>DOI <a href="https://doi.org/${escapar(g.doi)}" target="_blank" rel="noopener">${escapar(g.doi)}</a>${g.revista ? ` · ${escapar(g.revista)}` : ""}</small>` : ""}
    ${e.tipo === "obra" ? `<button type="button" class="enlace" data-separar="${g.huella}">${g.automatico ? "No es este libro" : "Separar de esta ficha"}</button>` : ""}
  </div>`;
}

function cambiarEstado(nuevo) {
  const e = buscarEntrada(abierta);
  if (!e) return;
  // Tocar el estado que ya tiene lo quita. "ninguno" evita que se vuelva a deducir solo del lector.
  const valor = e.estado === nuevo ? "ninguno" : nuevo;
  if (e.obra) {
    const o = e.obra;
    o.estado = valor;
    if (valor === "leyendo" && !o.inicio) o.inicio = hoyISO();
    if (valor === "terminado") o.fin = hoyISO();
    if (valor !== "terminado") delete o.fin;
    o.actualizado = ahora();
  } else {
    recDigital(e.digitales[0].huella).estado = valor;
  }
  refrescar();
}

export function iniciarFicha() {
  const dlg = $("#dialogo-ficha");
  dlg.addEventListener("click", (ev) => {
    const est = ev.target.closest("[data-estado]");
    if (est) return cambiarEstado(est.dataset.estado);
    const sep = ev.target.closest("[data-separar]");
    if (sep) {
      Object.assign(recDigital(sep.dataset.separar), { obra: null, separado: true });
      toast("Archivo separado de la ficha");
      return refrescar();
    }
    const ee = ev.target.closest("[data-editar-edicion]");
    if (ee) return abrirAgregar({ modo: "editar", edicionId: ee.dataset.editarEdicion });
    const b = ev.target.closest("[data-ficha-accion]");
    if (!b) return;
    const e = buscarEntrada(abierta);
    if (!e) return;
    switch (b.dataset.fichaAccion) {
      case "ejemplar": abrirAgregar({ modo: "ejemplar", obraId: e.obra.id }); break;
      case "editar": abrirEditar(e.obra); break;
      case "reintentar": {
        b.disabled = true;
        b.textContent = "Buscando…";
        completarSinDatos(e.obra).then((ok) => { toast(ok ? "¡Encontrado!" : "Siguen sin aparecer sus datos"); refrescar(); });
        break;
      }
      case "borrar": {
        if (!confirm(`¿Borrar “${e.titulo}” de tu biblioteca? Los archivos de tu PC no se tocan.`)) return;
        const id = e.obra.id;
        estado.datos.obras = estado.datos.obras.filter((x) => x.id !== id);
        estado.datos.ediciones = estado.datos.ediciones.filter((x) => x.obra !== id);
        for (const r of estado.datos.digitales) if (r.obra === id) r.obra = null;
        dlg.close();
        guardar(); pintar();
        toast("Libro borrado");
        break;
      }
      case "unir-obra": abrirUnir({ huella: e.digitales[0].huella }); break;
      case "unir-archivo": abrirUnir({ obraId: e.obra.id }); break;
      case "crear-ficha": {
        const g = e.digitales[0];
        const o = { id: nuevoId(), titulo: g.titulo, autores: g.autores || [], anio: g.anio || null,
          categoria: g.categoria, estado: g.rec?.estado || null, creada: ahora(), actualizado: ahora() };
        estado.datos.obras.push(o);
        Object.assign(recDigital(g.huella), { obra: o.id, separado: false });
        delete recDigital(g.huella).estado;
        refrescar(`o:${o.id}`);
        toast("Ficha creada");
        break;
      }
      case "renombrar": {
        const t = prompt("Título para mostrar", e.titulo);
        if (t && t.trim()) { recDigital(e.digitales[0].huella).titulo = t.trim(); refrescar(); }
        break;
      }
    }
  });
  dlg.addEventListener("change", (ev) => {
    if (ev.target.id === "ficha-pagina") {
      const n = numero(ev.target.value);
      const x = estado.datos.ediciones.find((y) => y.id === ev.target.dataset.edicion);
      if (!x || n === null || Number.isNaN(n) || n < 0) return;
      x.pagina = Math.round(n);
      const o = obraDe(x.obra);
      if (o) o.actualizado = ahora();
      if (x.paginas && x.pagina >= x.paginas && o && o.estado === "leyendo" && confirm("¿Lo terminaste?")) {
        o.estado = "terminado";
        o.fin = hoyISO();
      }
      refrescar();
    } else if (ev.target.id === "ficha-notas") {
      const e = buscarEntrada(abierta);
      if (e?.obra) { e.obra.notas = ev.target.value; guardar(); }
    }
  });
  iniciarAgregar();
  iniciarEditar();
  iniciarUnir();
}

// ---------- agregar / editar ejemplar en papel ----------
let modoAgregar = null;
let pararCamara = null;

export function abrirAgregar(modo = { modo: "nuevo" }) {
  modoAgregar = modo;
  const f = $("#form-agregar");
  f.reset();
  $("#agregar-estado").textContent = "";
  $("#agregar-error").textContent = "";
  $("#agregar-portada").innerHTML = "";
  f.dataset.portada = "";
  const cats = categorias();
  f.categoria.innerHTML = cats.map((c) => `<option>${escapar(c)}</option>`).join("") + `<option value="__otra">Otra…</option>`;
  const soloEjemplar = modo.modo !== "nuevo";
  $("#agregar-obra-campos").classList.toggle("oculto", soloEjemplar);
  f.titulo.required = false; // sin título vale si hay ISBN (se guarda “sin datos”)
  $("#boton-escanear").classList.toggle("oculto", !puedeEscanear());
  let titulo = "Agregar libro en papel";
  if (modo.modo === "ejemplar") titulo = `Otro ejemplar de “${obraDe(modo.obraId)?.titulo || ""}”`;
  if (modo.modo === "editar") {
    const x = estado.datos.ediciones.find((y) => y.id === modo.edicionId);
    titulo = "Editar ejemplar";
    if (x) {
      for (const k of ["isbn", "editorial", "traductor", "anio", "paginas", "coleccion"]) if (f[k]) f[k].value = x[k] ?? "";
      f.dataset.portada = x.portada || "";
      mostrarPortada(x.portada || portadaISBN(x.isbn));
    }
  }
  $("#titulo-agregar").textContent = titulo;
  $("#boton-borrar-edicion").classList.toggle("oculto", modo.modo !== "editar");
  $("#boton-guardar-otro").classList.toggle("oculto", modo.modo !== "nuevo");
  $("#dialogo-agregar").showModal();
  if (modo.modo === "nuevo") f.isbn.focus();
}

function mostrarPortada(url) {
  $("#agregar-portada").innerHTML = url && url !== "ninguna"
    ? `<img src="${escapar(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`
    : url === "ninguna" ? `<div class="sin-portada">Sin imagen</div>` : "";
}

function ponerPortada(valor) {
  const f = $("#form-agregar");
  f.dataset.portada = valor;
  mostrarPortada(valor || portadaISBN(normalizarISBN(f.isbn.value)));
}

// Foto del libro (o cualquier imagen): se achica a 260 px de ancho para no inflar los datos sincronizados.
function imagenReducida(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const ancho = Math.min(260, img.naturalWidth);
      const alto = Math.round(img.naturalHeight * (ancho / img.naturalWidth));
      const c = document.createElement("canvas");
      c.width = ancho;
      c.height = alto;
      c.getContext("2d").drawImage(img, 0, 0, ancho, alto);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("No pude abrir esa imagen.")); };
    img.src = url;
  });
}

async function completarISBN() {
  const f = $("#form-agregar");
  const isbn = normalizarISBN(f.isbn.value);
  $("#agregar-error").textContent = "";
  if (!isbn) { $("#agregar-error").textContent = "Ese ISBN no es válido. Revisa los dígitos."; return; }
  f.isbn.value = isbn;
  const ya = estado.datos.ediciones.find((x) => x.isbn === isbn && x.id !== modoAgregar.edicionId);
  if (ya) {
    $("#agregar-estado").innerHTML = `Ya tienes este ISBN: <button type="button" class="enlace" data-abrir-obra="${ya.obra}">${escapar(obraDe(ya.obra)?.titulo || "ver ficha")}</button>`;
  }
  $("#agregar-estado").insertAdjacentHTML("beforeend", ya ? "" : "Buscando…");
  try {
    const r = await buscarISBN(isbn);
    if (!r.encontrado) {
      if (!ya) $("#agregar-estado").innerHTML = `No lo encontré en ninguna fuente. Puedes <b>guardarlo solo con el ISBN</b> y completarlo después, o buscarlo en
        ${enlacesTiendas(isbn).map(([n, u]) => `<a href="${escapar(u)}" target="_blank" rel="noopener">${n}</a>`).join(" · ")}.`;
      return;
    }
    const pon = (campo, valor) => { if (valor && f[campo] && (!f[campo].value || modoAgregar.modo === "nuevo")) f[campo].value = valor; };
    if (modoAgregar.modo === "nuevo") {
      pon("titulo", r.titulo);
      pon("autores", (r.autores || []).join("; "));
    }
    pon("editorial", r.editorial);
    pon("anio", r.anio);
    pon("paginas", r.paginas);
    f.dataset.portada = r.portada || "";
    mostrarPortada(r.portada || portadaISBN(isbn));
    if (!ya) $("#agregar-estado").textContent = `Encontrado en ${r.fuentes.join(", ")}. Revisa la editorial y escribe el traductor si lo tiene.`;
  } catch {
    if (!ya) $("#agregar-estado").textContent = "Sin conexión para buscar el ISBN. Llena los datos a mano.";
  }
}

function iniciarAgregar() {
  const f = $("#form-agregar");
  $("#boton-buscar-isbn").addEventListener("click", completarISBN);
  $("#portada-archivo").addEventListener("change", async (e) => {
    const a = e.target.files[0];
    e.target.value = "";
    if (!a) return;
    try { ponerPortada(await imagenReducida(a)); } catch (err) { $("#agregar-error").textContent = err.message; }
  });
  $("#portada-enlace").addEventListener("click", () => {
    const u = prompt("Pega el enlace de la imagen (clic derecho sobre la portada → Copiar dirección de la imagen)");
    if (u && /^https:\/\//i.test(u.trim())) ponerPortada(u.trim());
    else if (u) $("#agregar-error").textContent = "El enlace debe empezar por https://";
  });
  $("#portada-openlibrary").addEventListener("click", () => {
    const isbn = normalizarISBN(f.isbn.value);
    if (!isbn) { $("#agregar-error").textContent = "Escribe el ISBN primero."; return; }
    ponerPortada(portadaISBN(isbn));
  });
  $("#portada-ninguna").addEventListener("click", () => ponerPortada("ninguna"));
  f.isbn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); completarISBN(); } });
  $("#boton-escanear").addEventListener("click", async () => {
    const caja = $("#caja-camara");
    caja.classList.remove("oculto");
    pararCamara = await escanear($("#video-camara"), {
      alEncontrar: (isbn) => { caja.classList.add("oculto"); f.isbn.value = isbn; completarISBN(); },
      alError: (m) => { caja.classList.add("oculto"); $("#agregar-error").textContent = m; },
    });
  });
  $("#boton-cerrar-camara").addEventListener("click", () => { pararCamara?.(); $("#caja-camara").classList.add("oculto"); });
  $("#dialogo-agregar").addEventListener("close", () => { pararCamara?.(); $("#caja-camara").classList.add("oculto"); });
  $("#dialogo-agregar").addEventListener("click", (e) => {
    const b = e.target.closest("[data-abrir-obra]");
    if (b) { $("#dialogo-agregar").close(); abrirFicha(`o:${b.dataset.abrirObra}`); }
  });
  f.categoria.addEventListener("change", () => {
    if (f.categoria.value !== "__otra") return;
    const n = prompt("Nombre de la categoría");
    if (n && n.trim()) {
      f.categoria.insertAdjacentHTML("afterbegin", `<option>${escapar(n.trim())}</option>`);
      f.categoria.value = n.trim();
    } else f.categoria.selectedIndex = 0;
  });
  $("#boton-borrar-edicion").addEventListener("click", () => {
    if (!confirm("¿Borrar este ejemplar en papel?")) return;
    estado.datos.ediciones = estado.datos.ediciones.filter((x) => x.id !== modoAgregar.edicionId);
    $("#dialogo-agregar").close();
    refrescar();
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const isbnTexto = f.isbn.value.trim();
    const isbn = isbnTexto ? normalizarISBN(isbnTexto) : null;
    if (isbnTexto && !isbn) { $("#agregar-error").textContent = "Ese ISBN no es válido."; return; }
    const datosEd = {
      isbn, editorial: f.editorial.value.trim(), traductor: f.traductor.value.trim(),
      anio: numero(f.anio.value) || null, paginas: numero(f.paginas.value) || null,
      coleccion: f.coleccion.value.trim(), portada: f.dataset.portada || null,
    };
    if (modoAgregar.modo === "editar") {
      const x = estado.datos.ediciones.find((y) => y.id === modoAgregar.edicionId);
      if (x) Object.assign(x, datosEd);
      $("#dialogo-agregar").close();
      refrescar();
      toast("Ejemplar actualizado");
      return;
    }
    let obraId = modoAgregar.obraId;
    const otro = e.submitter?.id === "boton-guardar-otro";
    if (modoAgregar.modo === "nuevo") {
      if (!f.titulo.value.trim() && !isbn) { $("#agregar-error").textContent = "Falta el título (o el ISBN)."; return; }
      const sinDatos = !f.titulo.value.trim();
      const o = {
        id: nuevoId(), titulo: f.titulo.value.trim() || `ISBN ${isbn}`, autores: listaAutores(f.autores.value),
        ...(sinDatos ? { sinDatos: true } : {}),
        anio: numero(f.anioOriginal.value) || null, categoria: f.categoria.value,
        estado: f.estadoLectura.value || null, creada: ahora(), actualizado: ahora(),
      };
      if (o.estado === "leyendo") o.inicio = hoyISO();
      if (o.estado === "terminado") o.fin = hoyISO();
      estado.datos.obras.push(o);
      obraId = o.id;
    }
    estado.datos.ediciones.push({ id: nuevoId(), obra: obraId, formato: "papel", ...datosEd, agregado: ahora() });
    $("#dialogo-agregar").close();
    guardar(); pintar();
    toast(modoAgregar.modo === "nuevo" ? "Libro agregado" : "Ejemplar agregado");
    if (otro) {
      abrirAgregar({ modo: "nuevo" });
      if (puedeEscanear()) $("#boton-escanear").click();
    } else abrirFicha(`o:${obraId}`);
  });
}

// ---------- editar datos de la obra ----------
let obraEditando = null;
function abrirEditar(o) {
  obraEditando = o.id;
  const f = $("#form-editar");
  f.titulo.value = o.titulo || "";
  f.autores.value = (o.autores || []).join("; ");
  f.anio.value = o.anio || "";
  const cats = categorias();
  if (o.categoria && !cats.includes(o.categoria)) cats.unshift(o.categoria);
  f.categoria.innerHTML = cats.map((c) => `<option>${escapar(c)}</option>`).join("");
  f.categoria.value = o.categoria || cats[0];
  $("#dialogo-editar").showModal();
}
function iniciarEditar() {
  $("#form-editar").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const o = obraDe(obraEditando);
    if (!o || !f.titulo.value.trim()) return;
    Object.assign(o, { titulo: f.titulo.value.trim(), autores: listaAutores(f.autores.value),
      anio: numero(f.anio.value) || null, categoria: f.categoria.value, actualizado: ahora() });
    if (!/^ISBN \d/.test(o.titulo)) delete o.sinDatos;
    $("#dialogo-editar").close();
    refrescar();
  });
}

// ---------- unir un archivo con una obra ----------
let unir = null;
function abrirUnir(datos) {
  unir = datos;
  $("#unir-titulo").textContent = datos.huella ? "Unir con un libro de tu biblioteca" : "Unir un archivo de tu carpeta Lecturas";
  $("#unir-buscar").value = "";
  pintarUnir();
  $("#dialogo-unir").showModal();
  $("#unir-buscar").focus();
}
function pintarUnir() {
  const q = plano2($("#unir-buscar").value).split(" ").filter(Boolean);
  const pasa = (t) => q.every((p) => plano2(t).includes(p));
  let filas;
  if (unir.huella) {
    filas = estado.datos.obras.filter((o) => pasa(`${o.titulo} ${(o.autores || []).join(" ")}`))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "es")).slice(0, 60)
      .map((o) => `<button type="button" class="fila-elegir" data-unir-obra="${o.id}"><b>${escapar(o.titulo)}</b><span>${escapar(autoresTexto(o.autores))}</span></button>`);
  } else {
    filas = construir().filter((e) => e.tipo === "digital" && !e.universidad && pasa(`${e.titulo} ${e.autores.join(" ")} ${e.digitales[0].archivo}`))
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "es")).slice(0, 60)
      .map((e) => `<button type="button" class="fila-elegir" data-unir-huella="${e.digitales[0].huella}"><b>${escapar(e.titulo)}</b><span>${escapar(e.digitales[0].carpeta)} · ${escapar(e.digitales[0].formato)}</span></button>`);
  }
  $("#unir-lista").innerHTML = filas.join("") || `<p class="vacio">Nada coincide.</p>`;
}
function iniciarUnir() {
  $("#unir-buscar").addEventListener("input", pintarUnir);
  $("#unir-lista").addEventListener("click", (e) => {
    const a = e.target.closest("[data-unir-obra]");
    const b = e.target.closest("[data-unir-huella]");
    if (!a && !b) return;
    const huella = unir.huella || b.dataset.unirHuella;
    const obra = unir.obraId || a.dataset.unirObra;
    const r = recDigital(huella);
    Object.assign(r, { obra, separado: false });
    delete r.estado;
    $("#dialogo-unir").close();
    refrescar(`o:${obra}`);
    toast("Unido");
  });
}

// ---------- libros guardados solo con el ISBN ----------
// Vuelve a preguntar a todas las fuentes y, si aparece, llena la obra y su ejemplar.
export async function completarSinDatos(o) {
  const x = estado.datos.ediciones.find((y) => y.obra === o.id && y.isbn);
  if (!x) return false;
  let r;
  try { r = await buscarISBN(x.isbn); } catch { return false; }
  if (!r.encontrado) return false;
  Object.assign(o, { titulo: r.titulo, autores: r.autores || [], actualizado: ahora() });
  delete o.sinDatos;
  for (const k of ["editorial", "anio", "paginas", "portada"]) if (r[k] && !x[k]) x[k] = r[k];
  return true;
}

export async function completarTodos(alAvanzar = () => {}) {
  const pendientes = estado.datos.obras.filter((o) => o.sinDatos);
  let hallados = 0;
  for (const [i, o] of pendientes.entries()) {
    if (await completarSinDatos(o)) hallados++;
    alAvanzar(i + 1, pendientes.length);
  }
  guardar();
  pintar();
  return { hallados, total: pendientes.length };
}
