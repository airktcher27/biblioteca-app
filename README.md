# Biblioteca

Tus libros en papel y tus lecturas digitales en un solo lugar. Funciona en el PC y en el celular, y se sincroniza
cifrada con un repo privado de GitHub, igual que *Finanzas*, *Semestre* y *Gym*. Lo digital (lo que hay en tu carpeta
**Lecturas**, si está en el lector y cuánto llevas) lo sube la **Estación del lector**.

**Versión 0.1.0 · Fase 1 (catálogo y lectura)**

- **Leyendo ahora:** lo que tienes a medias en papel (página en la que vas) y en el lector (avance de KOReader), juntos.
  Debajo, *Por leer* y *Terminados* del año.
- **Biblioteca:** todos tus libros con portada, búsqueda (título, autor, editorial, traductor) y filtros:
  en papel, digitales, en el lector, por estado y por categoría (las mismas carpetas de Lecturas).
- **Agregar libro en papel:** escanea el código de barras con la cámara del celular (Chrome en Android) o escribe el ISBN.
  Los datos llegan de Google Books y Open Library; el traductor casi nunca viene, así que se escribe a mano.
- **Ficha:** estado (por leer, leyendo, terminado, abandonado), página actual, ejemplares en papel (editorial, traductor,
  año, páginas, ISBN), archivos digitales (carpeta, si está en el lector, avance, subrayados, minutos) y notas.
- **Papel + digital juntos:** un archivo se une solo con su libro si tienen el mismo ISBN o el mismo título y autor.
  Si se equivoca, *No es este libro*. También puedes unir a mano o crear una ficha desde un archivo.
- **Universidad:** las lecturas de cada semestre por materia (y por clase, si las tienes en carpetas), con su avance.
- Tema claro u oscuro y 6 colores.

## Publicarla (una sola vez)

1. **Repo de la app (público):** crea en GitHub el repo `biblioteca-app` y sube todo el contenido de esta carpeta a la raíz.
2. **GitHub Pages:** en `biblioteca-app` → *Settings → Pages* → *Deploy from a branch* → rama `main`, carpeta `/ (root)`.
   La app queda en `https://airktcher27.github.io/biblioteca-app/`.
3. **Repo de datos (privado):** crea `biblioteca-datos` como **Private**. Márcalo para crear un README, así la rama `main` existe desde el principio.
4. **Token:** *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*
   - *Repository access:* **Only select repositories** → `biblioteca-datos`
   - *Permissions → Repository permissions → Contents:* **Read and write**
5. Abre la app → **Conectar** → tu usuario, `biblioteca-datos` y el token. Luego te pide crear una **contraseña de cifrado**.
6. **Estación del lector** → *Ajustes → Biblioteca*: el mismo usuario, repo, token y contraseña → *Guardar y probar*.
   Desde ahí la Estación sube el inventario sola cada vez que algo cambia.
7. En la Biblioteca, *Ajustes → Traer inventario* (o recarga la página).

En el celular: conéctala igual (mismo token y misma contraseña) e instálala desde el menú del navegador:
*Agregar a la pantalla principal*.

> La contraseña cifra los datos antes de subirlos. Si la pierdes, no hay forma de abrir lo que está en GitHub
> (lo que tengas en el dispositivo sigue ahí, y puedes descargar un respaldo .json desde Ajustes).

## Cómo funciona por dentro

- Los datos de la Biblioteca (obras, ejemplares, vínculos) viven en `datos.enc.json`, con el módulo común de sincronización.
- La Estación escribe aparte `inventario.enc.json` en el mismo repo, cifrado con la misma clave. La Biblioteca nunca lo modifica.
- Los archivos digitales se reconocen por su **huella** (la misma que usa KOReader), así que el vínculo con su ficha
  sobrevive si el archivo cambia de nombre o de carpeta.
