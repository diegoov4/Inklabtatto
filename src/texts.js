// Editor de textos para el administrador.
// Los cambios se guardan en D1 (tabla text_edits) y se aplican al vuelo con HTMLRewriter,
// sin tocar los archivos del calco en R2. Cada cambio guarda el texto original para poder deshacerlo.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', laquo: '«', raquo: '»', iexcl: '¡', iquest: '¿', copy: '©', reg: '®', middot: '·', euro: '€' };
export const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
  return NAMED[e.toLowerCase()] ?? m;
});
export const norm = (s) => s.replace(/[\s ]+/g, ' ').trim();
const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Ruta normalizada de una página: "/", "/piercing/", "/contactanos/"
export function pageKey(path) {
  let p = path.replace(/index\.html$/, '').replace(/\.html$/, '/');
  if (!p.endsWith('/')) p += '/';
  return p;
}

// Caché corta por instancia para no consultar D1 en cada visita
let cache = { at: 0, rows: null };
export async function loadEdits(db, fresh = false) {
  if (!fresh && cache.rows && Date.now() - cache.at < 20000) return cache.rows;
  const [t, i] = await Promise.all([
    db.prepare('SELECT page, original, text FROM text_edits').all(),
    db.prepare('SELECT page, original, url, css FROM image_edits').all(),
  ]);
  cache = { at: Date.now(), rows: { texts: t.results, images: i.results } };
  return cache.rows;
}
export const clearEditsCache = () => { cache = { at: 0, rows: null }; };

// Aplica los cambios de texto a una respuesta HTML e inyecta el editor si es administrador
// Ruta de una imagen para identificarla: sin dominio, sin "?..." y sin el sufijo de tamaño de WordPress (-300x200, -scaled)
export function imageKey(src, base = '/') {
  let p = String(src || '').trim().split(/\s+/)[0];
  if (!p || p.startsWith('data:')) return '';
  try { p = new URL(p, 'https://x.invalid' + base).pathname; } catch { return ''; }
  try { p = decodeURIComponent(p); } catch {}
  return p.replace(/-\d+x\d+(?=\.[a-z0-9]+$)/i, '').replace(/-scaled(?=\.[a-z0-9]+$)/i, '');
}

export function rewriteHtml(response, { edits, page, path = '/', admin }) {
  const map = new Map();
  for (const e of edits.texts) if (e.page === '*') map.set(norm(e.original), e.text);
  for (const e of edits.texts) if (e.page === page) map.set(norm(e.original), e.text);
  const imgs = new Map();
  const bgs = new Map(); // selector (#id) -> valor de background-image
  for (const e of [...edits.images.filter((x) => x.page === '*'), ...edits.images.filter((x) => x.page === page)]) {
    if (e.original.startsWith('bg:')) { if (/^#[A-Za-z][\w-]*$/.test(e.original.slice(3)) && e.css) bgs.set(e.original.slice(3), e.css); }
    else imgs.set(e.original, e.url);
  }
  let skip = 0;
  let buf = '';
  const rw = new HTMLRewriter()
    .on('script, style, noscript, textarea, title', {
      element(el) { skip++; el.onEndTag(() => { skip--; }); },
    })
    .onDocument({
      text(chunk) {
        if (skip > 0 || !map.size) return;
        buf += chunk.text;
        if (!chunk.lastInTextNode) { chunk.remove(); return; }
        const raw = buf; buf = '';
        const key = norm(decode(raw));
        const rep = key && map.get(key);
        if (rep !== undefined && rep !== null) {
          const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
          chunk.replace(lead + escapeHtml(rep) + trail, { html: true });
        } else {
          chunk.replace(raw, { html: true });
        }
      },
    });
  // Ajustes de estilo propios (p. ej. el filtro oscuro de la cabecera de Piercing) y fondos cambiados
  rw.on('head', {
    element(el) {
      let html = '<link rel="stylesheet" href="/assets/overrides.css?v=1">';
      if (bgs.size) html += `<style id="ie-bg">${[...bgs].map(([sel, css]) => `${sel}{background-image:${css} !important}`).join('')}</style>`;
      el.append(html, { html: true });
    },
  });
  if (imgs.size) {
    rw.on('video source, video[src]', {
      element(el) {
        const key = imageKey(el.getAttribute('src'), path);
        const url = key && imgs.get(key);
        if (url) { el.setAttribute('src', url); el.setAttribute('data-ie-original', key); }
      },
    });
    rw.on('img', {
      element(el) {
        const key = imageKey(el.getAttribute('src'), path);
        const url = key && imgs.get(key);
        if (!url) return;
        el.setAttribute('src', url);
        el.removeAttribute('srcset');
        el.removeAttribute('sizes');
        el.setAttribute('data-ie-original', key);
      },
    });
  }
  if (admin) {
    rw.on('body', {
      element(el) { el.append('<script src="/assets/editor.js?v=6" defer></script>', { html: true }); },
    });
  }
  return rw.transform(response);
}

// Pantalla de acceso, muy sencilla
export const LOGIN_PAGE = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Acceso administrador · INKLAB</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#050505;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111;padding:16px}
form{background:#fff;width:100%;max-width:360px;padding:28px;border-radius:8px;display:grid;gap:14px}h1{margin:0 0 4px;font-size:1.3rem}p{margin:0;color:#666;font-size:.9rem}
label{display:grid;gap:4px;font-size:.85rem;font-weight:600}input{padding:12px;border:1px solid #ccc;border-radius:6px;font:inherit}input:focus{outline:2px solid #b89b5e;border-color:#b89b5e}
button{padding:13px;border:0;border-radius:6px;background:#b89b5e;color:#000;font-weight:700;font-size:1rem;cursor:pointer}button:disabled{opacity:.6}.err{color:#b3261e;min-height:1.2em}</style></head>
<body><form id="f"><h1>Acceso administrador</h1><p>Acceso privado para editar la web.</p>
<label>Email<input name="email" type="email" required autocomplete="username"></label>
<label>Contraseña<input name="password" type="password" required autocomplete="current-password"></label>
<button>Entrar</button><p class="err" id="e"></p></form>
<script>
fetch('/api/auth/me').then(r=>r.json()).then(d=>{if(d.user&&d.user.role==='admin')location.replace('/')});
document.getElementById('f').addEventListener('submit',async ev=>{ev.preventDefault();const f=ev.target,b=f.querySelector('button'),e=document.getElementById('e');b.disabled=true;e.textContent='';
try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:f.email.value,password:f.password.value})});const d=await r.json();
if(!r.ok)throw new Error(d.error||'No se ha podido entrar');const me=await (await fetch('/api/auth/me')).json();
if(!me.user||me.user.role!=='admin'){await fetch('/api/auth/logout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});throw new Error('Esta cuenta no es de administrador');}
location.replace('/');}catch(x){e.textContent=x.message;b.disabled=false}});
</script></body></html>`;
