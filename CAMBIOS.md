# Cambios

## 0.7.0 · Sobrio y movimiento
- Adopta la base común `diseno-apps` 1.0.0: estilo **Sobrio** (letra Plus Jakarta Sans incluida), **Tono** compartido (12) y **Movimiento** por dispositivo (Automático, Completo, Suave, Apagado).
- Efectos: entrada escalonada, tarjetas que suben, presionar, transición entre pestañas, diálogos y avisos con entrada y salida, círculo al cambiar estilo, modo o tono, check de sincronizado que se dibuja, libros que se reacomodan al filtrar u ordenar, filas que aparecen al bajar y botón *Volver arriba*.
- Con Sobrio, las tarjetas de Inicio usan los colores del tono.
- El service worker guarda la letra y los archivos nuevos para usar sin internet.

## 0.6.0 · Rutas en Paideia
- **Rutas** queda de consulta: tus rutas se arman y se editan en Paideia. Aquí ves el avance y puedes borrar una ruta; un aviso enlaza a Paideia y dice cómo pasarlas (Paideia → Ajustes → Rutas → *Traer libros y rutas de Biblioteca*).
- Lo que marcas como **Terminado** sigue avanzando los pasos aquí y, al abrir Paideia web en el mismo navegador, también allá.
- Referencias que llegan desde una ficha de Paideia (*Enviar a… → Referencias*) muestran **Abrir su ficha** en Conexiones.

## 0.5.0 · Referencias
- Pestaña **Referencias**: agregar por DOI, PMID, ISBN o título (Crossref, doi.org, PubMed, Open Library), con aviso de duplicados.
- Formato **APA 7** para artículos, libros, capítulos, tesis, informes, páginas web y ponencias; cita entre paréntesis y narrativa; clave `@autorañopalabra`.
- Copiar con formato para Word y Google Docs; exportar lista APA, BibTeX, RIS, matriz en Excel y CSV.
- **Matriz de literatura** editable, con las propuestas de Claude resaltadas hasta aceptarlas.
- Colecciones, etiquetas y *Comprobar* (verifica el DOI o PMID).
- PDF de Universidad sin referencia: *Buscar DOI*.
- Conexiones con Notas (notas que la citan, nueva nota) y con Eco.
- Guarda las colecciones y registros que escriban otras apps (Tesis) aunque no los conozca.
- Ajustes → Referencias: correo opcional para Crossref, OpenAlex y Unpaywall.
