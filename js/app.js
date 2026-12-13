// Biblioteca · arranque, pestañas, sincronización, inventario de la Estación y ajustes.
import { crearDocumento, ESTADOS } from "./comun/documento.js";
import { aRegistros, desdeRegistros } from "./registros.js";
import { inventarioGuardado, traerInventario } from "./inventario.js";
import { VERSION, ESQUEMA, estado, ganchos, $, escapar, clonar, preferencia, guardarPreferencia, hace } from "./nucleo.js";
import { pintarInicio } from "./vistas/inicio.js";
import { pintarCatalogo, iniciarCatalogo } from "./vistas/catalogo.js";
import { pintarUniversidad, iniciarUniversidad } from "./vistas/universidad.js";
import { pintarRutas, iniciarRutas, abrirRuta, agregarEnRutas } from "./vistas/rutas.js";
import { pintarDeseos, iniciarDeseos } from "./vistas/deseos.js";
import { abrirFicha, abrirAgregar, iniciarFicha, cumplirDeseos } from "./ficha.js";
import { pintarReferencias, iniciarReferencias, abrirAgregarReferencia, abrirReferencia, guardarCorreoAcademico, correoAcademico } from "./vistas/referencias.js";
import { alCambiarOtraApp } from "./otras-apps.js";
// Estilos del sistema de diseño "Apps de Mateo" (los colores están en css/temas.css).
const ESTILOS = [
  { id: "sereno", nombre: "Sereno", muestra: ["#f2ede3", "#33452f", "#dce3d0", "#fbf8f2"],
    letra: "Fraunces, Georgia, serif", peso: 400,
    fuentes: "family=Fraunces:opsz,wght@9..144,400;9..144,500&family=Manrope:wght@400;500;600;700" },
  { id: "daylight", nombre: "Daylight", muestra: ["#f7f5f0", "#7c84d6", "#f7de7e", "#1d2252"],
    letra: "Outfit, system-ui, sans-serif", peso: 500,
    fuentes: "family=Outfit:wght@300;400;500;600" },
  { id: "panel", nombre: "Panel", muestra: ["#161714", "#ee6b2f", "#d6d9c2", "#2e2f29"],
    letra: "'Space Grotesk', system-ui, sans-serif", peso: 600,
    fuentes: "family=Space+Grotesk:wght@400;500;600;700&family=DotGothic16" },
  { id: "gatitos", nombre: "Gatitos", muestra: ["#fbf7f0", "#1e1b33", "#f9c393", "#ffffff"],
    letra: "Fredoka, Nunito, sans-serif", peso: 600,
    fuentes: "family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800" },
  { id: "tinta", nombre: "Tinta", muestra: ["#ffffff", "#111111", "#e4e3de", "#111111"],
    letra: "Montserrat, Nunito, sans-serif", peso: 800,
    fuentes: "family=Montserrat:wght@500;600;700;800&family=Nunito:wght@400;600;700;800" },
  // Sobrio (base común diseno-apps): su letra viene dentro de la app, no de Google Fonts.
  window.Apariencia?.ESTILO_SOBRIO || { id: "sobrio", nombre: "Sobrio", muestra: ["#edf4fd", "#12161b", "#d4e6ff", "#ffffff"],
    letra: "'Plus Jakarta Sans', system-ui, sans-serif", peso: 700, fuentes: null },
];
function estiloCompartido() {
  try { const e = localStorage.getItem("apps:estilo"); if (ESTILOS.some((x) => x.id === e)) return e; } catch {}
  return "sereno";
}

const AJUSTES = () => ({ tema: "auto", paleta: "morado" });
const datosIniciales = () => ({ esquema: ESQUEMA, ajustes: AJUSTES(), obras: [], ediciones: [], digitales: [], rutas: [], referencias: [], colecciones: [], otros: [] });

function normalizar(d) {
  if (!d || typeof d !== "object") return datosIniciales();
  d.ajustes = { ...AJUSTES(), ...(d.ajustes || {}) };
  for (const k of ["obras", "ediciones", "digitales", "rutas", "referencias", "colecciones", "otros"]) if (!Array.isArray(d[k])) d[k] = [];
  for (const r of d.referencias) {
    if (!Array.isArray(r.autores)) r.autores = [];
    if (!Array.isArray(r.editores)) r.editores = [];
    if (!Array.isArray(r.etiquetas)) r.etiquetas = [];
    if (!Array.isArray(r.colecciones)) r.colecciones = [];
    if (!r.matriz || typeof r.matriz !== "object") r.matriz = {};
    r.tipo ||= "articulo";
    r.titulo ??= "";
    r.clave ||= r.id;
  }
  for (const o of d.obras) if (!Array.isArray(o.autores)) o.autores = o.autores ? [o.autores] : [];
  for (const r of d.rutas) if (!Array.isArray(r.pasos)) r.pasos = [];
  d.esquema = ESQUEMA;
  return d;
}

let listo = false;
const sync = await crearDocumento({
  app: "biblioteca",
  version: VERSION,
  inicial: datosIniciales,
  aRegistros,
  desdeRegistros,
  pedirContrasena,
  alCambiar: ({ estado: e, mensaje, datosCambiaron }) => {
    if (!listo) return;
    if (datosCambiaron) {
      estado.datos = normalizar(clonar(sync.datos));
      aplicarApariencia();
      if (!document.activeElement?.matches?.("input, textarea, select")) pintar();
    }
    pintarEstadoSync(e, mensaje);
    if (e === ESTADOS.SINCRONIZADO) actualizarInventario();
  },
});

function guardar() {
  sync.guardar(clonar(estado.datos));
}

// ---------- inventario de la Estación ----------
let ultimoInventario = 0;
let errorInventario = "";
async function actualizarInventario({ forzar = false } = {}) {
  if (!forzar && Date.now() - ultimoInventario < 60_000) return;
  ultimoInventario = Date.now();
  try {
    const inv = await traerInventario(sync.store);
    errorInventario = "";
    if (inv && inv.savedAt !== estado.inventario?.savedAt) {
      estado.inventario = inv;
      if (!document.activeElement?.matches?.("input, textarea, select")) pintar();
    }
  } catch (e) {
    errorInventario = e.message || String(e);
  }
  if ($("#dialogo-ajustes").open) pintarAjustesSync();
}

// ---------- apariencia ----------
// El tema es de cada dispositivo (p. ej. Negro en el celular y Claro en el PC); el estilo sí se sincroniza.
// "negro" es el oscuro con fondo negro puro, para pantallas OLED: usa data-tema="oscuro" + data-negro.
const K_TEMA = "biblioteca:tema";
const TEMAS = ["auto", "claro", "oscuro", "negro"];
function temaDispositivo() {
  try {
    const t = localStorage.getItem(K_TEMA);
    if (TEMAS.includes(t)) return t;
  } catch {}
  const t = estado.datos.ajustes.tema; // el que venía sincronizado de versiones anteriores
  return TEMAS.includes(t) ? t : "auto";
}
function aplicarApariencia() {
  if (!ESTILOS.some((x) => x.id === estado.datos.ajustes.estilo)) estado.datos.ajustes.estilo = estiloCompartido();
  const estilo = ESTILOS.find((x) => x.id === estado.datos.ajustes.estilo);
  const tema = temaDispositivo();
  const modo = tema !== "auto" ? tema : matchMedia("(prefers-color-scheme: light)").matches ? "claro" : "oscuro";
  const raiz = document.documentElement;
  raiz.dataset.estilo = estilo.id;
  raiz.dataset.modo = modo;
  raiz.dataset.tema = modo === "claro" ? "claro" : "oscuro";
  const enlace = $("#fuentes-estilo");
  if (enlace) {
    if (estilo.fuentes) {
      const href = `https://fonts.googleapis.com/css2?${estilo.fuentes}&display=swap`;
      if (enlace.href !== href) enlace.href = href;
    } else enlace.removeAttribute("href");
  }
  const fondo = getComputedStyle(raiz).getPropertyValue("--bg").trim() || "#1a1d18";
  $('meta[name="theme-color"]').setAttribute("content", fondo);
  try {
    localStorage.setItem("biblioteca:apariencia", JSON.stringify({ tema, estilo: estilo.id, fondo }));
    localStorage.setItem("apps:estilo", estilo.id);
  } catch {}
}
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => estado.datos && aplicarApariencia());

// ---------- pestañas ----------
const VISTAS = ["inicio", "catalogo", "rutas", "deseos", "universidad", "referencias"];
const vistaDeHash = () => {
  const h = location.hash.slice(1);
  return VISTAS.includes(h) ? h : null;
};
let vista = vistaDeHash() || preferencia("vista", "inicio");

function cambiarVista(nueva) {
  if (!VISTAS.includes(nueva)) return;
  const cambio = nueva !== vista;
  const atras = VISTAS.indexOf(nueva) < VISTAS.indexOf(vista);
  const hacer = () => {
    vista = nueva;
    guardarPreferencia("vista", vista);
    if (location.hash !== `#${vista}`) history.replaceState(null, "", `#${vista}`);
    pintar();
    if (cambio) window.scrollTo(0, 0);
  };
  // La vista nueva entra deslizándose (o con un fundido en Suave); con el movimiento apagado, cambia sin más.
  if (cambio && window.Movimiento) Movimiento.transicion(hacer, { direccion: atras ? "atras" : undefined });
  else hacer();
}
window.addEventListener("hashchange", () => {
  const libro = location.hash.match(/^#libro\/(.+)$/);
  const ref = location.hash.match(/^#ref\/(.+)$/);
  if (libro) abrirFicha(decodeURIComponent(libro[1]));
  else if (ref) { cambiarVista("referencias"); abrirReferencia(decodeURIComponent(ref[1])); }
  else cambiarVista(location.hash.slice(1));
});

function irA(nueva, extra) {
  if (nueva === "rutas" && extra) abrirRuta(extra);
  cambiarVista(nueva);
}

function pintar() {
  const llegados = cumplirDeseos();
  if (llegados.length) {
    guardar();
    mostrarToast(llegados.length === 1 ? `“${llegados[0].titulo}” ya está en tu biblioteca: salió de deseos` : `${llegados.length} deseos ya están en tu biblioteca`);
  }
  for (const v of VISTAS) $(`#vista-${v}`).classList.toggle("oculto", v !== vista);
  // En el celular, Referencias vive dentro de Universidad (la barra de abajo no tiene sitio para otra pestaña).
  document.querySelectorAll(".pestanas [data-vista]").forEach((b) => b.setAttribute("aria-current", b.dataset.vista === vista ? "page" : "false"));
  document.querySelectorAll(".barra-inferior [data-vista]").forEach((b) => b.setAttribute("aria-current", b.dataset.vista === (vista === "referencias" ? "universidad" : vista) ? "page" : "false"));
  if (vista === "inicio") pintarInicio();
  else if (vista === "catalogo") pintarCatalogo();
  else if (vista === "rutas") pintarRutas();
  else if (vista === "deseos") pintarDeseos();
  else if (vista === "referencias") pintarReferencias();
  else pintarUniversidad();
  // Solo la primera vez (al abrir la app) las piezas de la vista entran escalonadas;
  // al cambiar de pestaña ya la mueve Movimiento.transicion y los repintados no animan nada.
  if (!yaEntro) {
    yaEntro = true;
    [...$(`#vista-${vista}`).children].forEach((el, i) => { el.classList.add("mv-entra"); el.style.setProperty("--i", String(Math.min(i, 8))); });
  }
}
let yaEntro = false;

// ---------- estado de sincronización ----------
const TEXTO_SYNC = {
  [ESTADOS.SIN_CONFIGURAR]: "Sin conectar",
  [ESTADOS.BLOQUEADO]: "Falta contraseña",
  [ESTADOS.SINCRONIZADO]: "Sincronizado",
  [ESTADOS.PENDIENTE]: "Guardando…",
  [ESTADOS.SINCRONIZANDO]: "Sincronizando…",
  [ESTADOS.ERROR]: "Error",
  [ESTADOS.SIN_CONEXION]: "Sin conexión",
};

function pintarEstadoSync(e, mensaje) {
  const b = $("#boton-sync");
  b.dataset.estado = e;
  $(".texto", b).textContent = TEXTO_SYNC[e] || e;
  b.title = mensaje || TEXTO_SYNC[e] || "";
  // Check que se dibuja al quedar sincronizado (efecto 12), solo cuando llega a ese estado.
  const trazo = $(".check-sync path", b);
  if (trazo) {
    if (e === ESTADOS.SINCRONIZADO && estadoSyncAnterior !== e && estadoSyncAnterior !== null) {
      trazo.classList.remove("mv-trazo");
      void trazo.getBoundingClientRect();
      trazo.classList.add("mv-trazo");
    } else if (e !== ESTADOS.SINCRONIZADO) trazo.classList.remove("mv-trazo");
  }
  estadoSyncAnterior = e;
  const avisos = $("#avisos");
  let html = "";
  if (e === ESTADOS.ERROR) {
    html = `<div class="aviso alerta mv-aviso"><p><b>No se pudo sincronizar.</b> ${escapar(mensaje)} Tus cambios siguen guardados en este dispositivo.</p>
      <button class="boton" data-accion-app="reintentar">Reintentar</button></div>`;
  } else if (e === ESTADOS.BLOQUEADO) {
    html = `<div class="aviso alerta mv-aviso"><p>${escapar(mensaje || "Escribe tu contraseña de cifrado para sincronizar en este dispositivo.")}</p>
      <button class="boton primario" data-accion-app="desbloquear">Escribir contraseña</button></div>`;
  } else if (e === ESTADOS.SIN_CONFIGURAR && !preferencia("aviso-sync-oculto", false)) {
    html = `<div class="aviso mv-aviso"><p>Conecta tu repo privado de GitHub para tener la biblioteca en el PC y el celular, y para ver lo que sube la Estación del lector.</p>
      <button class="boton primario" data-accion-app="conectar">Conectar</button>
      <button class="boton fantasma" data-accion-app="ocultar-aviso-sync">Después</button></div>`;
  }
  // Solo se reescribe si cambió: así el aviso entra una vez y no vuelve a entrar en cada estado de la sincronización.
  if (avisos.dataset.html !== html) {
    avisos.dataset.html = html;
    const viejo = avisos.firstElementChild;
    if (!html && viejo && window.Movimiento) Movimiento.quitar(viejo);
    else avisos.innerHTML = html;
  }
  if ($("#dialogo-ajustes").open) pintarAjustesSync();
}
let estadoSyncAnterior = null;

// ---------- toast ----------
let temporizadorToast;
function mostrarToast(texto) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div");
  t.className = "toast mv-aviso";
  t.setAttribute("role", "status");
  t.textContent = texto;
  (document.querySelector("dialog[open]") || document.body).append(t);
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => (window.Movimiento ? Movimiento.quitar(t) : t.remove()), 3500);
}

ganchos.guardar = guardar;
ganchos.pintar = pintar;
ganchos.toast = mostrarToast;
ganchos.abrirFicha = abrirFicha;
ganchos.irA = irA;

// ---------- clics generales ----------
document.addEventListener("click", (e) => {
  const ir = e.target.closest("[data-ir-ruta]");
  if (ir) { irA("rutas", ir.dataset.irRuta); return; }
  const nav = e.target.closest("[data-vista]");
  if (nav) { e.preventDefault(); cambiarVista(nav.dataset.vista); return; }
  const f = e.target.closest("[data-ficha]");
  if (f) { abrirFicha(f.dataset.ficha); return; }
  const a = e.target.closest("[data-accion]");
  if (a?.dataset.accion === "agregar") {
    if (vista === "rutas" && a.classList.contains("agregar-inferior")) agregarEnRutas();
    else if (vista === "referencias") abrirAgregarReferencia();
    else abrirAgregar({ modo: vista === "deseos" ? "deseo" : "nuevo" });
    return;
  }
  const b = e.target.closest("[data-accion-app]");
  if (b) {
    switch (b.dataset.accionApp) {
      case "conectar": abrirConectar(); break;
      case "desbloquear": sync.sincronizar({ interactivo: true }); break;
      case "reintentar": case "sincronizar-ya": sync.sincronizar({ interactivo: true }); break;
      case "inventario": actualizarInventario({ forzar: true }).then(() => mostrarToast(errorInventario || "Inventario actualizado")); break;
      case "olvidar-clave":
        if (confirm("¿Olvidar la contraseña en este dispositivo? Se pedirá otra vez al sincronizar.")) sync.olvidarContrasena();
        break;
      case "ocultar-aviso-sync": {
        guardarPreferencia("aviso-sync-oculto", true);
        const avisos = $("#avisos");
        avisos.dataset.html = "";
        if (avisos.firstElementChild && window.Movimiento) Movimiento.quitar(avisos.firstElementChild);
        else avisos.innerHTML = "";
        break;
      }
      case "desconectar":
        if (confirm("¿Desconectar este dispositivo de GitHub? Los datos siguen aquí y en GitHub; solo deja de sincronizar.")) sync.desconectar();
        break;
    }
  }
  if (e.target.matches("[data-cerrar]")) e.target.closest("dialog").close();
});

document.querySelectorAll("dialog").forEach((d) =>
  d.addEventListener("click", (e) => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  })
);
$("#dialogo-referencia").addEventListener("close", () => {
  if (location.hash.startsWith("#ref/")) history.replaceState(null, "", `#${vista}`);
});
$("#dialogo-ficha").addEventListener("close", () => {
  if (location.hash.startsWith("#libro/")) history.replaceState(null, "", `#${vista}`);
});

// ---------- ajustes ----------
$("#boton-ajustes").addEventListener("click", abrirAjustes);
$("#boton-sync").addEventListener("click", () => {
  if (sync.estado === ESTADOS.SIN_CONFIGURAR) abrirConectar();
  else sync.sincronizar({ interactivo: true });
});

function abrirAjustes() {
  $("#version").textContent = VERSION;
  pintarAjustesApariencia();
  pintarAjustesSync();
  $("#correo-academico").value = correoAcademico();
  $("#dialogo-ajustes").showModal();
}

function pintarAjustesApariencia() {
  const a = estado.datos.ajustes;
  // Tono (solo con Sobrio) y Movimiento: claves compartidas con todas tus apps (apariencia.js).
  $("#seccion-tono").classList.toggle("oculto", a.estilo !== "sobrio" || !window.Apariencia);
  if (window.Apariencia) {
    Apariencia.pintarTonos($("#opciones-tono"), () => aplicarApariencia());
    Apariencia.pintarMovimiento($("#opciones-movimiento"));
  }
  for (const b of $("#opciones-tema").children) b.setAttribute("aria-pressed", String(b.dataset.tema === temaDispositivo()));
  $("#opciones-estilo").innerHTML = ESTILOS.map((x) => `<button type="button" class="estilo-opcion" data-estilo="${x.id}" aria-pressed="${x.id === a.estilo}">
    <span class="mini" style="background:${x.muestra[0]}" aria-hidden="true"><i style="background:${x.muestra[1]}"></i><i style="background:${x.muestra[2]}"></i><i style="background:${x.muestra[3]}"></i></span>
    <span class="nombre-estilo" style="font-family:${x.letra};font-weight:${x.peso}">${x.nombre}</span></button>`).join("");
}

// El color nuevo se extiende en círculo desde el botón que tocaste (si el movimiento lo permite).
function conCirculo(evento, cambio) {
  if (window.Movimiento) Movimiento.cambiarTema(evento, cambio);
  else cambio();
}
$("#opciones-tema").addEventListener("click", (e) => {
  const b = e.target.closest("[data-tema]");
  if (!b) return;
  try { localStorage.setItem(K_TEMA, b.dataset.tema); } catch {}
  conCirculo(e, () => { aplicarApariencia(); pintarAjustesApariencia(); });
});
$("#opciones-estilo").addEventListener("click", (e) => {
  const b = e.target.closest("[data-estilo]");
  if (!b) return;
  estado.datos.ajustes.estilo = b.dataset.estilo;
  conCirculo(e, () => { aplicarApariencia(); pintarAjustesApariencia(); });
  guardar();
});

function pintarAjustesSync() {
  const c = sync.config;
  const info = $("#info-sync");
  const botones = $("#botones-sync");
  const inv = estado.inventario;
  $("#info-inventario").innerHTML = inv
    ? `${inv.archivos?.length || 0} archivos · la Estación lo subió ${escapar(hace(new Date(inv.savedAt).toISOString()))}${inv.datos_del_lector ? ` · datos del lector de ${escapar(hace(inv.datos_del_lector))}` : ""}`
      + (errorInventario ? `<br><span class="error-form">${escapar(errorInventario)}</span>` : "")
    : errorInventario ? `<span class="error-form">${escapar(errorInventario)}</span>`
      : "Todavía no hay inventario. En la Estación del lector: Ajustes → Biblioteca.";
  if (!c) {
    info.textContent = "No está conectada. Los datos viven solo en este dispositivo.";
    botones.innerHTML = `<button class="boton primario" data-accion-app="conectar">Conectar con GitHub</button>`;
    return;
  }
  const cuando = sync.ultimaSincronizacion ? new Date(sync.ultimaSincronizacion).toLocaleString("es-CO") : "aún no";
  info.innerHTML = `Conectada a <code>${escapar(c.usuario)}/${escapar(c.repo)}</code> · ${escapar(TEXTO_SYNC[sync.estado])} · última revisión: ${escapar(cuando)}`;
  botones.innerHTML = `
    <button class="boton" data-accion-app="sincronizar-ya">Sincronizar ahora</button>
    <button class="boton" data-accion-app="inventario">Traer inventario</button>
    ${sync.estado === ESTADOS.BLOQUEADO ? `<button class="boton" data-accion-app="desbloquear">Escribir contraseña</button>` : ""}
    <button class="boton" data-accion-app="conectar">Cambiar conexión</button>
    <button class="boton" data-accion-app="olvidar-clave">Olvidar contraseña aquí</button>
    <button class="boton peligro" data-accion-app="desconectar">Desconectar</button>`;
}

$("#correo-academico").addEventListener("change", (e) => guardarCorreoAcademico(e.target.value));

// Tesis (o Eco) escribió referencias en este dispositivo mientras la Biblioteca estaba abierta: se recargan.
alCambiarOtraApp("biblioteca", async ({ cols = [] }) => {
  const propias = ["referencias", "colecciones"].filter((c) => !cols.length || cols.includes(c));
  if (!propias.length) return;
  const regs = (await sync.store.getAllRecords()).filter((r) => !r.deleted);
  const nuevos = desdeRegistros(regs);
  for (const c of propias) estado.datos[c] = nuevos[c];
  normalizar(estado.datos);
  guardar(); // deja la Biblioteca al día con lo que escribió la otra app, sin borrar nada
  if (!document.activeElement?.matches?.("input, textarea, select")) pintar();
});

// ---------- conectar / contraseña ----------
function abrirConectar() {
  const f = $("#form-conectar");
  const c = sync.config;
  if (c) { f.usuario.value = c.usuario; f.repo.value = c.repo; }
  $("#error-conectar").textContent = "";
  $("#dialogo-conectar").showModal();
}

$("#form-conectar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  const boton = $("#boton-conectar-ok");
  boton.disabled = true;
  boton.textContent = "Probando…";
  $("#error-conectar").textContent = "";
  try {
    $("#dialogo-conectar").close();
    await sync.configurar({ usuario: f.usuario.value, repo: f.repo.value, token: f.token.value });
    f.token.value = "";
    if (sync.estado === ESTADOS.SINCRONIZADO) mostrarToast("Conectado con GitHub");
  } catch (err) {
    $("#error-conectar").textContent = err.message || String(err);
    $("#dialogo-conectar").showModal();
  } finally {
    boton.disabled = false;
    boton.textContent = "Conectar";
  }
});

function pedirContrasena({ isNew }) {
  return new Promise((resolver) => {
    const dlg = $("#dialogo-desbloquear");
    const f = $("#form-desbloquear");
    f.reset();
    $("#titulo-contrasena").textContent = isNew ? "Crea una contraseña de cifrado" : "Escribe tu contraseña de cifrado";
    $("#texto-contrasena").textContent = isNew
      ? "Cifra tus datos antes de subirlos a GitHub. Usa la misma en el PC, en el celular y en la Estación del lector. Si la pierdes, no se pueden recuperar."
      : "Es la contraseña con la que cifraste tu biblioteca en tu otro dispositivo.";
    $("#repetir-contrasena").classList.toggle("oculto", !isNew);
    f.repetir.required = !!isNew;
    $("#error-desbloquear").textContent = "";
    const terminar = (valor) => {
      f.removeEventListener("submit", enviar);
      dlg.removeEventListener("close", cerrar);
      if (dlg.open) dlg.close();
      resolver(valor);
    };
    const enviar = (e) => {
      e.preventDefault();
      if (isNew && f.contrasena.value.length < 8) { $("#error-desbloquear").textContent = "Usa al menos 8 caracteres."; return; }
      if (isNew && f.contrasena.value !== f.repetir.value) { $("#error-desbloquear").textContent = "Las contraseñas no coinciden."; return; }
      terminar(f.contrasena.value);
    };
    const cerrar = () => terminar(null);
    f.addEventListener("submit", enviar);
    dlg.addEventListener("close", cerrar);
    dlg.showModal();
    f.contrasena.focus();
  });
}

// ---------- respaldo ----------
$("#boton-exportar").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "biblioteca", version: VERSION, exportado: new Date().toISOString(), datos: estado.datos }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `biblioteca-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("#archivo-importar").addEventListener("change", async (e) => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  try {
    const json = JSON.parse(await archivo.text());
    const nuevos = json.app === "biblioteca" ? json.datos : json;
    if (!nuevos || !Array.isArray(nuevos.obras)) throw new Error("formato");
    if (!confirm("Esto reemplaza todos los datos actuales por los del respaldo. ¿Seguir?")) return;
    estado.datos = normalizar(nuevos);
    guardar();
    aplicarApariencia();
    pintar();
    $("#dialogo-ajustes").close();
    mostrarToast("Respaldo restaurado");
  } catch {
    mostrarToast("Ese archivo no es un respaldo de la Biblioteca.");
  }
});

// ---------- arranque ----------
estado.datos = normalizar(clonar(sync.datos));
estado.inventario = await inventarioGuardado(sync.store);
aplicarApariencia();
iniciarCatalogo();
iniciarUniversidad();
iniciarRutas();
iniciarDeseos();
iniciarFicha();
iniciarReferencias();
const libroInicial = location.hash.match(/^#libro\/(.+)$/);
const refInicial = location.hash.match(/^#ref\/(.+)$/);
if (refInicial) vista = "referencias";
if (!libroInicial && !refInicial) history.replaceState(null, "", `#${vista}`);
pintar();
listo = true;
pintarEstadoSync(sync.estado, sync.mensaje);
if (libroInicial) abrirFicha(decodeURIComponent(libroInicial[1]));
if (refInicial) abrirReferencia(decodeURIComponent(refInicial[1]));
sync.iniciar();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
