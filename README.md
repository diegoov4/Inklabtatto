# INKLAB Tattoo & Piercing · web

Nueva web de INKLAB (estudio de tatuaje y piercing en Plaza Aluche, Madrid), migrada desde el WordPress de inklabmadrid.com y mejorada.

**Versión de demostración:** https://inklabtatoo.diemo.dev (también en https://inklab.diego-ov4.workers.dev). Está oculta a Google (`demo: true`).

## Modo actual: calco exacto de inklabmadrid.com

A petición del cliente, la web pública es un **calco exacto** de inklabmadrid.com: el mismo HTML, CSS, JavaScript (Divi), fuentes, imágenes y vídeos, servido desde Cloudflare sin depender del WordPress.

- `calco-site/`: copia lista para servir. Se genera con
  `python3 scripts/build-calco.py <mirror_wget> <fotos_drive> calco-site` y se sube con
  `bash scripts/upload-site.sh calco-site inklab-calco`. Las imágenes y vídeos (`wp-content/uploads`, `drive/`) solo están en R2 por su tamaño.
- El Worker solo sirve el calco (R2 `inklab-calco`). De la web propia (R2 `inklab-site`) solo se usa `assets/editor.js`. El área de clientes, el registro y las páginas rediseñadas están desactivados.
- El formulario de contacto de Divi se guarda como mensaje en D1 (se ve en «Mensajes» del editor).
- Las fotos que la web cargaba desde Google Drive se sirven desde R2 (`/drive/<id>`). Las reseñas (Trustindex) se cargan desde su servidor original.
- `DEMO = "1"` en `wrangler.toml` oculta la web a los buscadores.

### Páginas y cambios propios sobre el calco

Después de regenerar `calco-site/` con `build-calco.py`, ejecutar en este orden:

1. `python3 scripts/pages/sin_cita.py calco-site` → crea **/sin-cita/** («Sin cita previa»), a partir de la página de Tatuajes: cabecera con caja para escribir por WhatsApp, 4 pasos, los 4 servicios sin cita (tatuajes pequeños, piercing, gemas, cambio de joyería), precio sin cifras, qué mandar por WhatsApp, preguntas frecuentes, reseñas, contacto y franja final. Inspirada en la página «walk-in tattoo» de BHORN (Barcelona), con los datos de INKLAB: lunes a sábado, sin precios ni diseños flash.
2. `python3 scripts/pages/menu.py calco-site` → añade **SIN CITA** (en dorado) después de LÁSER en el menú de ordenador y de móvil de todas las páginas, y normaliza los enlaces antiguos `contactanos.html` / `piercing.html`.
3. `bash scripts/upload-site.sh calco-site inklab-calco`.

Los estilos propios que se cargan en todas las páginas están en `public/assets/overrides.css` (filtro oscuro de la cabecera de Piercing y color del botón SIN CITA).

### Acceso de la dueña (`/editar`)

Solo existe **una cuenta**, la de la dueña (administradora). No hay registro de usuarios ni área de clientes.

- Entrar en **`/editar`**. Tras 5 intentos fallidos desde la misma conexión, el acceso se bloquea 15 minutos. Las sesiones duran 14 días.
- En la web aparece abajo una barra:
  - **Editar**: clic en un texto para cambiarlo, o en una foto para sustituirla (las fotos grandes se reducen a 2000 px antes de subirse).
  - En modo edición, cada cabecera con imagen o vídeo de fondo muestra **📷 Cambiar fondo** / **🎬 Cambiar vídeo** (vídeo MP4/WEBM, máx. 95 MB). Los fondos se guardan como `bg:#id` con el valor CSS en `image_edits.css` y se aplican con un `<style>` en la cabecera de la página.
  - El desplegable **📄** de la barra permite cambiar de página sin salir del modo edición.
  - **Guardar**: guarda los textos cambiados.
  - **en todas las páginas**: para textos o fotos que se repiten (menú, pie).
  - **Mensajes**: mensajes del formulario de contacto, con aviso de nuevos, teléfono, WhatsApp, marcar como atendido y borrar.
  - **Cambios**: todo lo modificado, con **Deshacer**.
  - **Contraseña**: cambio de contraseña (mín. 10 caracteres).
- Textos → D1 `text_edits`; fotos → R2 `inklab-uploads/media/` + D1 `image_edits`. El Worker los aplica al servir el HTML (`src/texts.js`); los archivos del calco no se modifican.
- **Contraseña olvidada**: se restablece con `POST /api/admin/bootstrap` y la clave secreta `SETUP_KEY` (pedírselo al desarrollador).
- Ajustes de estilo propios sobre el calco: `public/assets/overrides.css` (se carga en todas las páginas). Ahí está el filtro oscuro de la cabecera de Piercing.
- Limitaciones: no cambia enlaces ni fondos de secciones sin `id`; si un texto se repite en la misma página, el cambio afecta a todas sus apariciones.

## Web propia (versión rediseñada, sin publicar como portada)

- **Las mismas páginas y URLs que la web original**: portada, tatuajes y sus 8 estilos, piercing y sus 8 zonas, joyería, gemas, láser, micropigmentación, equipo y contacto. Las URLs antiguas (`/contactanos`, `/gemas-dentales`, `/todos-los-tatuajes-v2`) redirigen a las nuevas para no perder posicionamiento.
- **Asistente de cita** (`/cita/`) en 4 pasos: servicio → artista (solo tatuaje y cover up) → idea con fotos → datos. No obliga a registrarse; si el cliente crea la cuenta en el último paso, puede adjuntar fotos y seguir su solicitud.
- **Galería filtrable** (`/galeria/`) con más de 350 trabajos, por artista y por estilo. Los filtros se pueden enlazar, p. ej. `/galeria/?artista=miguel` o `/galeria/?estilo=old-school`.
- **Página propia para cada artista** (`/equipo/patri/`, `/equipo/angel/`, `/equipo/miguel/`, `/equipo/victor/`) con portfolio completo, reseñas que le mencionan y botón de cita con ese artista.
- **Guía de preparación y cuidados** (`/cuidados/`): antes de la cita, cuidados del tatuaje y del piercing, y señales de alarma.
- **Avisos**: el cliente ve un contador cuando el estudio responde a su solicitud, y el estudio ve en la cabecera cuántas solicitudes nuevas hay.
- **Área de clientes** (`/entrar/`, `/cuenta/`):
  - registro e inicio de sesión;
  - solicitudes de cita con hasta 5 fotos de referencia, y seguimiento del estado (recibida → en valoración → presupuesto → cita confirmada → completada);
  - mensajes, presupuesto y fecha de la cita que envía el estudio;
  - «Mis diseños»: favoritos (♥) guardados desde cualquier galería;
  - edición del perfil y cambio de contraseña.
- **Panel del estudio** (`/admin/`): todas las solicitudes con buscador y filtros por estado, botón para enviar la respuesta ya redactada por WhatsApp, respuesta al cliente, cambio de estado, presupuesto y cita, enlaces directos a WhatsApp, y listado de clientes.
- Formulario de contacto público (sin cuenta), galerías con visor a pantalla completa, botón flotante de WhatsApp, mapa que solo se carga al pulsar, SEO (metadatos, datos estructurados de negocio local, `sitemap.xml`) y diseño adaptado al móvil.
- Imágenes optimizadas a WebP: los 237 MB originales pasan a unos 25 MB.

## Estructura

| Ruta | Contenido |
|---|---|
| `build/content.mjs` | Datos del estudio: teléfono, artistas, servicios, reseñas y fotos de cada sección |
| `build/pages.json` | Textos de cada página de servicio, extraídos de la web original |
| `build/build.mjs` | Generador: crea todas las páginas HTML de `public/` |
| `public/` | Web generada: HTML, `assets/` (CSS y JS), `img/` (WebP), `video/` |
| `src/worker.js` | Servidor (Cloudflare Worker): API de usuarios, solicitudes, favoritos, panel y entrega de la web |
| `src/db.js`, `src/schema.js` | Base de datos SQLite dentro de un Durable Object |
| `scripts/upload-site.sh` | Sube `public/` al bucket R2 `inklab-site` (solo los archivos cambiados) |
| `original/` | Copia de la web antigua: HTML completo (`.tar.gz`), textos e ids de las galerías de Google Drive |

Las fotos originales a resolución completa están guardadas como copia de seguridad privada en el bucket R2 `inklab-uploads`, carpeta `backup-web-original/`.

## Cambiar contenidos

1. Edita textos o datos en `build/content.mjs` o `build/pages.json`. Para añadir fotos, ponlas en `public/img/full` y `public/img/thumb` en formato WebP.
2. `npm run dev` para probar en local (usa `wrangler.dev.toml`, que sirve `public/` directamente).
3. `npm run deploy` (genera las páginas, sube los archivos cambiados y publica el Worker).

## Cloudflare

- Worker: `inklab` (cuenta `2324b632f7e2be90b29ac0ad9a77dbf6`).
- R2: `inklab-site` (web) e `inklab-uploads` (fotos de clientes y copia de seguridad).
- Secreto `SETUP_KEY` (`wrangler secret put SETUP_KEY`): solo sirve para crear o ascender cuentas de administrador mediante `POST /api/admin/bootstrap` con la cabecera `x-setup-key`.
- **Dominio definitivo:** en Cloudflare → Workers → `inklab` → Domains & Routes → Add custom domain. Luego cambia `SITE.url` en `build/content.mjs` y vuelve a desplegar.

## Pendiente

Cuando el estudio tenga los datos:

- [ ] **Dominio definitivo.** Añadirlo en `wrangler.toml` (`routes`), cambiar `SITE.url` y poner `SITE.demo = false` en `build/content.mjs` (vuelve a permitir Google), y luego `npm run deploy`. Antes de apagar el WordPress, revisar las redirecciones de URLs antiguas.
- [ ] **Datos legales.** Nombre o razón social y NIF del titular en `legales()` de `build/build.mjs`. Ahora salen con el cartel «En construcción».
- [ ] **Señal y cancelaciones.** Importe de la señal y condiciones de cambio o cancelación. Sustituir el cartel de `/cuidados/` y añadirlas al asistente de cita.
- [ ] **Revisar la guía de cuidados** con los artistas (crema, días con film…).
- [ ] **Eliminar el Durable Object antiguo** (`Store`): ya está todo en D1 y solo queda como copia de seguridad.
