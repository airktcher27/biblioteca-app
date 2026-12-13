// Piezas de HTML que comparten las vistas: portadas, tarjetas y barras de avance.
import { escapar, colorDe, porcentaje, hace, ESTADOS_LECTURA } from "../nucleo.js";
import { autoresTexto } from "../modelo.js";

// Portada: la imagen si existe; si no (o si falla), un "lomo" de color con el título.
export function portada(e, clase = "") {
  const color = colorDe(e.titulo);
  const respaldo = `<div class="portada-texto" style="--c:${color}"><span>${escapar(e.titulo)}</span>${e.autores?.length ? `<small>${escapar(autoresTexto(e.autores))}</small>` : ""}</div>`;
  const img = e.portada
    ? `<img src="${escapar(e.portada)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`
    : "";
  return `<div class="portada ${clase}">${respaldo}${img}</div>`;
}

export function barra(avance) {
  return `<div class="barra-avance"><span style="width:${Math.max(2, Math.round((avance || 0) * 100))}%"></span></div>`;
}

export function insignias(e) {
  const b = [];
  if (e.enPapel) b.push(`<span class="insignia papel">Papel</span>`);
  if (e.digitales?.length) b.push(`<span class="insignia digital">${escapar(e.digitales[0].formato || "Digital")}</span>`);
  if (e.enLector) b.push(`<span class="insignia lector" title="Está en el lector">Lector</span>`);
  return b.join("");
}

export function detalleAvance(e) {
  if (e.avance == null) return "";
  if (e.fuente === "papel") {
    const ed = e.ediciones.find((x) => x.pagina && x.paginas);
    return ed ? `pág. ${ed.pagina} de ${ed.paginas} · en papel` : "en papel";
  }
  const l = e.digitales.find((g) => g.estado === "leyendo")?.lectura;
  return ["en el lector", l?.ultima_vez ? hace(l.ultima_vez) : ""].filter(Boolean).join(" · ");
}

// clase: extra opcional ("mv-aparece" en listas largas). Con .map(tarjetaLibro) llega el índice: se ignora.
export function tarjetaLibro(e, clase) {
  const extra = typeof clase === "string" && clase ? ` ${clase}` : "";
  return `<button type="button" class="libro mv-vivo${extra}" data-ficha="${escapar(e.id)}" data-mv-id="${escapar(e.id)}">
    ${portada(e)}
    <div class="libro-info">
      <b class="libro-titulo">${escapar(e.titulo)}</b>
      <span class="libro-autor">${escapar(autoresTexto(e.autores)) || "&nbsp;"}</span>
      ${e.estado === "leyendo" && e.avance != null ? barra(e.avance) : ""}
      <span class="insignias">${insignias(e)}${e.estado && e.estado !== "leyendo" ? `<span class="insignia estado-${e.estado}">${ESTADOS_LECTURA[e.estado]}</span>` : ""}</span>
    </div>
  </button>`;
}

export function tarjetaLeyendo(e) {
  return `<button type="button" class="leyendo mv-vivo" data-ficha="${escapar(e.id)}">
    ${portada(e, "chica")}
    <div class="leyendo-info">
      <b>${escapar(e.titulo)}</b>
      <span class="libro-autor">${escapar(autoresTexto(e.autores))}</span>
      <div class="leyendo-avance">${barra(e.avance)}<b>${e.avance != null ? porcentaje(e.avance) : "—"}</b></div>
      <span class="detalle">${escapar(detalleAvance(e)) || "sin avance registrado"}</span>
    </div>
  </button>`;
}

export function vacio(titulo, texto, boton = "") {
  return `<div class="vacio-grande"><b>${escapar(titulo)}</b><p>${texto}</p>${boton}</div>`;
}

// Decisión de edición: la que elegiste (y por qué) y las que descartaste.
export function decisionHTML(d) {
  const ed = (x) => [x?.editorial, x?.traductor ? `trad. ${x.traductor}` : "", x?.anio].filter(Boolean).join(" · ");
  return `<div class="decision">
    <p class="elegida"><span class="marca-decision si">Elegí</span> <b>${escapar(ed(d.elegida) || "—")}</b>${d.motivo ? ` <span class="motivo">${escapar(d.motivo)}</span>` : ""}</p>
    ${(d.descartadas || []).filter((x) => ed(x)).map((x) => `<p class="descartada"><span class="marca-decision no">Descarté</span> ${escapar(ed(x))}${x.motivo ? ` <span class="motivo">${escapar(x.motivo)}</span>` : ""}</p>`).join("")}
  </div>`;
}
