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

// Junta lo que encuentre en las dos fuentes. El traductor casi nunca viene: se escribe a mano.
export async function buscarISBN(texto) {
  const isbn = normalizarISBN(texto);
  if (!isbn) throw new Error("Ese ISBN no es válido. Revisa los dígitos.");
  const [g, o] = await Promise.allSettled([google(isbn), openLibrary(isbn)]);
  const a = g.status === "fulfilled" ? g.value : null;
  const b = o.status === "fulfilled" ? o.value : null;
  if (!a && !b) return { isbn, encontrado: false };
  const r = { isbn, encontrado: true };
  for (const k of ["titulo", "autores", "editorial", "anio", "paginas", "idioma", "portada"]) {
    const va = a?.[k], vb = b?.[k];
    r[k] = (Array.isArray(va) ? va.length : va) ? va : vb ?? va ?? null;
  }
  return r;
}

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
