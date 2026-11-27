// Buscar datos de un libro por ISBN (Google Books y Open Library) y escanear el código de barras.
import { normalizarISBN } from "./modelo.js";

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function google(isbn) {
  const j = await json(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`);
  const v = j.items?.[0]?.volumeInfo;
  if (!v) return null;
  return {
    titulo: [v.title, v.subtitle].filter(Boolean).join(": "),
    autores: v.authors || [],
    editorial: v.publisher || "",
    anio: v.publishedDate ? Number(v.publishedDate.slice(0, 4)) || null : null,
    paginas: v.pageCount || null,
    idioma: v.language || "",
    portada: v.imageLinks?.thumbnail?.replace(/^http:/, "https:").replace("&edge=curl", "") || null,
  };
}

async function openLibrary(isbn) {
  const j = await json(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`);
  const v = j[`ISBN:${isbn}`];
  if (!v) return null;
  const anio = (v.publish_date || "").match(/\d{4}/);
  return {
    titulo: [v.title, v.subtitle].filter(Boolean).join(": "),
    autores: (v.authors || []).map((a) => a.name),
    editorial: v.publishers?.[0]?.name || "",
    anio: anio ? Number(anio[0]) : null,
    paginas: v.number_of_pages || null,
    idioma: "",
    portada: v.cover?.medium || null,
  };
}

// Open Library por su buscador (otro índice: a veces encuentra lo que la API de libros no).
async function openLibraryBuscador(isbn) {
  const j = await json(`https://openlibrary.org/search.json?isbn=${isbn}&fields=title,subtitle,author_name,first_publish_year,cover_i&limit=1`);
  const v = j.docs?.[0];
  if (!v) return null;
  return {
    titulo: [v.title, v.subtitle].filter(Boolean).join(": "),
    autores: v.author_name || [],
    portada: v.cover_i ? `https://covers.openlibrary.org/b/id/${v.cover_i}-M.jpg` : null,
  };
}

// Catálogo de las bibliotecas de Harvard (20 millones de registros, muchos en español; permite CORS).
const textoMods = (x) => {
  if (x == null) return "";
  if (typeof x === "string") return x;
  if (Array.isArray(x)) return textoMods(x[0]);
  if (typeof x === "object") return textoMods(x["#text"] ?? Object.values(x)[0]);
  return String(x);
};
const lista = (x) => (Array.isArray(x) ? x : x ? [x] : []);
async function harvard(isbn) {
  const j = await json(`https://api.lib.harvard.edu/v2/items.json?identifier=${isbn}&limit=1`);
  const m = lista(j.items?.mods)[0];
  if (!m) return null;
  const ti = lista(m.titleInfo).find((t) => !t["@type"]) || lista(m.titleInfo)[0] || {};
  const titulo = [textoMods(ti.nonSort), textoMods(ti.title)].join("").trim() + (ti.subTitle ? `: ${textoMods(ti.subTitle)}` : "");
  const autores = lista(m.name).map((n) => lista(n.namePart).map(textoMods).filter((p) => !/^\d/.test(p)).join(" ")).filter(Boolean);
  const oi = lista(m.originInfo).find((o) => o.publisher) || lista(m.originInfo)[0] || {};
  const anio = textoMods(oi.dateIssued).match(/\d{4}/);
  const pags = textoMods(m.physicalDescription?.extent).match(/(\d+)\s*p/);
  return {
    titulo: titulo.replace(/\s*[/:;.,]\s*$/, ""),
    autores: autores.map((a) => a.replace(/[,.]\s*$/, "")),
    editorial: textoMods(oi.publisher).replace(/[,;:]\s*$/, ""),
    anio: anio ? Number(anio[0]) : null,
    paginas: pags ? Number(pags[1]) : null,
  };
}

// CrossRef: libros académicos (Guilford, Routledge, Oxford…).
async function crossref(isbn) {
  const j = await json(`https://api.crossref.org/works?filter=isbn:${isbn}&rows=1`);
  const v = j.message?.items?.[0];
  if (!v) return null;
  return {
    titulo: [v.title?.[0], v.subtitle?.[0]].filter(Boolean).join(": "),
    autores: (v.author || v.editor || []).map((a) => [a.given, a.family].filter(Boolean).join(" ")),
    editorial: v.publisher || "",
    anio: v.issued?.["date-parts"]?.[0]?.[0] || null,
  };
}

const FUENTES = [["Google Books", google], ["Open Library", openLibrary], ["Open Library", openLibraryBuscador],
  ["Harvard", harvard], ["CrossRef", crossref]];

// Pregunta a todas las fuentes a la vez y junta lo que encuentre (la primera que tenga cada dato gana).
// El traductor casi nunca viene: se escribe a mano.
export async function buscarISBN(texto) {
  const isbn = normalizarISBN(texto);
  if (!isbn) throw new Error("Ese ISBN no es válido. Revisa los dígitos.");
  const res = await Promise.allSettled(FUENTES.map(([, fn]) => fn(isbn)));
  const hallados = res.map((r, i) => (r.status === "fulfilled" && r.value?.titulo ? [FUENTES[i][0], r.value] : null)).filter(Boolean);
  if (!hallados.length) return { isbn, encontrado: false };
  const r = { isbn, encontrado: true, fuentes: [...new Set(hallados.map(([n]) => n))] };
  for (const k of ["titulo", "autores", "editorial", "anio", "paginas", "idioma", "portada"]) {
    const v = hallados.map(([, x]) => x[k]).find((x) => (Array.isArray(x) ? x.length : x));
    r[k] = v ?? null;
  }
  return r;
}

// Enlaces para buscarlo a mano cuando ninguna fuente lo tiene.
// Acepta un ISBN o un texto ("Psicopolítica Han"). Librería Nacional solo sirve con ISBN.
export const enlacesTiendas = (q) => {
  const t = encodeURIComponent(String(q || "").trim());
  const esIsbn = /^\d{10,13}$/.test(String(q || "").trim());
  return [
    ["Buscalibre", `https://www.buscalibre.com.co/libros/search?q=${t}`],
    ...(esIsbn ? [["Librería Nacional", `https://www.librerianacional.com/${t}`]] : []),
    ["Google", `https://www.google.com/search?q=${t}+libro`],
  ];
};

// ---------- escáner con la cámara ----------
// Usa el lector de códigos del navegador si existe (Chrome en Android); si no (PC, iPhone, Firefox),
// la librería ZXing incluida en la app (js/vendor). Necesita HTTPS, como en GitHub Pages.
export const puedeEscanear = () => !!navigator.mediaDevices?.getUserMedia;

async function nativoSirve() {
  if (!("BarcodeDetector" in window)) return false;
  try { return (await BarcodeDetector.getSupportedFormats()).includes("ean_13"); } catch { return false; }
}

let zxingCargada = null;
function cargarZXing() {
  zxingCargada ||= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = new URL("./vendor/zxing.min.js", import.meta.url).href;
    s.onload = () => ok(window.ZXing);
    s.onerror = () => { zxingCargada = null; mal(new Error("No pude cargar el lector de códigos.")); };
    document.head.append(s);
  });
  return zxingCargada;
}

const mensajeCamara = (e) =>
  e?.name === "NotAllowedError" ? "Necesito permiso para usar la cámara (revisa el candado de la barra de direcciones)."
  : e?.name === "NotFoundError" ? "No encontré ninguna cámara en este dispositivo."
  : e?.name === "NotReadableError" ? "Otra app está usando la cámara."
  : "No pude abrir la cámara.";

export async function escanear(video, { alEncontrar, alError }) {
  let activo = true;
  let parar = () => { activo = false; };
  const restricciones = { video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } };

  if (await nativoSirve()) {
    let stream;
    try {
      const detector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a"] });
      stream = await navigator.mediaDevices.getUserMedia(restricciones);
      video.srcObject = stream;
      await video.play();
      parar = () => { activo = false; stream?.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
      const ciclo = async () => {
        if (!activo) return;
        try {
          const isbn = (await detector.detect(video)).map((c) => normalizarISBN(c.rawValue)).find(Boolean);
          if (isbn) { parar(); alEncontrar(isbn); return; }
        } catch {}
        setTimeout(ciclo, 200);
      };
      ciclo();
    } catch (e) {
      parar();
      alError(mensajeCamara(e));
    }
    return () => parar();
  }

  try {
    const ZXing = await cargarZXing();
    const pistas = new Map([[ZXing.DecodeHintType.POSSIBLE_FORMATS,
      [ZXing.BarcodeFormat.EAN_13, ZXing.BarcodeFormat.EAN_8, ZXing.BarcodeFormat.UPC_A]]]);
    const lector = new ZXing.BrowserMultiFormatReader(pistas, 250);
    parar = () => { activo = false; try { lector.reset(); } catch {} video.srcObject = null; };
    await lector.decodeFromConstraints(restricciones, video, (resultado) => {
      if (!activo || !resultado) return;
      const isbn = normalizarISBN(resultado.getText());
      if (isbn) { parar(); alEncontrar(isbn); }
    });
  } catch (e) {
    parar();
    alError(e?.message?.startsWith("No pude cargar") ? e.message : mensajeCamara(e));
  }
  return () => parar();
}
