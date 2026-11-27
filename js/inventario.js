// Trae el inventario que sube la Estación del lector (inventario.enc.json en el mismo repo de datos).
// Está cifrado con la misma contraseña y la misma sal que tus datos, así que se abre con la clave
// que este dispositivo ya tiene guardada: no hay que escribir nada más.
import { createGithub } from "./comun/github.js";
import { decryptJson } from "./comun/crypto.js";

const ARCHIVO = "inventario.enc.json";

function configuracion() {
  try { return JSON.parse(localStorage.getItem("biblioteca:sync")) || null; } catch { return null; }
}

export async function inventarioGuardado(store) {
  return (await store.getMeta("inventario")) || null;
}

// Devuelve { inventario, savedAt } o null si la Estación todavía no ha subido nada.
export async function traerInventario(store) {
  const c = configuracion();
  if (!c?.token) return null;
  const gh = createGithub({ owner: c.owner, repo: c.repo, branch: c.branch || "main", path: ARCHIVO, token: c.token });
  const remoto = await gh.get();
  if (!remoto) return null;
  const archivo = JSON.parse(remoto.text);
  const clave = await store.getMeta("syncKey");
  if (!clave) throw Object.assign(new Error("Falta la contraseña en este dispositivo."), { code: "SIN_CLAVE" });
  if (clave.salt !== archivo.salt || clave.iter !== archivo.iter) {
    throw Object.assign(new Error("La Estación cifró el inventario con otra contraseña. Revisa Ajustes → Biblioteca en la Estación."), { code: "OTRA_CLAVE" });
  }
  const contenido = await decryptJson(clave.key, archivo);
  const guardado = { ...(contenido.inventario || {}), recibido: Date.now(), savedAt: contenido.savedAt };
  await store.setMeta("inventario", guardado);
  return guardado;
}
