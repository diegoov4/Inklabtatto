// Genera todas las páginas HTML de public/ a partir de build/content.mjs y build/pages.json.
// Uso: node build/build.mjs
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  SITE, PAGES, PORTFOLIOS, TATTOO_STYLES, PIERCING_ZONES, SERVICES, ARTISTS, REVIEWS, HOME_FAQ, PROCESS, STUDIO,
  HOME_GALLERY, SERVICE_OPTIONS,
} from './content.mjs';

const ROOT = new URL('../public/', import.meta.url).pathname;
const missing = new Set();
const written = [];

// ---------- utilidades ----------
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = (s = '') => s.toLowerCase().replace(/(^|[\s(¿¡/&·-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const sentence = (s = '') => s.toLowerCase().replace(/^([¿¡"'«\s]*)(\p{L})/u, (m, a, b) => a + b.toUpperCase());

function img(name, size = 'thumb') {
  if (!existsSync(join(ROOT, 'img', 'thumb', name + '.webp'))) missing.add(name);
  return `/img/${size}/${name}.webp`;
}
const drive = (id, w = 800) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;

// Elemento de galería (local o Google Drive)
function galleryItem(item, page, alt = '') {
  const local = !item.startsWith('drive:');
  const thumb = local ? img(item) : drive(item.slice(6), 700);
  const full = local ? img(item, 'full') : drive(item.slice(6), 2000);
  return `<figure class="g-item"><a href="${full}" data-lightbox="${esc(page)}"><img src="${thumb}" alt="${esc(alt)}" loading="lazy" decoding="async"></a><button class="fav" type="button" data-fav="${full}" data-page="${esc(page)}" aria-label="Guardar en mis diseños" title="Guardar en mis diseños">${ICONS.heart}</button></figure>`;
}
const gallery = (items, page, alt) => items.length ? `<div class="gallery">${items.map((i) => galleryItem(i, page, alt)).join('')}</div>` : '';

const ICONS = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.5-.3Z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M5 3h3l2 5-2.5 1.5a11 11 0 0 0 7 7L16 14l5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2Z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-9-9a4.9 4.9 0 0 1 9-3.6A4.9 4.9 0 0 1 21 11c-2 4.6-9 9-9 9Z" fill="currentColor" stroke="currentColor" stroke-width="1.6"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="10" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2 3 6.9 7.5.7-5.7 5 1.7 7.4L12 18.3 5.5 22l1.7-7.4-5.7-5 7.5-.7Z"/></svg>',
};

const LOGO = `<svg class="logo" viewBox="0 0 120 64" role="img" aria-label="INKLAB"><path d="M60 3 116 61H4Z" fill="none" stroke="currentColor" stroke-width="3"/><text x="60" y="53" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="600" font-size="15" letter-spacing=".5" fill="currentColor">INKL<tspan font-size="16">Δ</tspan>B</text></svg>`;

// ---------- layout ----------
function nav() {
  return `
<header class="site-header" id="top">
  <div class="wrap header-in">
    <a class="brand" href="/" aria-label="INKLAB · inicio">${LOGO}</a>
    <nav class="main-nav" id="main-nav" aria-label="Principal">
      <ul>
        <li class="has-sub"><a href="/tatuajes/">Tattoo</a><button class="sub-toggle" aria-label="Ver estilos" type="button">+</button>
          <ul class="sub"><li><a href="/tatuajes/">Todos los tatuajes</a></li>${TATTOO_STYLES.map((s) => `<li><a href="/${s.slug}/">${esc(s.name)}</a></li>`).join('')}</ul></li>
        <li class="has-sub"><a href="/piercing/">Piercing</a><button class="sub-toggle" aria-label="Ver zonas" type="button">+</button>
          <ul class="sub"><li><a href="/piercing/">Todos los piercing</a></li>${PIERCING_ZONES.map((s) => `<li><a href="/${s.slug}/">${esc(s.name)}</a></li>`).join('')}</ul></li>
        <li class="has-sub"><a href="/gemas/">Más servicios</a><button class="sub-toggle" aria-label="Ver servicios" type="button">+</button>
          <ul class="sub"><li><a href="/gemas/">Gemas dentales</a></li><li><a href="/laser/">Eliminación láser</a></li><li><a href="/micropigmentacion/">Micropigmentación</a></li><li><a href="/joyeria/">Joyería</a></li><li><a href="/cuidados/">Preparación y cuidados</a></li></ul></li>
                <li><a href="/galeria/">Galería</a></li>
        <li><a href="/equipo/">Equipo</a></li>
        <li><a href="/contacto/">Contacto</a></li>
      </ul>
    </nav>
    <div class="header-actions">
      <a class="btn btn-gold btn-sm hide-sm" href="${SITE.whatsapp}" target="_blank" rel="noopener">${ICONS.wa}<span>WhatsApp</span></a>
      <a class="btn btn-line btn-sm account-link" href="/entrar/" data-account>${ICONS.user}<span data-account-label>Entrar</span><span class="notice" data-notice hidden></span></a>
      <button class="burger" type="button" aria-label="Abrir menú" aria-controls="main-nav" aria-expanded="false"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>`;
}

function footer() {
  return `
<section class="cta-band">
  <div class="wrap cta-in">
    <div><p class="kicker">Hablemos de tu idea</p><h2>¿Lo hablamos?</h2><p>Cuéntanos qué quieres hacer y te ayudamos a ordenar el siguiente paso antes de reservar.</p></div>
    <div class="cta-actions">
      <a class="btn btn-gold" href="/cita/">Pedir cita online</a>
      <a class="btn btn-line" href="${SITE.whatsapp}" target="_blank" rel="noopener">${ICONS.wa}WhatsApp</a>
      <a class="btn btn-line" href="tel:${SITE.phone}">${ICONS.phone}${SITE.phoneText}</a>
    </div>
  </div>
</section>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <a class="brand" href="/">${LOGO}</a>
      <p>Estudio de tatuaje, piercing y servicios especializados en Madrid. Asesoramiento antes, durante y después de cada proyecto.</p>
      <div class="social"><a href="${SITE.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${ICONS.ig}</a><a href="${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICONS.wa}</a><a href="tel:${SITE.phone}" aria-label="Llamar">${ICONS.phone}</a></div>
    </div>
    <div><h3>Servicios</h3><ul><li><a href="/tatuajes/">Tatuajes</a></li><li><a href="/piercing/">Piercing</a></li><li><a href="/micropigmentacion/">Micropigmentación</a></li><li><a href="/gemas/">Gemas dentales</a></li><li><a href="/laser/">Eliminación láser</a></li><li><a href="/joyeria/">Joyería piercing</a></li></ul></div>
    <div><h3>Estudio</h3><ul><li><a href="/equipo/">Equipo INKLAB</a></li><li><a href="/galeria/">Galería de trabajos</a></li><li><a href="/cuidados/">Preparación y cuidados</a></li><li><a href="/cita/">Pedir cita</a></li><li><a href="/contacto/">Contacto</a></li><li><a href="/entrar/">Área de clientes</a></li></ul></div>
    <div><h3>Visítanos</h3><p class="ico">${ICONS.pin}<span>Centro Comercial Plaza Aluche<br>${SITE.street} · ${SITE.postal} ${SITE.city}</span></p><p>${SITE.hours}</p><p><a href="tel:${SITE.phone}">${SITE.phoneText}</a><br><a href="mailto:${SITE.email}">${SITE.email}</a></p><a class="link-arrow" href="${SITE.maps}" target="_blank" rel="noopener">Cómo llegar ${ICONS.arrow}</a></div>
  </div>
  <div class="wrap footer-bottom">
    <p>© ${new Date().getFullYear()} INKLAB Madrid. Todos los derechos reservados.</p>
    <p class="legal-links"><a href="/privacidad/">Política de privacidad</a><a href="/aviso-legal/">Aviso legal</a><a href="/cookies/">Cookies</a></p>
  </div>
</footer>
<div class="mobile-bar"><a class="btn btn-gold" href="/cita/">Pedir cita</a><a class="btn btn-wa" href="${SITE.whatsapp}" target="_blank" rel="noopener">${ICONS.wa}WhatsApp</a></div>
<a class="wa-float" href="${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">${ICONS.wa}</a>
<div class="lightbox" id="lightbox" hidden><button class="lb-close" type="button" aria-label="Cerrar">×</button><button class="lb-prev" type="button" aria-label="Anterior">‹</button><img alt=""><button class="lb-next" type="button" aria-label="Siguiente">›</button></div>`;
}

const LOCAL_BUSINESS = {
  '@context': 'https://schema.org', '@type': 'TattooParlor', name: SITE.name, url: SITE.url, telephone: SITE.phone, email: SITE.email,
  image: SITE.url + '/img/full/' + STUDIO.interior + '.webp',
  address: { '@type': 'PostalAddress', streetAddress: 'Centro Comercial Plaza Aluche, ' + SITE.street, postalCode: SITE.postal, addressLocality: SITE.city, addressCountry: 'ES' },
  sameAs: [SITE.instagram], aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.9', reviewCount: String(SITE.reviewsCount) },
};

function schemaTags(schema) {
  const list = schema ? [schema] : [];
  if (FAQ_ACC.length) list.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ_ACC.map((f) => ({ '@type': 'Question', name: sentence(f.q), acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  FAQ_ACC = [];
  return list.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('');
}

function page({ path, title, description, body, bodyClass = '', noindex = false, schema = null, ogImage = STUDIO.interior }) {
  const out = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE.url}${path}">
${noindex || SITE.demo ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="INKLAB Tattoo & Piercing">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="${SITE.url}/img/full/${ogImage}.webp">
<meta name="theme-color" content="#050505">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/img/thumb/2026-10-cropped-img-0982.webp">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css?v=${BUILD}">
${schemaTags(schema)}
<script src="/assets/app.js?v=${BUILD}" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Saltar al contenido</a>
<div class="test-banner">Versión de prueba · algunas secciones están en construcción</div>
${nav()}
<main id="main">
${body}
</main>
${footer()}
</body>
</html>`;
  const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, out);
  written.push(path);
}
const BUILD = Date.now().toString(36);

// ---------- bloques reutilizables ----------
const UC = (title, text) => `<div class="uc"><span class="uc-tag">🚧 En construcción</span><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
const kicker = (t) => (t ? `<p class="kicker">${esc(t)}</p>` : '');
const btnWa = (label = 'Escribir por WhatsApp') => `<a class="btn btn-line" href="${SITE.whatsapp}" target="_blank" rel="noopener">${ICONS.wa}${label}</a>`;
const btnBook = (label = 'Pedir cita online', service = '') => `<a class="btn btn-gold" href="/cita/${service ? `?servicio=${encodeURIComponent(service)}` : ''}">${label}</a>`;

let FAQ_ACC = [];
function faqBlock(items, title = 'Preguntas frecuentes', k = 'Antes de decidir') {
  if (!items.length) return '';
  FAQ_ACC.push(...items);
  return `<section class="section"><div class="wrap narrow">${kicker(k)}<h2>${esc(title)}</h2><div class="faq">${items
    .map((f) => `<details><summary>${esc(sentence(f.q))}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></div></section>`;
}

function reviewsBlock() {
  return `<section class="section section-dark reviews">
  <div class="wrap">
    <div class="split-head">${kicker('Opiniones de clientes · Google')}<h2>Nosotros podremos decir muchas cosas…</h2>
      <p>Lo que realmente nos importa es cómo se va la gente del estudio. Esto es lo que nos han escrito en Google.</p></div>
    <div class="rating"><span class="stars">${ICONS.star.repeat(5)}</span><strong>Excelente</strong><span>Más de ${SITE.reviewsCount} reseñas en Google</span></div>
    <div class="reviews-track">${REVIEWS.map((r) => `<blockquote class="review"><span class="stars">${ICONS.star.repeat(5)}</span><p>${esc(r.text)}</p><cite>${esc(r.name)}</cite></blockquote>`).join('')}</div>
    <p class="center"><a class="link-arrow" href="${SITE.maps}" target="_blank" rel="noopener">Ver todas las reseñas en Google ${ICONS.arrow}</a></p>
  </div>
</section>`;
}

function channels(title = 'Cuéntanos tu idea') {
  return `<section class="section">
  <div class="wrap">
    ${kicker('Elige cómo contactar')}<h2>${esc(title)}</h2>
    <div class="cards cards-4">
      <a class="card channel" href="/cita/"><span class="num">01 · Online</span><h3>Pide cita online</h3><p>En 4 pasos: servicio, artista, tu idea con fotos de referencia y tus datos. Te respondemos con presupuesto.</p><span class="link-arrow">Empezar ${ICONS.arrow}</span></a>
      <a class="card channel" href="${SITE.whatsapp}" target="_blank" rel="noopener"><span class="num">02 · WhatsApp</span><h3>Escríbenos</h3><p>Cuéntanos qué necesitas y te respondemos con un WhatsApp.</p><span class="link-arrow">Abrir WhatsApp ${ICONS.arrow}</span></a>
      <a class="card channel" href="tel:${SITE.phone}"><span class="num">03 · Teléfono</span><h3>Llámanos</h3><p>Si prefieres resolverlo hablando, llama directamente al estudio.</p><span class="link-arrow">${SITE.phoneText} ${ICONS.arrow}</span></a>
      <a class="card channel" href="${SITE.instagram}" target="_blank" rel="noopener"><span class="num">04 · Instagram</span><h3>Envíanos un DM</h3><p>También puedes escribirnos por Instagram y enseñarnos referencias.</p><span class="link-arrow">@inklabmadrid ${ICONS.arrow}</span></a>
    </div>
  </div>
</section>`;
}

function tileGrid(items, { numLabel = '', cta = 'Ver' } = {}) {
  return `<div class="tiles">${items.map((s, i) => {
    const src = s.drive ? drive(s.drive, 900) : img(s.img);
    return `<a class="tile" href="/${s.slug}/"><img src="${src}" alt="${esc(s.name)}" loading="lazy"><div class="tile-body">${numLabel ? `<span class="num">${numLabel} ${String(i + 1).padStart(2, '0')}</span>` : ''}<h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p><span class="link-arrow">${cta} ${ICONS.arrow}</span></div></a>`;
  }).join('')}</div>`;
}

// ---------- PORTADA ----------
function home() {
  const body = `
<section class="hero">
  <video class="hero-media" autoplay muted loop playsinline preload="metadata" poster="/video/inklab-tattoo-poster.jpg"><source src="/video/inklab-tattoo.mp4" type="video/mp4"></video>
  <div class="hero-shade"></div>
  <div class="wrap hero-in">
    <p class="kicker">INKLAB · Madrid · on the road desde 2003</p>
    <h1><span class="gold">INKLAB</span><br>Estudio de tattoo &amp; piercing en <span class="gold">Aluche</span></h1>
    <p class="lead">Cada tatuaje y cada piercing empiezan mucho antes de la aguja: escuchando, asesorando y dedicando el tiempo necesario para que tomes una decisión de la que te sientas orgulloso durante muchos años.</p>
    <div class="actions">${btnBook('Pide tu cita online')}${btnWa('Cuéntanos tu idea')}</div>
    <ul class="hero-facts"><li><strong>+20</strong> años de experiencia</li><li><strong>4.9 ★</strong> ${SITE.reviewsCount}+ reseñas</li><li><strong>Titanio</strong> ASTM F136</li></ul>
  </div>
</section>
<div class="marquee" aria-hidden="true"><div>${'<span>Tinta</span><span>Técnica</span><span>Be different</span><span>INKLAB</span><span>Tatuaje</span><span>Piercing</span><span>Madrid</span>'.repeat(4)}</div></div>

<section class="section section-cream">
  <div class="wrap two-col">
    <div>
      <h2>Por qué confiar en INKLAB.</h2>
      <p class="muted-up">Elegir tu estudio de tatuaje &amp; piercing no debe depender sólo de una foto bonita: también del equipo que va a acompañarte, de la higiene, del criterio técnico y de la atención antes y después de la sesión.</p>
      <div class="stats">
        <div class="stat"><strong>+20 años</strong><span>de experiencia acumulada en tatuaje, piercing y atención al cliente.</span></div>
        <div class="stat"><strong>Criterio</strong><span>También decimos que no. A veces la mejor decisión es cambiar de idea.</span></div>
        <div class="stat"><strong>360º</strong><span>Asesoramiento antes, durante y después de la sesión.</span></div>
      </div>
    </div>
    <figure class="photo tall"><img src="${img(STUDIO.interior, 'full')}" alt="Interior del estudio INKLAB en Madrid" loading="lazy"></figure>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="split-head">${kicker('El equipo')}<h2>Artistas que escuchan antes de tatuar.</h2><p>Cada artista tiene su lenguaje, su técnica y su forma de trabajar. Elige o te ayudamos a encontrar quién encaja mejor con tu idea.</p></div>
    <div class="artists">${ARTISTS.map((a) => `<a class="artist" href="/equipo/${a.id}/"><img src="${img(a.img)}" alt="${esc(a.full)}" loading="lazy"><div><h3>${esc(a.name)}</h3><p>${esc(a.role)}</p><p class="tags">${a.tags.map(esc).join(' · ')}</p></div></a>`).join('')}</div>
  </div>
</section>

<section class="section section-dark">
  <div class="wrap">
    <div class="split-head">${kicker('Lo que hacemos')}<h2>Seis servicios. Una misma filosofía.</h2><p>Tatuajes, piercing, venta de joyería, micropigmentación, gemas dentales y láser con asesoramiento profesional, ejecución cuidada y una estética pensada para cada persona.</p></div>
    ${tileGrid(SERVICES, { cta: 'Ver servicio' })}
  </div>
</section>

<section class="section section-cream">
  <div class="wrap two-col">
    <figure class="photo"><img src="${img(STUDIO.work, 'full')}" alt="Trabajo de INKLAB" loading="lazy"></figure>
    <div>
      ${kicker('Tu proyecto debe llegar al especialista adecuado')}
      <h2>No tienes que elegir a ciegas.</h2>
      <p><strong>No todos hacemos lo mismo, menos mal.</strong> INKLAB reúne profesionales con estilos y especialidades diferentes. Revisamos tu idea y la asignamos al artista que mejor se adapte.</p>
      <p>Cuéntanos qué quieres hacer, la zona y tus referencias. Nosotros nos encargamos del resto.</p>
      <div class="actions">${btnBook('Envíanos tu idea')}${btnWa('WhatsApp')}</div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="split-head">${kicker('Antes de reservar')}<h2>Sabes qué ocurrirá antes de tu sesión.</h2><p>Desde el primer mensaje hasta la cicatrización, cada paso está pensado para resolver dudas, asignarte al especialista adecuado y que sea una experiencia que quieras repetir.</p></div>
    <ol class="steps">${PROCESS.map((s, i) => `<li><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p></li>`).join('')}</ol>
    <div class="actions">${btnBook('Empezar: cuéntanos tu idea')}<a class="btn btn-line" href="/cuidados/">¿Primera vez? Cómo prepararte</a></div>
  </div>
</section>

<section class="section section-dark">
  <div class="wrap">
    <div class="split-head">${kicker('Trabajos reales')}<h2>Hecho en INKLAB.</h2><p>Una muestra de tatuajes y piercings del estudio. Pulsa ♥ para guardar los que te inspiren en tu área de cliente.</p></div>
    <div class="chips style-strip">${TATTOO_STYLES.map((s) => `<a class="chip" href="/galeria/?estilo=${s.slug}">${esc(s.name)}</a>`).join('')}<a class="chip" href="/galeria/?estilo=piercing">Piercing</a></div>
    ${gallery(HOME_GALLERY, 'inicio', 'Trabajo de INKLAB')}
    <p class="center"><a class="btn btn-gold" href="/galeria/">Ver la galería completa</a> <a class="btn btn-line" href="/equipo/">Conocer al equipo</a></p>
  </div>
</section>

${reviewsBlock()}
${faqBlock(HOME_FAQ, 'Lo que necesitas saber antes de venir.')}
${channels('Pide cita')}
${mapBlock()}`;
  page({ path: '/', title: 'INKLAB Tattoo & Piercing | Estudio de tatuaje y piercing en Madrid (Aluche)', description: 'Estudio de tatuaje y piercing en Aluche, Madrid. Tatuajes personalizados, piercing con titanio ASTM F136, gemas dentales, láser y micropigmentación. Pide cita online.', body, bodyClass: 'home', schema: LOCAL_BUSINESS });
}

function mapBlock() {
  return `<section class="section section-cream">
  <div class="wrap two-col">
    <div>${kicker('Ven a vernos')}<h2>Plaza Aluche.</h2>
      <p>Estamos en el <strong>Centro Comercial Plaza Aluche</strong>, ${SITE.street} · ${SITE.postal} ${SITE.city}. Ven a conocernos, enseñarnos referencias o resolver tus dudas directamente con el equipo.</p>
      <dl class="facts"><div><dt>Ubicación</dt><dd>Madrid · Aluche</dd></div><div><dt>Atención</dt><dd>${SITE.hours}</dd></div><div><dt>Teléfono</dt><dd><a href="tel:${SITE.phone}">${SITE.phoneText}</a></dd></div><div><dt>Email</dt><dd><a href="mailto:${SITE.email}">${SITE.email}</a></dd></div></dl>
      <a class="btn btn-dark" href="${SITE.maps}" target="_blank" rel="noopener">${ICONS.pin}Cómo llegar</a>
    </div>
    <div class="map" data-map="${SITE.mapEmbed}"><img src="${img(STUDIO.storefront, 'full')}" alt="Fachada de INKLAB en el Centro Comercial Plaza Aluche" loading="lazy"><button class="btn btn-gold" type="button">Cargar mapa</button></div>
  </div>
</section>`;
}

// ---------- PÁGINAS DE SERVICIO (estilos, zonas, servicios) ----------
function servicePage(slug, opts = {}) {
  const d = PAGES[slug];
  if (!d) throw new Error('Falta contenido para ' + slug);
  const items = [...(opts.extraImgs || []), ...d.imgs, ...d.drive.map((id) => 'drive:' + id)];
  const uniq = [...new Set(items)];
  const parent = opts.parent;
  const siblings = parent === 'tatuajes' ? TATTOO_STYLES : parent === 'piercing' ? PIERCING_ZONES : null;
  const factors = opts.factors || d.factors;
  const h1 = opts.h1 || cap(d.h1);
  const crumbs = `<nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a>${parent ? ` / <a href="/${parent}/">${parent === 'tatuajes' ? 'Tatuajes' : 'Piercing'}</a>` : ''} / <span>${esc(opts.name || h1)}</span></nav>`;
  const heroImg = opts.hero ? (opts.hero.startsWith('drive:') ? drive(opts.hero.slice(6), 1600) : img(opts.hero, 'full')) : null;
  const body = `
<section class="page-hero${heroImg ? ' has-img' : ''}">
  ${heroImg ? `<img class="hero-media" src="${heroImg}" alt="" fetchpriority="high">` : ''}
  <div class="hero-shade"></div>
  <div class="wrap">
    ${crumbs}
    ${kicker(opts.kicker || d.kicker || d.intro_kicker)}
    <h1>${esc(h1)}</h1>
    <p class="lead">${esc(d.lead)}</p>
    <div class="actions">${btnBook('Pedir cita online', opts.service)}${btnWa()}</div>
  </div>
</section>
<section class="section section-cream">
  <div class="wrap two-col">
    <div>${kicker(d.intro_kicker)}<h2>${esc(sentence(d.intro_h))}</h2></div>
    <div>${d.intro_p.map((p) => `<p>${esc(p)}</p>`).join('')}${opts.introExtra || ''}</div>
  </div>
</section>
${opts.before || ''}
${uniq.length ? `<section class="section section-dark"><div class="wrap"><div class="split-head">${kicker('Trabajos reales · INKLAB Madrid')}<h2>${esc(opts.galleryTitle || 'Sobre piel real.')}</h2><p>Pulsa una imagen para verla en grande o ♥ para guardarla en tu área de cliente.</p></div>${gallery(uniq, slug, opts.name || h1)}</div></section>` : ''}
${factors.length ? `<section class="section"><div class="wrap">${kicker('Antes de decidir')}<h2>${esc(sentence(d.factors_h || 'Lo que cambia el resultado.'))}</h2><div class="cards cards-${Math.min(factors.length, 4)}">${factors.map((f, i) => `<div class="card"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(cap(f.t))}</h3><p>${esc(f.p)}</p></div>`).join('')}</div></div></section>` : ''}
${opts.after || ''}
${faqBlock(d.faq, opts.faqTitle || 'Preguntas frecuentes.')}
${siblings ? `<section class="section section-cream"><div class="wrap">${kicker(parent === 'tatuajes' ? 'Otros estilos' : 'Otras zonas')}<h2>${parent === 'tatuajes' ? 'Ocho caminos. Una sola piel.' : 'Ocho zonas. Un mismo criterio.'}</h2><div class="chips">${siblings.filter((s) => s.slug !== slug).map((s) => `<a class="chip" href="/${s.slug}/">${esc(s.name)}</a>`).join('')}</div></div></section>` : ''}`;
  page({
    path: `/${slug}/`, title: `${opts.title || cap(d.h1).replace(/\.$/, '')} | INKLAB Madrid`,
    description: d.lead.slice(0, 158), body, ogImage: opts.hero && !opts.hero.startsWith('drive:') ? opts.hero : STUDIO.interior,
  });
}

// ---------- TATUAJES (hub) ----------
function tatuajes() {
  const d = PAGES.tatuajes;
  const body = `
<section class="page-hero has-img">
  <img class="hero-media" src="${img('2026-10-24-proyecto-brazo-oriental-sesion', 'full')}" alt="" fetchpriority="high">
  <div class="hero-shade"></div>
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Tatuajes</span></nav>
    ${kicker('INKLAB · Tatuajes')}
    <h1>Tatuajes personalizados.</h1>
    <p class="lead">INKLAB lleva tatuando desde 2017 en el Centro Comercial Plaza Aluche. Diferentes estilos, diferentes artistas y una misma forma de trabajar: criterio, experiencia y cuidado en cada sesión.</p>
    <div class="actions">${btnBook('Pedir cita online', 'Tatuaje')}${btnWa('Cuéntanos tu idea')}</div>
  </div>
</section>
<section class="section section-cream">
  <div class="wrap two-col">
    <div>${kicker('Hechos para quedarse')}<h2>Tatuarse no es elegir un dibujo de un catálogo.</h2></div>
    <div><p>Es decidir qué quieres llevar contigo. En INKLAB escuchamos la idea, analizamos lo que buscas y encontramos el artista y el enfoque adecuados para convertirla en un tatuaje que tenga sentido para ti.</p>
    <p>Tatuamos desde piezas pequeñas hasta un brazo, una pierna o un body suit. Todos los tatuajes que salen de INKLAB son tratados con el mismo respeto. También hacemos cover up, con asesoramiento previo.</p>
    <p>Si es tu primer tattoo, tranquilo: no te dejamos solo. Sabemos que tienes un millón de dudas y estaremos para ayudarte antes y después de tatuarte.</p></div>
  </div>
</section>
<section class="section">
  <div class="wrap"><div class="cards cards-4">
    <div class="card"><span class="num">01</span><h3>Idea</h3><p>Trae una referencia o simplemente una idea. Nosotros te ayudamos a darle forma.</p></div>
    <div class="card"><span class="num">02</span><h3>Zona</h3><p>Tamaño, ubicación, composición y envejecimiento también forman parte del diseño.</p></div>
    <div class="card"><span class="num">03</span><h3>Precio</h3><p>Depende del diseño, el tamaño, la zona del cuerpo, la dificultad y el tiempo. Claro y sin rodeos.</p></div>
    <div class="card"><span class="num">04</span><h3>Cuidados</h3><p>Te explicamos el aftercare y qué señales conviene vigilar. Estaremos contigo antes y después del tattoo.</p></div>
  </div></div>
</section>
<section class="section section-dark">
  <div class="wrap">
    <div class="split-head">${kicker('Estilos INKLAB')}<h2>Ocho caminos. Una sola piel.</h2><p>No necesitas aprenderte nombres técnicos para reservar. Mira qué lenguaje visual se parece a tu idea y nosotros te ayudamos a ajustar tamaño, zona y artista.</p></div>
    ${tileGrid(TATTOO_STYLES, { numLabel: 'Estilo', cta: 'Ver estilo' })}
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="split-head">${kicker('Primer tatuaje · proceso · presupuesto')}<h2>Antes de la aguja ya deberías tenerlo claro.</h2><p>Revisamos zona, tamaño, estilo, viabilidad, presupuesto y cuidados antes de reservar. El objetivo es que sepas qué estás decidiendo antes de marcar tu piel.</p></div>
    <div class="cards cards-3">
      <div class="card"><span class="num">01</span><h3>Idea y referencia</h3><p>Nos cuentas qué quieres, dónde lo quieres y qué referencias tienes para entender intención, estilo y viabilidad.</p></div>
      <div class="card"><span class="num">02</span><h3>Diseño y presupuesto</h3><p>Influyen tamaño, zona, nivel de detalle, tiempo de trabajo, diseño previo y dificultad técnica.</p></div>
      <div class="card"><span class="num">03</span><h3>Tatuaje y cuidados</h3><p>Durante la cita trabajamos con higiene y al terminar explicamos limpieza, cremas y tiempos de curación.</p></div>
    </div>
  </div>
</section>
<section class="section section-dark"><div class="wrap"><div class="split-head">${kicker('Trabajos reales')}<h2>Tatuajes INKLAB.</h2><p>Pulsa ♥ para guardar los que te inspiren.</p></div>${gallery([...new Set([...d.imgs, ...d.drive.map((x) => 'drive:' + x)])], 'tatuajes', 'Tatuaje INKLAB')}</div></section>
${reviewsBlock()}`;
  page({ path: '/tatuajes/', title: 'Tatuajes personalizados en Madrid | INKLAB Aluche', description: 'Tatuajes personalizados en Madrid: fine line, blackwork, old school, realismo, anime, lettering y cover up. Estudio en Plaza Aluche desde 2017.', body, ogImage: '2026-10-24-proyecto-brazo-oriental-sesion' });
}

// ---------- PIERCING (hub) ----------
function piercing() {
  const d = PAGES.piercing;
  const body = `
<section class="page-hero has-img">
  <video class="hero-media" autoplay muted loop playsinline preload="metadata"><source src="/video/inklab-piercing.mp4" type="video/mp4"></video>
  <div class="hero-shade"></div>
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Piercing</span></nav>
    ${kicker('INKLAB · Piercing')}
    <h1>Piercing profesional.</h1>
    <p class="lead">${esc(d.lead)}</p>
    <div class="actions">${btnBook('Pedir cita online', 'Piercing')}${btnWa('Cuéntanos la zona')}</div>
  </div>
</section>
<section class="section section-cream">
  <div class="wrap two-col">
    <div>${kicker('Menos impulso. Más criterio.')}<h2>Todo lo importante antes de perforarte.</h2></div>
    <div><p>Anatomía, joya inicial, material, cuidados, cicatrización y seguimiento. La idea es que entiendas la decisión antes de hacerla y sepas cuándo conviene revisar o hacer downsize.</p></div>
  </div>
  <div class="wrap"><div class="cards cards-4">${d.factors.concat([{ t: 'Downsize', p: 'Cuando baja la inflamación, algunas perforaciones necesitan una barra más corta para evitar enganchones y migraciones.' }]).slice(0, 4).map((f, i) => `<div class="card"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(cap(f.t))}</h3><p>${esc(f.p)}</p></div>`).join('')}</div></div>
</section>
<section class="section section-dark">
  <div class="wrap">
    <div class="split-head">${kicker('Piercings INKLAB')}<h2>Ocho zonas. Un mismo criterio.</h2><p>No necesitas saber el nombre exacto de la joya para escribirnos. Elige la zona que te interesa y te orientamos sobre anatomía, pieza inicial, cuidados y seguimiento.</p></div>
    ${tileGrid(PIERCING_ZONES, { numLabel: 'Piercing', cta: 'Ver zona' })}
  </div>
</section>
<section class="section">
  <div class="wrap two-col">
    <figure class="photo tall"><img src="${img(STUDIO.piercer, 'full')}" alt="Anillador de INKLAB" loading="lazy"></figure>
    <div>${kicker('El anillador')}<h2>Anatomía, técnica y seguimiento. No solo una aguja.</h2>
      <p>Una perforación bien planteada empieza antes de perforar: se valora la zona, el ángulo, la joya inicial, el material y cómo se revisará la evolución. El objetivo es que cada decisión tenga un motivo técnico y no sea improvisada.</p>
      <ul class="checks"><li><strong>Valoración.</strong> Revisamos zona, anatomía y viabilidad antes de decidir la perforación y el ángulo.</li><li><strong>Joya inicial.</strong> Titanio ASTM F136 de rosca interna, elegida por zona e inflamación esperable.</li><li><strong>Cuidados.</strong> No tocar, no girar la joya, evitar presión y seguir la limpieza indicada.</li><li><strong>Revisión.</strong> Según la zona y la evolución, revisamos y hacemos downsize cuando corresponde.</li></ul>
      <div class="actions">${btnBook('Reservar valoración', 'Piercing')}</div>
    </div>
  </div>
</section>
<section class="section section-dark"><div class="wrap"><div class="split-head">${kicker('Trabajos reales')}<h2>Piercings INKLAB.</h2><p>Pulsa ♥ para guardar los que te inspiren.</p></div>${gallery([...new Set([...d.imgs, ...d.drive.map((x) => 'drive:' + x)])], 'piercing', 'Piercing INKLAB')}</div></section>
${reviewsBlock()}`;
  page({ path: '/piercing/', title: 'Piercing profesional en Madrid con titanio ASTM F136 | INKLAB', description: 'Piercing de oreja, nariz, septum, labio, lengua, ceja, ombligo, pezón y microdermal en Madrid con titanio ASTM F136 de rosca interna y seguimiento.', body, ogImage: STUDIO.piercer });
}

// ---------- EQUIPO ----------
function equipo() {
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Equipo</span></nav>
    ${kicker('Equipo INKLAB · tatuaje · piercing · micropigmentación')}
    <h1>Personas que entienden tu idea y la hacen realidad.</h1>
    <p class="lead">Artistas especializados, asesoramiento honesto y un equipo que cuida cada detalle de tu proyecto, desde la primera idea hasta el resultado final.</p>
    <ul class="hero-facts"><li><strong>25</strong> años de experiencia</li><li><strong>4</strong> profesionales</li><li><strong>360º</strong> acompañamiento</li><li><strong>Aluche</strong> Madrid</li></ul>
  </div>
</section>
<section class="section section-cream">
  <div class="wrap two-col">
    <figure class="photo tall"><img src="${img('2026-07-patri-tatuadora', 'full')}" alt="Patri, fundadora de INKLAB" loading="lazy"></figure>
    <div>${kicker('Fundadora · tatuadora residente · piercer')}<h2>Patri, el origen y la dirección de INKLAB.</h2>
      <p>Patri fundó INKLAB en 2017, después de más de dos décadas vinculada al mundo del tatuaje y del piercing. Desde entonces, ha convertido el estudio en un espacio donde conviven diferentes estilos, especialidades y formas de entender el arte sobre la piel.</p>
      <p>Su experiencia como tatuadora y su visión del sector marcan la filosofía de INKLAB: asesoramiento honesto, criterio artístico, atención al detalle y un compromiso real con cada persona que confía en el estudio.</p>
      <p>Hoy dirige el equipo, coordina los proyectos y trabaja para que cada cliente encuentre al profesional adecuado para hacer realidad su idea.</p>
      <dl class="facts"><div><dt>Filosofía</dt><dd>Seguridad, honestidad y calidad.</dd></div><div><dt>Experiencia</dt><dd>Más de 25 años en tatuaje y piercing profesional.</dd></div></dl>
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="split-head">${kicker('Profesionales de INKLAB')}<h2>Encuentra a la persona adecuada para tu proyecto.</h2><p>Conoce a nuestros artistas, descubre sus especialidades y consulta sus trabajos.</p></div>
    <nav class="chips" aria-label="Artistas">${ARTISTS.map((a) => `<a class="chip" href="#${a.id}">${esc(a.full)}</a>`).join('')}</nav>
  </div>
</section>
${ARTISTS.map((a, i) => `
<section class="section ${i % 2 ? '' : 'section-dark'} artist-profile" id="${a.id}">
  <div class="wrap">
    <div class="profile-head">
      <img src="${img(a.img)}" alt="${esc(a.full)}" loading="lazy">
      <div>${kicker(a.role)}<h2>${esc(a.full)}</h2>${a.bio.map((p) => `<p>${esc(p)}</p>`).join('')}
        <p class="tags">${a.tags.map((t) => `<span class="chip chip-sm">${esc(t)}</span>`).join('')}</p>
        <div class="actions"><a class="btn btn-gold" href="/cita/?artista=${encodeURIComponent(a.name)}">Pedir cita con ${esc(a.name)}</a>${a.ig.map((h) => `<a class="btn btn-line" href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">${ICONS.ig}@${h}</a>`).join('')}</div>
      </div>
    </div>
    <h3 class="gallery-title">Trabajos de ${esc(a.name)}</h3>
    ${gallery((PORTFOLIOS[a.id] || []).slice(0, 8), 'equipo-' + a.id, 'Trabajo de ' + a.full)}
    <p class="center"><a class="btn btn-line" href="/equipo/${a.id}/">Ver portfolio completo de ${esc(a.name)} (${(PORTFOLIOS[a.id] || []).length})</a></p>
  </div>
</section>`).join('')}
${channels('¿Lo hablamos?')}`;
  page({ path: '/equipo/', title: 'Equipo | Tatuadores y piercer en Madrid | INKLAB', description: 'Conoce al equipo de INKLAB: Patri, Ángel, Miguel Sierra y Víctor Herrero. Tatuaje, piercing, láser y micropigmentación en Aluche, Madrid.', body, ogImage: '2026-07-patri-tatuadora' });
}

// ---------- CONTACTO ----------
const field = (name, label, type = 'text', attrs = '') => `<label class="field"><span>${label}</span><input name="${name}" type="${type}" ${attrs}></label>`;
const serviceSelect = (sel = '') => `<label class="field"><span>¿Qué servicio te interesa?</span><select name="service" required>${SERVICE_OPTIONS.map((s) => `<option${s === sel ? ' selected' : ''}>${s}</option>`).join('')}</select></label>`;
const artistSelect = () => `<label class="field"><span>Artista (opcional)</span><select name="artist"><option value="">Que me recomendéis</option>${ARTISTS.map((a) => `<option>${esc(a.name)}</option>`).join('')}</select></label>`;

function contacto() {
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Contacto</span></nav>
    ${kicker('Contacto · INKLAB Madrid')}
    <h1>Hablemos de tu próxima idea.</h1>
    <p class="lead">Cuéntanos qué quieres hacer y te ayudamos a encontrar la mejor forma de llevarlo a la piel, a tu piercing o al tratamiento que tengas en mente.</p>
    <div class="actions">${btnWa()}<a class="btn btn-line" href="tel:${SITE.phone}">${ICONS.phone}Llamar al estudio</a></div>
  </div>
</section>
${channels('¿Lo hablamos?')}
<section class="section section-cream" id="formulario">
  <div class="wrap two-col">
    <div>${kicker('Cuéntanos qué tienes en mente')}<h2>Cuanto más sepamos, mejor.</h2>
      <p>No hace falta que tengas el diseño cerrado. Describe tu idea con tus palabras y nosotros te ayudamos a ordenar el siguiente paso.</p>
      <ol class="mini-steps"><li>Qué quieres hacer</li><li>Zona del cuerpo</li><li>Tamaño aproximado</li><li>Referencias o estilo</li></ol>
      <p class="note">¿Quieres adjuntar fotos de referencia y seguir el estado de tu solicitud? <a href="/entrar/?registro=1">Crea tu cuenta gratis</a>.</p>
    </div>
    <form class="form card" data-form="contact" novalidate>
      ${field('name', 'Nombre', 'text', 'required autocomplete="name"')}
      <div class="row">${field('phone', 'Teléfono', 'tel', 'autocomplete="tel"')}${field('email', 'Email', 'email', 'autocomplete="email"')}</div>
      ${serviceSelect()}
      <div class="row">${field('zone', 'Zona del cuerpo')}${field('size', 'Tamaño aproximado')}</div>
      <label class="field"><span>Cuéntanos tu idea</span><textarea name="idea" rows="5" required></textarea></label>
      <label class="hp" aria-hidden="true">No rellenar<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="check"><input type="checkbox" name="privacy" required> <span>He leído y acepto la <a href="/privacidad/" target="_blank">política de privacidad</a>.</span></label>
      <button class="btn btn-gold" type="submit">Enviar mi idea</button>
      <p class="form-msg" role="status"></p>
    </form>
  </div>
</section>
${mapBlock()}`;
  page({ path: '/contacto/', title: 'Contacto y cita | INKLAB Tattoo & Piercing Madrid', description: 'Contacta con INKLAB en el Centro Comercial Plaza Aluche (Madrid): WhatsApp 622 03 04 66, teléfono, Instagram o formulario. Pide cita online.', body });
}

// ---------- ÁREA DE CLIENTES ----------
function entrar() {
  const body = `
<section class="auth">
  <div class="wrap auth-grid">
    <div class="auth-side">
      ${kicker('Área de clientes')}<h1>Tu idea, tu cita y tus diseños en un solo sitio.</h1>
      <ul class="checks"><li>Envía tu idea con fotos de referencia.</li><li>Sigue el estado: valoración, presupuesto y cita confirmada.</li><li>Recibe la respuesta del estudio en tu cuenta.</li><li>Guarda los diseños de la galería que más te gustan.</li></ul>
      <img src="${img(STUDIO.consult)}" alt="" loading="lazy">
    </div>
    <div class="card auth-card">
      <div class="tabs" role="tablist"><button type="button" role="tab" data-tab="login" aria-selected="true">Iniciar sesión</button><button type="button" role="tab" data-tab="register" aria-selected="false">Crear cuenta</button></div>
      <form class="form" data-form="login" novalidate>
        ${field('email', 'Email', 'email', 'required autocomplete="email"')}
        ${field('password', 'Contraseña', 'password', 'required autocomplete="current-password"')}
        <button class="btn btn-gold btn-block" type="submit">Entrar</button>
        <p class="note">¿Has olvidado tu contraseña? <span class="uc-inline">🚧 Recuperación por email en construcción</span> De momento escríbenos por <a href="${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp</a> y te ayudamos.</p>
        <p class="form-msg" role="status"></p>
      </form>
      <form class="form" data-form="register" hidden novalidate>
        ${field('name', 'Nombre', 'text', 'required autocomplete="name"')}
        ${field('email', 'Email', 'email', 'required autocomplete="email"')}
        ${field('phone', 'Teléfono (opcional)', 'tel', 'autocomplete="tel"')}
        ${field('password', 'Contraseña (mín. 8 caracteres)', 'password', 'required minlength="8" autocomplete="new-password"')}
        <label class="check"><input type="checkbox" name="privacy" required> <span>He leído y acepto la <a href="/privacidad/" target="_blank">política de privacidad</a>.</span></label>
        <button class="btn btn-gold btn-block" type="submit">Crear mi cuenta</button>
        <p class="form-msg" role="status"></p>
      </form>
    </div>
  </div>
</section>`;
  page({ path: '/entrar/', title: 'Entrar · Área de clientes | INKLAB', description: 'Accede a tu área de cliente de INKLAB para pedir cita, enviar referencias y seguir tus solicitudes.', body, bodyClass: 'app-page', noindex: true });
}

function cuenta() {
  const body = `
<section class="dash" data-require="user">
  <div class="wrap">
    <div class="dash-head"><div>${kicker('Área de clientes')}<h1>Hola, <span data-user-name>…</span></h1></div><div class="actions"><a class="btn btn-line btn-sm" href="/admin/" data-admin-only hidden>Panel del estudio</a><button class="btn btn-line btn-sm" type="button" data-logout>Cerrar sesión</button></div></div>
    <nav class="tabs dash-tabs" role="tablist">
      <button type="button" role="tab" data-tab="solicitudes" aria-selected="true">Mis solicitudes</button>
      <a class="tab-link" href="/cita/">+ Pedir cita</a>
      <button type="button" role="tab" data-tab="favoritos" aria-selected="false">Mis diseños</button>
      <button type="button" role="tab" data-tab="perfil" aria-selected="false">Mi perfil</button>
    </nav>

    <div class="panel" data-panel="solicitudes"><div class="req-list" data-requests><p class="muted">Cargando…</p></div></div>

    <div class="panel" data-panel="favoritos" hidden><p class="muted">Pulsa ♥ en cualquier galería de la web para guardar diseños aquí y enseñárnoslos en tu cita.</p><div class="gallery" data-favorites></div></div>

    <div class="panel" data-panel="perfil" hidden>
      <div class="two-col">
        <form class="form card" data-form="profile" novalidate><h2>Mis datos</h2>${field('name', 'Nombre', 'text', 'required')}${field('phone', 'Teléfono', 'tel')}<label class="field"><span>Email</span><input name="email" type="email" disabled></label><button class="btn btn-gold" type="submit">Guardar</button><p class="form-msg" role="status"></p></form>
        <form class="form card" data-form="password" novalidate><h2>Cambiar contraseña</h2>${field('current', 'Contraseña actual', 'password', 'required autocomplete="current-password"')}${field('password', 'Nueva contraseña', 'password', 'required minlength="8" autocomplete="new-password"')}<button class="btn btn-gold" type="submit">Cambiar contraseña</button><p class="form-msg" role="status"></p></form>
      </div>
    </div>
  </div>
</section>`;
  page({ path: '/cuenta/', title: 'Mi cuenta | INKLAB', description: 'Área de clientes de INKLAB.', body, bodyClass: 'app-page', noindex: true });
}

function admin() {
  const body = `
<section class="dash" data-require="admin">
  <div class="wrap">
    <div class="dash-head"><div>${kicker('Panel del estudio')}<h1>Solicitudes</h1></div><div class="actions"><a class="btn btn-line btn-sm" href="/cuenta/">Mi cuenta</a><button class="btn btn-line btn-sm" type="button" data-logout>Cerrar sesión</button></div></div>
    <nav class="tabs dash-tabs" role="tablist"><button type="button" role="tab" data-tab="a-solicitudes" aria-selected="true">Solicitudes</button><button type="button" role="tab" data-tab="a-clientes" aria-selected="false">Clientes</button></nav>
    <div class="panel" data-panel="a-solicitudes">
      <div class="admin-tools"><input type="search" placeholder="Buscar por nombre, teléfono, email o idea…" data-admin-search aria-label="Buscar solicitudes"></div>
      <div class="chips status-filter" data-status-filter></div>
      <div class="req-list" data-admin-requests><p class="muted">Cargando…</p></div>
    </div>
    <div class="panel" data-panel="a-clientes" hidden><div class="table-wrap"><table class="table" data-admin-users><thead><tr><th>Nombre</th><th>Email</th><th>Teléfono</th><th>Solicitudes</th><th>Alta</th></tr></thead><tbody></tbody></table></div></div>
  </div>
</section>`;
  page({ path: '/admin/', title: 'Panel del estudio | INKLAB', description: 'Panel de administración de INKLAB.', body, bodyClass: 'app-page', noindex: true });
}

// ---------- LEGALES ----------
function legal(path, title, html) {
  page({ path, title: `${title} | INKLAB`, description: title + ' de INKLAB Tattoo & Piercing.', body: `<section class="page-hero"><div class="wrap narrow"><nav class="crumbs"><a href="/">Inicio</a> / <span>${title}</span></nav><h1>${title}</h1></div></section><section class="section"><div class="wrap narrow prose">${html}</div></section>`, noindex: true });
}
const OWNER = '<mark>[NOMBRE O RAZÓN SOCIAL DEL TITULAR]</mark>, con NIF <mark>[NIF]</mark>';

function legales() {
  legal('/privacidad/', 'Política de privacidad', `
${UC('Datos del titular pendientes', 'Falta el nombre o razón social y el NIF del estudio. El resto del texto es una base que conviene revisar.')}
<h2>Responsable</h2><p>${OWNER}, con domicilio en ${SITE.address}. Email: <a href="mailto:${SITE.email}">${SITE.email}</a>. Teléfono: ${SITE.phoneText}.</p>
<h2>Qué datos tratamos y para qué</h2><p>Los datos que nos facilitas en el formulario de contacto, al crear tu cuenta o al enviar una solicitud (nombre, email, teléfono, descripción de tu idea y fotos de referencia) se usan para responder a tu consulta, preparar presupuestos, gestionar tus citas y mantener tu área de cliente.</p>
<h2>Base legal</h2><p>Tu consentimiento al enviar el formulario o crear la cuenta, y la gestión de la relación precontractual o contractual que solicitas.</p>
<h2>Conservación</h2><p>Mientras mantengas tu cuenta o sea necesario para atender tu solicitud y cumplir obligaciones legales. Puedes pedir la baja en cualquier momento.</p>
<h2>Destinatarios</h2><p>No cedemos tus datos a terceros salvo obligación legal. La web se aloja en Cloudflare, que actúa como encargado del tratamiento.</p>
<h2>Tus derechos</h2><p>Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a <a href="mailto:${SITE.email}">${SITE.email}</a>. También puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>`);
  legal('/aviso-legal/', 'Aviso legal', `
${UC('Datos del titular pendientes', 'Falta el nombre o razón social y el NIF del estudio.')}
<p>Este sitio web es titularidad de ${OWNER}, con domicilio en ${SITE.address}. Contacto: <a href="mailto:${SITE.email}">${SITE.email}</a> · ${SITE.phoneText}.</p>
<h2>Uso del sitio</h2><p>La información de esta web es orientativa; cada servicio puede requerir valoración previa según el caso. Las fotografías muestran trabajos reales del estudio y están protegidas por derechos de autor.</p>
<h2>Propiedad intelectual</h2><p>Los contenidos, diseños, fotografías y marcas de este sitio pertenecen a INKLAB o a sus autores. No se permite su reproducción sin autorización.</p>`);
  legal('/cookies/', 'Política de cookies', `
<p>Esta web solo utiliza una cookie técnica (<code>sid</code>) para mantener tu sesión iniciada en el área de clientes. Es estrictamente necesaria para ese servicio y no se usa para analítica ni publicidad, por lo que no requiere consentimiento.</p>
<p>El mapa de Google solo se carga si pulsas «Cargar mapa»; en ese momento Google puede instalar sus propias cookies. Las fuentes tipográficas se cargan desde Google Fonts.</p>`);
}

// ---------- 404, sitemap, robots, favicon ----------
function extras() {
  page({ path: '/404.html', title: 'Página no encontrada | INKLAB', description: 'Página no encontrada', noindex: true, body: `<section class="page-hero"><div class="wrap">${kicker('Error 404')}<h1>Esta página no existe.</h1><p class="lead">Puede que el enlace haya cambiado al migrar la web.</p><div class="actions"><a class="btn btn-gold" href="/">Ir al inicio</a><a class="btn btn-line" href="/contacto/">Contacto</a></div></div></section>` });
  const urls = written.filter((p) => !['/404.html', '/entrar/', '/cuenta/', '/admin/', '/privacidad/', '/aviso-legal/', '/cookies/'].includes(p));
  writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE.url}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(ROOT, 'robots.txt'), SITE.demo ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nDisallow: /api/\nDisallow: /cuenta/\nDisallow: /admin/\nSitemap: ${SITE.url}/sitemap.xml\n`);
  writeFileSync(join(ROOT, 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#050505"/><path d="M32 9 58 55H6Z" fill="none" stroke="#B89B5E" stroke-width="4"/></svg>`);
}


// ---------- GALERÍA FILTRABLE ----------
const EXCLUDE = /cartel-rosca|ver-fotos|rosca-premium|chatgpt-image|f29224a3|patri-tatuadora|angel-piercer|foto-angel|asesoria|kak01896|2ba60069|photo-2026-08-10/;
function galleryData() {
  const map = new Map();
  const add = (key, { artist, tags = [] }) => {
    if (!key.startsWith('drive:') && EXCLUDE.test(key)) return;
    const it = map.get(key) || { key, artist: '', tags: new Set() };
    if (artist) it.artist = artist;
    tags.forEach((t) => it.tags.add(t));
    map.set(key, it);
  };
  const fromPage = (slug) => [...PAGES[slug].imgs, ...PAGES[slug].drive.map((d) => 'drive:' + d)];
  const sources = [];
  for (const a of ARTISTS) sources.push((PORTFOLIOS[a.id] || []).map((k) => [k, { artist: a.id, tags: [a.id === 'angel' ? 'piercing' : 'tatuaje'] }]));
  for (const st of TATTOO_STYLES) sources.push(fromPage(st.slug).map((k) => [k, { tags: ['tatuaje', st.slug] }]));
  for (const z of PIERCING_ZONES.filter((z) => z.slug !== 'joyeria')) sources.push(fromPage(z.slug).map((k) => [k, { tags: ['piercing'] }]));
  sources.push([...STUDIO.jewelry, ...fromPage('joyeria')].map((k) => [k, { tags: ['joyeria'] }]));
  sources.push([...new Set(['2026-09-img-5051', '2026-09-photo-2025-11-12-19-42-27', '2026-09-photo-2025-11-12-19-46-19', ...fromPage('gemas'), ...fromPage('gemas-dentales')])].map((k) => [k, { tags: ['gemas'] }]));
  sources.push(fromPage('micropigmentacion').map((k) => [k, { tags: ['micro'] }]));
  sources.push(fromPage('tatuajes').map((k) => [k, { tags: ['tatuaje'] }]));
  sources.push(fromPage('piercing').map((k) => [k, { tags: ['piercing'] }]));
  // Intercala las fuentes para que la galería salga variada
  const max = Math.max(...sources.map((x) => x.length));
  for (let i = 0; i < max; i++) for (const src of sources) if (src[i]) add(...src[i]);
  return [...map.values()];
}
const GALLERY_FILTERS = [
  ['tatuaje', 'Tatuajes'], ...TATTOO_STYLES.map((s) => [s.slug, s.name]), ['piercing', 'Piercing'], ['joyeria', 'Joyería'], ['gemas', 'Gemas dentales'], ['micro', 'Micropigmentación'],
];

function galeria() {
  const items = galleryData();
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Galería</span></nav>
    ${kicker(`Galería · ${items.length} trabajos reales`)}
    <h1>Encuentra tu estilo. Encuentra tu artista.</h1>
    <p class="lead">Filtra por artista o por estilo. Pulsa ♥ para guardar lo que te inspire y enséñanoslo cuando pidas tu cita.</p>
  </div>
</section>
<section class="section section-dark gallery-page">
  <div class="wrap">
    <div class="filters" data-gallery-filters>
      <div class="filter-row"><span class="filter-label">Artista</span><div class="chips"><button class="chip on" type="button" data-f-artist="">Todos</button>${ARTISTS.map((a) => `<button class="chip" type="button" data-f-artist="${a.id}">${esc(a.name)}</button>`).join('')}</div></div>
      <div class="filter-row"><span class="filter-label">Estilo</span><div class="chips"><button class="chip on" type="button" data-f-tag="">Todo</button>${GALLERY_FILTERS.map(([k, n]) => `<button class="chip" type="button" data-f-tag="${k}">${esc(n)}</button>`).join('')}</div></div>
    </div>
    <p class="filter-count" data-gallery-count></p>
    <div class="gallery" data-gallery>${items.map((it) => galleryItem(it.key, 'galeria', 'Trabajo de INKLAB').replace('<figure class="g-item">', `<figure class="g-item" data-artist="${it.artist}" data-tags="${[...it.tags].join(' ')}">`)).join('')}</div>
    <p class="center"><button class="btn btn-line" type="button" data-gallery-more>Ver más trabajos</button></p>
    <div class="empty dark" data-gallery-empty hidden><p>No hay trabajos con esa combinación. Prueba con otro filtro.</p></div>
  </div>
</section>`;
  page({ path: '/galeria/', title: 'Galería de tatuajes y piercings | INKLAB Madrid', description: `Más de ${items.length} trabajos reales de INKLAB: tatuajes fine line, blackwork, old school, anime, realismo, cover up, piercings, gemas y micropigmentación. Filtra por artista y estilo.`, body, ogImage: '2026-10-20-koi-tatuaje' });
}

// ---------- PÁGINA DE CADA ARTISTA ----------
function artistPage(a) {
  const reviews = REVIEWS.filter((r) => r.text.includes(a.name));
  const port = PORTFOLIOS[a.id] || [];
  const others = ARTISTS.filter((x) => x.id !== a.id);
  const body = `
<section class="page-hero artist-hero">
  <div class="wrap profile-head">
    <img src="${img(a.img, 'full')}" alt="${esc(a.full)}" fetchpriority="high">
    <div>
      <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <a href="/equipo/">Equipo</a> / <span>${esc(a.full)}</span></nav>
      ${kicker(a.role)}<h1>${esc(a.full)}</h1>
      ${a.bio.map((p) => `<p class="lead">${esc(p)}</p>`).join('')}
      <p class="tags">${a.tags.map((t) => `<span class="chip chip-sm">${esc(t)}</span>`).join('')}</p>
      <div class="actions"><a class="btn btn-gold" href="/cita/?artista=${encodeURIComponent(a.name)}">Pedir cita con ${esc(a.name)}</a>${a.ig.map((h) => `<a class="btn btn-line" href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">${ICONS.ig}@${h}</a>`).join('')}</div>
    </div>
  </div>
</section>
<section class="section section-dark">
  <div class="wrap">
    <div class="split-head">${kicker('Portfolio')}<h2>Trabajos de ${esc(a.name)}.</h2><p>${port.length} trabajos reales. Pulsa ♥ para guardar los que te inspiren y enséñaselos en tu cita.</p></div>
    ${gallery(port, 'artista-' + a.id, 'Trabajo de ' + a.full)}
  </div>
</section>
${reviews.length ? `<section class="section"><div class="wrap">${kicker('Opiniones en Google')}<h2>Lo que dicen de ${esc(a.name)}.</h2><div class="cards cards-${Math.min(reviews.length, 3)}">${reviews.map((r) => `<blockquote class="card review-light"><span class="stars">${ICONS.star.repeat(5)}</span><p>${esc(r.text)}</p><cite>${esc(r.name)}</cite></blockquote>`).join('')}</div></div></section>` : ''}
<section class="section section-cream">
  <div class="wrap">${kicker('Resto del equipo')}<h2>Conoce también a…</h2>
    <div class="artists artists-3">${others.map((o) => `<a class="artist" href="/equipo/${o.id}/"><img src="${img(o.img)}" alt="${esc(o.full)}" loading="lazy"><div><h3>${esc(o.name)}</h3><p>${esc(o.role)}</p><p class="tags">${o.tags.map(esc).join(' · ')}</p></div></a>`).join('')}</div>
  </div>
</section>`;
  page({ path: `/equipo/${a.id}/`, title: `${a.full} · ${a.role} en Madrid | INKLAB`, description: `${a.full}, ${a.role.toLowerCase()} en INKLAB (Aluche, Madrid). Especialidades: ${a.tags.join(', ')}. Mira su portfolio y pide cita.`, body, ogImage: a.img });
}

// ---------- ASISTENTE DE CITA ----------
const WIZ_SERVICES = [
  ['Tatuaje', 'Diseño nuevo, pequeño o de gran formato', '2026-10-20-koi-tatuaje'],
  ['Cover up', 'Cubrir o transformar un tatuaje antiguo', '2026-10-tatuaje-blackwoirk-aluche-madrid-16'],
  ['Piercing', 'Oreja, nariz, labio, ombligo, microdermal…', '2026-09-piercing-madrid-inklab-titanio-5'],
  ['Joyería', 'Cambio de joya o pieza de titanio', '2026-09-img-4385-heic-scaled'],
  ['Gemas dentales', 'Un punto de brillo en tu sonrisa', '2026-09-photo-2025-11-12-19-46-19'],
  ['Láser', 'Eliminar o aclarar un tatuaje', '2026-09-angel-piercer-y-laser'],
  ['Micropigmentación', 'Cejas, labios, eyeliner o capilar', 'drive-1wv7A1EP_SFTeBaT_mIjcPUL5kHVGu296'],
  ['Otro', 'Cuéntanos qué necesitas', '2026-08-captura-2026-03-04-a-las-18-09-14'],
];
function cita() {
  const body = `
<section class="wizard-wrap">
  <div class="wrap narrow">
    ${kicker('Pide tu cita · sin compromiso')}
    <h1>Cuéntanos tu idea.</h1>
    <p class="lead-dark">En 4 pasos. Revisamos tu idea, te asignamos al especialista adecuado y te respondemos con propuesta y presupuesto antes de reservar.</p>
    <ol class="wiz-steps" data-wiz-steps><li class="on">Servicio</li><li>Artista</li><li>Tu idea</li><li>Tus datos</li></ol>
    <form class="wizard" data-wizard novalidate>
      <fieldset class="wiz-panel" data-step="1">
        <legend>¿Qué te quieres hacer?</legend>
        <div class="pick-grid">${WIZ_SERVICES.map(([n, d, im]) => `<label class="pick"><input type="radio" name="service" value="${n}" required><span class="pick-img">${im ? `<img src="${img(im)}" alt="" loading="lazy">` : `<img src="${img(PAGES.micropigmentacion.imgs[0])}" alt="" loading="lazy">`}</span><span class="pick-body"><strong>${n}</strong><small>${d}</small></span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="wiz-panel" data-step="2" hidden>
        <legend>¿Con quién?</legend>
        <p class="muted" data-artist-hint>Si no lo tienes claro, elige «Que me recomendéis» y asignamos tu idea al artista que mejor encaje.</p>
        <div class="pick-grid pick-artists"><label class="pick"><input type="radio" name="artist" value="" checked><span class="pick-img pick-any">?</span><span class="pick-body"><strong>Que me recomendéis</strong><small>Lo valoramos por estilo y tamaño</small></span></label>${ARTISTS.map((a) => `<label class="pick" data-artist-id="${a.id}"><input type="radio" name="artist" value="${esc(a.name)}"><span class="pick-img"><img src="${img(a.img)}" alt="" loading="lazy"></span><span class="pick-body"><strong>${esc(a.full)}</strong><small>${a.tags.map(esc).join(' · ')}</small></span></label>`).join('')}</div>
      </fieldset>
      <fieldset class="wiz-panel" data-step="3" hidden>
        <legend>Tu idea</legend>
        <div class="row">${field('zone', 'Zona del cuerpo', 'text', 'placeholder="Antebrazo, helix, espalda…"')}${field('size', 'Tamaño aproximado', 'text', 'placeholder="Ej.: 10 cm, palma de la mano…"')}</div>
        <label class="field"><span>Describe tu idea</span><textarea name="idea" rows="5" required placeholder="Qué quieres hacer, estilo, significado, si es tu primer tatuaje, si quieres cubrir uno antiguo…"></textarea></label>
        ${field('availability', 'Disponibilidad (opcional)', 'text', 'placeholder="Ej.: tardes entre semana, sábados por la mañana"')}
        <div class="field"><span>Fotos de referencia (opcional, hasta 5)</span>
          <label class="drop"><input type="file" accept="image/*" multiple data-wiz-files><span>Pulsa para añadir fotos: referencias, la zona del cuerpo o el tatuaje que quieres cubrir</span></label>
          <div class="thumbs" data-wiz-thumbs></div></div>
      </fieldset>
      <fieldset class="wiz-panel" data-step="4" hidden>
        <legend>¿Cómo te contactamos?</legend>
        <div data-guest>
          ${field('name', 'Nombre', 'text', 'required autocomplete="name"')}
          <div class="row">${field('phone', 'Teléfono / WhatsApp', 'tel', 'autocomplete="tel"')}${field('email', 'Email', 'email', 'autocomplete="email"')}</div>
          <label class="check check-box"><input type="checkbox" name="create_account" data-create-account> <span><strong>Crear mi cuenta</strong> para seguir el estado de la solicitud, recibir la respuesta del estudio y adjuntar las fotos. <em data-photos-note hidden>(Necesario para enviar las fotos.)</em></span></label>
          <div data-password hidden>${field('password', 'Elige una contraseña (mín. 8 caracteres)', 'password', 'minlength="8" autocomplete="new-password"')}<p class="note">¿Ya tienes cuenta? <a href="/entrar/?next=/cita/">Inicia sesión</a>.</p></div>
          <label class="check"><input type="checkbox" name="privacy" required> <span>He leído y acepto la <a href="/privacidad/" target="_blank">política de privacidad</a>.</span></label>
        </div>
        <div data-member hidden><p class="card">Enviarás la solicitud como <strong data-member-name></strong>. La verás en <a href="/cuenta/">tu cuenta</a> junto con la respuesta del estudio.</p>${field('phone_member', 'Teléfono de contacto', 'tel', 'autocomplete="tel"')}</div>
        <label class="hp" aria-hidden="true">No rellenar<input name="website" tabindex="-1" autocomplete="off"></label>
        <div class="summary" data-summary></div>
      </fieldset>
      <p class="form-msg" role="status"></p>
      <div class="wiz-nav"><button class="btn btn-line" type="button" data-wiz-back hidden>Atrás</button><button class="btn btn-gold" type="button" data-wiz-next>Continuar</button><button class="btn btn-gold" type="submit" data-wiz-submit hidden>Enviar solicitud</button></div>
    </form>
    <div class="wiz-done card" data-wiz-done hidden>
      <span class="done-mark">✓</span>
      <h2>¡Recibido!</h2>
      <p>Revisamos tu idea y te respondemos lo antes posible con propuesta, artista y presupuesto. Normalmente por WhatsApp o en tu cuenta.</p>
      <div class="actions"><a class="btn btn-gold" href="/cuenta/" data-done-account hidden>Ver mi solicitud</a><a class="btn btn-line" href="/cuidados/">Cómo prepararte</a><a class="btn btn-line" href="/galeria/">Ver la galería</a></div>
    </div>
    <p class="note center">¿Prefieres hablar? <a href="${SITE.whatsapp}" target="_blank" rel="noopener">WhatsApp</a> · <a href="tel:${SITE.phone}">${SITE.phoneText}</a></p>
  </div>
</section>`;
  page({ path: '/cita/', title: 'Pide tu cita | INKLAB Tattoo & Piercing Madrid', description: 'Pide cita en INKLAB en 4 pasos: elige servicio y artista, cuéntanos tu idea con fotos de referencia y te respondemos con presupuesto.', body, bodyClass: 'app-page' });
}


// ---------- PREPARACIÓN Y CUIDADOS ----------
const CARE = {
  antes: [
    ['Descansa y come antes', 'Ven habiendo dormido bien y con algo en el estómago. Una sesión con el estómago vacío se hace mucho más larga.'],
    ['Nada de alcohol', 'Evita el alcohol las 24 horas anteriores: aumenta el sangrado y empeora la sesión.'],
    ['Piel cuidada, sin quemaduras', 'Hidrata la zona los días previos y no tomes el sol ni rayos UVA sobre ella. Si hay heridas o irritación, avísanos antes.'],
    ['Ropa cómoda', 'Elige ropa que deje la zona accesible y que no te importe manchar.'],
    ['Cuéntanos tu salud', 'Si tomas medicación, tienes alergias, diabetes, problemas de coagulación o estás embarazada, coméntalo al reservar para valorarlo contigo.'],
    ['Menores de edad', 'Para tatuar o perforar a menores es necesaria la autorización y presencia de madre, padre o tutor legal, según la normativa.'],
  ],
  tattoo: [
    ['Primeras horas', 'Respeta el tiempo que te indique tu artista para retirar el film o apósito. Después, lávate bien las manos y limpia el tatuaje con agua tibia y jabón neutro, sin frotar.'],
    ['Secar e hidratar', 'Seca con papel desechable a toquecitos y aplica una capa muy fina de la crema recomendada, 2 o 3 veces al día. Mejor poca que mucha.'],
    ['No rascar ni arrancar', 'Es normal que pique y se pele. No rasques ni quites las costras: se puede llevar tinta.'],
    ['Sin baños ni sol', 'Evita piscina, mar, bañera, sauna y sol directo hasta que esté curado (unas 2–4 semanas). Después, protector solar alto siempre.'],
    ['Ropa y deporte', 'Usa ropa holgada que no roce y modera el deporte intenso los primeros días si afecta a la zona.'],
  ],
  piercing: [
    ['Limpieza', 'Limpia con suero fisiológico estéril 1 o 2 veces al día y seca con gasa o papel desechable. Sin alcohol, agua oxigenada ni pomadas salvo indicación.'],
    ['No tocar ni girar', 'No gires ni muevas la joya. Tócala solo con las manos limpias y lo justo para limpiar.'],
    ['Cuidado con la presión', 'No duermas sobre la perforación (en oreja, un cojín de viaje ayuda) y evita gorros, auriculares o ropa que roce.'],
    ['Paciencia con la joya', 'No cambies la joya inicial antes de tiempo. En muchas zonas hay que hacer downsize cuando baja la inflamación: te avisamos cuándo.'],
    ['Boca: labio y lengua', 'Enjuagues sin alcohol tras comer, comida blanda y fría los primeros días, y evita tabaco y alcohol todo lo posible.'],
  ],
  alarma: ['Enrojecimiento o calor que aumentan después del tercer día', 'Pus amarillo o verde, mal olor', 'Fiebre o malestar general', 'Dolor que va a más en lugar de a menos', 'La joya se hunde, migra o la piel la rechaza'],
};
function cuidados() {
  const list = (items) => `<div class="cards cards-3">${items.map(([t, p], i) => `<div class="card"><span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`).join('')}</div>`;
  const faq = [
    { q: '¿Cuánto tarda en curar un tatuaje?', a: 'La capa superficial suele curar en 2–4 semanas, aunque la piel termina de asentarse en uno o dos meses. Si al curar ves zonas que necesitan repaso, consúltanos.' },
    { q: '¿Cuánto tarda en curar un piercing?', a: 'Depende de la zona: lóbulo 2–3 meses aprox.; cartílago 8–12 meses; septum 3–4 meses; ombligo 6–12 meses; lengua 2–3 meses. Puedes ver cada zona en la sección de piercing.' },
    { q: '¿Puedo ir a la playa o a la piscina después de tatuarme?', a: 'Mejor no hasta que el tatuaje esté curado. El agua con cloro o salada y el sol pueden irritar la piel y afectar al color.' },
    { q: '¿Qué hago si tengo una duda durante la curación?', a: 'Escríbenos por WhatsApp con una foto. El seguimiento forma parte del servicio.' },
  ];
  const body = `
<section class="page-hero has-img">
  <img class="hero-media" src="${img('2026-08-asesoria-clientes-vertical-03', 'full')}" alt="" fetchpriority="high">
  <div class="hero-shade"></div>
  <div class="wrap">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a> / <span>Preparación y cuidados</span></nav>
    ${kicker('Antes · durante · después')}
    <h1>Preparación y cuidados.</h1>
    <p class="lead">Todo lo que necesitas saber antes de tu cita y cómo cuidar tu tatuaje o tu piercing para que cure bien. Sigue siempre las indicaciones concretas que te dé tu artista.</p>
    <nav class="chips" aria-label="Secciones"><a class="chip" href="#antes">Antes de tu cita</a><a class="chip" href="#tatuaje">Cuidados del tatuaje</a><a class="chip" href="#piercing">Cuidados del piercing</a><a class="chip" href="#alarma">Cuándo consultarnos</a></nav>
  </div>
</section>
<section class="section section-cream" id="antes"><div class="wrap">${kicker('Antes de tu cita')}<h2>Llega preparado.</h2>${list(CARE.antes)}${UC('Señal y cancelaciones', 'Aquí irán las condiciones de reserva: importe de la señal, cambios de fecha y cancelaciones.')}</div></section>
<section class="section" id="tatuaje"><div class="wrap">${kicker('Cuidados del tatuaje')}<h2>Las primeras semanas mandan.</h2>${list(CARE.tattoo)}</div></section>
<section class="section section-dark" id="piercing"><div class="wrap">${kicker('Cuidados del piercing')}<h2>Menos tocar. Más paciencia.</h2>${list(CARE.piercing)}<p class="center"><a class="btn btn-line" href="/piercing/">Tiempos de curación por zona</a></p></div></section>
<section class="section section-cream" id="alarma"><div class="wrap two-col"><div>${kicker('Señales de alarma')}<h2>Cuándo consultarnos.</h2><p>Un poco de enrojecimiento, inflamación o líquido transparente los primeros días es normal. Escríbenos con una foto si notas cualquiera de estas señales; si hay fiebre o empeora rápido, acude también a tu médico.</p><div class="actions"><a class="btn btn-dark" href="${SITE.whatsapp}" target="_blank" rel="noopener">${ICONS.wa}Enviar foto por WhatsApp</a></div></div><ul class="checks alert">${CARE.alarma.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div></section>
${faqBlock(faq, 'Dudas habituales.')}`;
  page({ path: '/cuidados/', title: 'Cuidados del tatuaje y del piercing | INKLAB Madrid', description: 'Cómo prepararte para tu cita y cómo cuidar tu tatuaje o piercing: limpieza, cremas, tiempos de curación y señales de alarma.', body, ogImage: '2026-08-asesoria-clientes-vertical-03', faq });
}

// ---------- construir ----------
home();
tatuajes();
piercing();
const tattooHeroes = Object.fromEntries(TATTOO_STYLES.map((s) => [s.slug, s.img]));
for (const s of TATTOO_STYLES) servicePage(s.slug, { parent: 'tatuajes', name: s.name, hero: tattooHeroes[s.slug], service: s.slug === 'cover-up' ? 'Cover up' : 'Tatuaje' });
for (const s of PIERCING_ZONES.filter((z) => z.slug !== 'joyeria')) servicePage(s.slug, { parent: 'piercing', name: s.name, hero: s.img, service: 'Piercing' });
servicePage('joyeria', { parent: 'piercing', name: 'Joyería', hero: '2026-10-img-4383-heic-scaled', service: 'Joyería', extraImgs: STUDIO.jewelry, galleryTitle: 'Piezas reales. Criterio real.' });
servicePage('gemas', { name: 'Gemas dentales', hero: '2026-09-photo-2025-11-12-19-46-19', service: 'Gemas dentales', extraImgs: ['2026-09-img-5051', '2026-09-photo-2025-11-12-19-42-27', '2026-09-photo-2025-11-12-19-46-19', ...PAGES['gemas-dentales'].imgs], galleryTitle: 'Brillo sobre sonrisas reales.' });
servicePage('laser', {
  name: 'Eliminación láser', h1: 'Eliminación láser de tatuajes en Madrid.', hero: '2026-09-angel-piercer-y-laser', service: 'Láser',
  after: `<section class="section section-cream"><div class="wrap two-col"><figure class="photo"><img src="${img('2026-09-angel-piercer-y-laser', 'full')}" alt="Ángel, especialista en láser de INKLAB" loading="lazy"></figure><div>${kicker('Tratamientos reales')}<h2>Sigue la evolución de cada caso.</h2><p>Ángel publica casos reales de eliminación y aclarado, con la evolución sesión a sesión, en su cuenta de láser.</p><div class="actions"><a class="btn btn-dark" href="https://www.instagram.com/don_angelillo_laser/" target="_blank" rel="noopener">${ICONS.ig}@don_angelillo_laser</a></div></div></div></section>`,
});
servicePage('micropigmentacion', {
  name: 'Micropigmentación', hero: PAGES.micropigmentacion.imgs[0], service: 'Micropigmentación',
  factors: [
    { t: 'Cejas', p: 'Definición, estructura y corrección de asimetrías sin perder naturalidad.' },
    { t: 'Labios', p: 'Color y contorno suave para reforzar presencia y armonía.' },
    { t: 'Eyeliner', p: 'Una línea adaptada a la forma del ojo para definir la mirada.' },
    { t: 'Capilar', p: 'Efecto visual de densidad y reconstrucción óptica según el caso.' },
  ],
  galleryTitle: 'Resultados sobre piel real.',
});
equipo();
ARTISTS.forEach(artistPage);
galeria();
cita();
cuidados();
contacto();
entrar();
cuenta();
admin();
legales();
extras();

console.log(`Páginas generadas: ${written.length}`);
if (missing.size) { console.error('FALTAN IMÁGENES:', [...missing]); process.exit(1); }
