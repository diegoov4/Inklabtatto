// INKLAB · Cloudflare Worker
// Sirve la web estática (carpeta public/) y la API de usuarios, solicitudes y panel de administración.
import { makeDB } from './db.js';
import { LOGIN_PAGE, rewriteHtml, loadEdits, clearEditsCache, pageKey, norm, imageKey } from './texts.js';
export { Store } from './db.js';

const SESSION_DAYS = 14;
const PBKDF2_ITERATIONS = 100000;

const REDIRECTS = {
  // Enlace roto del menú de la web original ("Todos los tatuajes")
  '/todos-los-tatuajes-v2': '/tatuajes/',
  '/todos-los-tatuajes-v2/': '/tatuajes/',
};

export default {
  async fetch(request, rawEnv) {
    // Base de datos: D1 (oficial). El Durable Object solo se conserva para la migración de datos antiguos.
    const env = { ...rawEnv, DB: rawEnv.D1 || makeDB(rawEnv) };
    const url = new URL(request.url);
    if (REDIRECTS[url.pathname]) return Response.redirect(new URL(REDIRECTS[url.pathname], url).toString(), 301);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await api(request, env, url);
      } catch (err) {
        if (err instanceof HttpError) return json({ error: err.message }, err.status);
        console.error(err);
        return json({ error: 'Error interno. Inténtalo de nuevo.' }, 500);
      }
    }
    // Acceso del administrador para editar textos
    if (url.pathname === '/editar' || url.pathname === '/editar/') {
      return new Response(LOGIN_PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    // Recursos de las reseñas (Trustindex) que en WordPress pasaban por el propio dominio
    const ti = url.searchParams.get('trustindex-asset');
    if (ti && /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(ti)) return Response.redirect('https://' + ti, 302);
    // Formulario de contacto de Divi: hace POST a la propia página
    if (request.method === 'POST' && !url.pathname.startsWith('/api/')) return diviContact(request, env, url);
    if (rawEnv.ASSETS) return rawEnv.ASSETS.fetch(request);
    return serveSite(request, rawEnv, url);
  },
};

// ---------- Web estática servida desde R2 (bucket inklab-site) ----------

const LONG_CACHE = /\.(webp|jpe?g|png|svg|mp4|woff2?)$/;

async function serveSite(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Método no permitido', { status: 405 });
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return new Response('Petición no válida', { status: 400 }); }
  if (path.includes('..')) return new Response('Petición no válida', { status: 400 });
  // Script del editor (solo lo carga la dueña) y fotos subidas desde el editor
  const OWN_ASSETS = { '/assets/editor.js': 'text/javascript; charset=utf-8', '/assets/overrides.css': 'text/css; charset=utf-8' };
  if (OWN_ASSETS[path] && env.SITE) {
    const o = await env.SITE.get(path.slice(1));
    if (o) return new Response(o.body, { headers: { 'content-type': OWN_ASSETS[path], 'cache-control': 'public, max-age=300' } });
  }
  if (path.startsWith('/media/') && /^\/media\/[\w.-]+$/.test(path)) {
    const ranged = request.headers.has('range');
    const o = await env.UPLOADS.get(path.slice(1), ranged ? { range: request.headers } : {});
    if (!o) return new Response('No encontrado', { status: 404 });
    const h = new Headers(); o.writeHttpMetadata(h); h.set('cache-control', 'public, max-age=31536000, immutable'); h.set('x-content-type-options', 'nosniff'); h.set('accept-ranges', 'bytes');
    if (ranged && o.range) {
      const { offset = 0, length = o.size - offset } = o.range;
      h.set('content-range', `bytes ${offset}-${offset + length - 1}/${o.size}`); h.set('content-length', String(length));
      return new Response(o.body, { status: 206, headers: h });
    }
    return new Response(o.body, { headers: h });
  }
  // La web es el calco exacto de inklabmadrid.com
  const buckets = [env.CALCO].filter(Boolean);
  const find = async (key) => { for (const b of buckets) if (await b.head(key)) return { b, key }; return null; };

  if (path === '/robots.txt' && env.DEMO === '1') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });

  // URLs sin barra final: /piercing -> /piercing/ (igual que WordPress)
  if (!path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) {
    if (await find(path.slice(1) + '/index.html') || await find(path.slice(1) + '.html')) return Response.redirect(new URL(path + '/' + url.search, url).toString(), 301);
  }
  let key = path.slice(1);
  if (key === '' || key.endsWith('/')) key += 'index.html';
  let hit = await find(key);
  if (!hit && key.endsWith('/index.html')) hit = await find(key.slice(0, -'/index.html'.length) + '.html');

  const opts = {};
  if (request.headers.has('range')) opts.range = request.headers;
  else if (hit && !hit.key.endsWith('.html')) opts.onlyIf = request.headers; // el HTML puede llevar textos editados
  let obj = hit ? await hit.b.get(hit.key, opts) : null;
  let status = 200;
  if (!obj) {
    status = 404;
    for (const b of buckets) { obj = await b.get('404.html'); if (obj) { key = '404.html'; break; } }
    if (!obj) return new Response('No encontrado', { status: 404 });
  } else key = hit.key;
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('x-content-type-options', 'nosniff');
  const isHtml = key.endsWith('.html');
  if (status === 404) headers.set('cache-control', 'no-store');
  else if (LONG_CACHE.test(key) || /\?ver=/.test(key)) headers.set('cache-control', 'public, max-age=2592000');
  else if (url.searchParams.has('v')) headers.set('cache-control', 'public, max-age=31536000, immutable');
  else headers.set('cache-control', 'public, max-age=300');
  if (isHtml) {
    headers.delete('etag');
    if (status === 200) headers.set('cache-control', 'no-cache');
    headers.set('content-type', 'text/html; charset=utf-8');
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
    if (env.DEMO === '1') headers.set('x-robots-tag', 'noindex');
  }
  if (!('body' in obj) || !obj.body) return new Response(null, { status: status === 200 ? 304 : status, headers });
  if (obj.range && request.headers.has('range')) {
    const { offset = 0, length = obj.size - offset } = obj.range;
    headers.set('content-range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    headers.set('content-length', String(length));
    return new Response(request.method === 'HEAD' ? null : obj.body, { status: 206, headers });
  }
  if (isHtml && request.method === 'GET') {
    const DB = env.D1 || makeDB(env);
    const dbEnv = { ...env, DB };
    const user = getCookie(request, 'sid') ? await currentUser(request, dbEnv).catch(() => null) : null;
    const admin = !!user && user.role === 'admin';
    if (admin) headers.set('cache-control', 'no-store');
    const edits = await loadEdits(DB, admin).catch(() => ({ texts: [], images: [] }));
    return rewriteHtml(new Response(obj.body, { status, headers }), { edits, page: pageKey(path), path, admin });
  }
  return new Response(request.method === 'HEAD' ? null : obj.body, { status, headers });
}

// Formulario de contacto de Divi. Guarda el mensaje como solicitud en D1 (visible en /admin/)
// y responde con el mismo bloque HTML que devolvería WordPress, para que Divi muestre el aviso.
async function diviContact(request, env, url) {
  let form;
  try { form = await request.formData(); } catch { return new Response('Petición no válida', { status: 400 }); }
  const keys = [...form.keys()];
  const submit = keys.find((k) => /^et_pb_contactform_submit_\d+$/.test(k));
  if (!submit) return new Response('Método no permitido', { status: 405 });
  const n = submit.split('_').pop();
  const get = (f) => String(form.get(`et_pb_contact_${f}_${n}`) || '').trim();
  const name = get('nombre').slice(0, 100), email = get('email').slice(0, 200), phone = get('telefono').slice(0, 30);
  const servicio = get('servicio').slice(0, 100), mensaje = get('mensaje').slice(0, 4000);
  const box = (html) => new Response(`<!doctype html><div id="et_pb_contact_form_${n}" class="et_pb_contact_form_container"><div class="et-pb-contact-message">${html}</div></div>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  if (!name || (!email && !phone) || !mensaje) return box('<p class="et_pb_contact_error_text">Por favor, rellena los campos obligatorios.</p>');
  const SERVICE_MAP = [['cover', 'Cover up'], ['tatu', 'Tatuaje'], ['tattoo', 'Tatuaje'], ['pierc', 'Piercing'], ['joy', 'Joyería'], ['gema', 'Gemas dentales'], ['láser', 'Láser'], ['laser', 'Láser'], ['micro', 'Micropigmentación']];
  const service = (SERVICE_MAP.find(([k]) => servicio.toLowerCase().includes(k)) || [, 'Otro'])[1];
  const DB = env.D1 || makeDB(env);
  await DB.prepare('INSERT INTO requests (name, email, phone, service, idea) VALUES (?,?,?,?,?)')
    .bind(name, email || null, phone || null, service, (servicio ? `[${servicio}] ` : '') + mensaje + `\n\n(Formulario de contacto: ${url.pathname})`).run();
  return box('<p>Gracias por contactar con nosotros</p>');
}

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

async function body(request) {
  const ct = request.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw new HttpError(415, 'Formato no válido.');
  try { return await request.json(); } catch { throw new HttpError(400, 'Datos no válidos.'); }
}

function str(v, max = 500) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

// ---------- Criptografía ----------

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return toHex(bits);
}

async function sha256(text) {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- Sesiones ----------

function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : null;
}

function sessionCookie(token, maxAge) {
  return `sid=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

async function createSession(env, userId) {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, expires).run();
  return sessionCookie(token, SESSION_DAYS * 86400);
}

async function currentUser(request, env) {
  const token = getCookie(request, 'sid');
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.phone, u.role, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  ).bind(await sha256(token), new Date().toISOString()).first();
  return row || null;
}

async function requireUser(request, env) {
  const u = await currentUser(request, env);
  if (!u) throw new HttpError(401, 'Necesitas iniciar sesión.');
  return u;
}

async function requireAdmin(request, env) {
  const u = await requireUser(request, env);
  if (u.role !== 'admin') throw new HttpError(403, 'No tienes permiso.');
  return u;
}

// ---------- API ----------
// Solo la dueña (cuenta de administrador) inicia sesión. No hay registro de usuarios.

const MAX_FAILS = 5;          // intentos fallidos permitidos…
const FAIL_WINDOW_MIN = 15;   // …en este número de minutos (por IP)
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_VIDEO = 95 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' };

async function api(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const m = request.method;
  let mm;

  // Sesión
  if (path === '/api/auth/login' && m === 'POST') return login(request, env);
  if (path === '/api/auth/logout' && m === 'POST') return logout(request, env);
  if (path === '/api/auth/me' && m === 'GET') {
    const u = await currentUser(request, env);
    if (u) u.notices = (await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE status='nueva'").first())?.n || 0;
    return json({ user: u });
  }
  if (path === '/api/auth/password' && m === 'POST') return changePassword(request, env);

  // Mensajes del formulario de contacto
  if (path === '/api/admin/requests' && m === 'GET') {
    await requireAdmin(request, env);
    const { results } = await env.DB.prepare('SELECT id, name, email, phone, service, idea, status, created_at FROM requests ORDER BY id DESC LIMIT 500').all();
    return json({ requests: results });
  }
  mm = path.match(/^\/api\/admin\/requests\/(\d+)$/);
  if (mm && m === 'POST') {
    await requireAdmin(request, env);
    const b = await body(request);
    if (b.delete) await env.DB.prepare('DELETE FROM requests WHERE id=?').bind(+mm[1]).run();
    else await env.DB.prepare("UPDATE requests SET status=?, updated_at=datetime('now') WHERE id=?").bind(b.done ? 'completada' : 'nueva', +mm[1]).run();
    return json({ ok: true });
  }

  // Textos
  if (path === '/api/admin/texts' && m === 'GET') {
    await requireAdmin(request, env);
    const { results } = await env.DB.prepare('SELECT id, page, original, text, updated_at FROM text_edits ORDER BY updated_at DESC').all();
    return json({ edits: results });
  }
  if (path === '/api/admin/texts' && m === 'POST') {
    await requireAdmin(request, env);
    const b = await body(request);
    const original = norm(String(b.original || '')).slice(0, 5000);
    const text = norm(String(b.text || '')).slice(0, 5000);
    const page = b.all ? '*' : pageKey(String(b.page || '/'));
    if (!original) throw new HttpError(400, 'Falta el texto original.');
    if (!text) throw new HttpError(400, 'El texto no puede quedar vacío.');
    if (text === original) await env.DB.prepare('DELETE FROM text_edits WHERE page=? AND original=?').bind(page, original).run();
    else await env.DB.prepare(`INSERT INTO text_edits (page, original, text) VALUES (?,?,?)
      ON CONFLICT(page, original) DO UPDATE SET text=excluded.text, updated_at=datetime('now')`).bind(page, original, text).run();
    clearEditsCache();
    return json({ ok: true });
  }
  mm = path.match(/^\/api\/admin\/texts\/(\d+)\/delete$/);
  if (mm && m === 'POST') {
    await requireAdmin(request, env);
    await env.DB.prepare('DELETE FROM text_edits WHERE id=?').bind(+mm[1]).run();
    clearEditsCache();
    return json({ ok: true });
  }

  // Fotos: se sube la nueva imagen a R2 y se guarda qué foto original sustituye
  if (path === '/api/admin/images' && m === 'GET') {
    await requireAdmin(request, env);
    const { results } = await env.DB.prepare('SELECT id, page, original, url, updated_at FROM image_edits ORDER BY updated_at DESC').all();
    return json({ images: results });
  }
  if (path === '/api/admin/images' && m === 'POST') {
    await requireAdmin(request, env);
    const type = (request.headers.get('content-type') || '').split(';')[0];
    const ext = IMAGE_TYPES[type];
    if (!ext) throw new HttpError(415, 'Solo se permiten fotos JPG, PNG, WEBP o GIF, o vídeos MP4 o WEBM.');
    const rawOriginal = decodeURIComponent(request.headers.get('x-original') || '');
    let original, cssTpl = null;
    if (rawOriginal.startsWith('bg:')) {
      // Fondo de una sección: se identifica por su id y se guarda el valor CSS con la foto nueva
      original = rawOriginal;
      if (!/^bg:#[A-Za-z][\w-]*$/.test(original)) throw new HttpError(400, 'Sección no válida.');
      cssTpl = decodeURIComponent(request.headers.get('x-css') || '');
      if (!cssTpl.includes('url("__NEW__")') || /[;{}<>\\@]|expression|javascript:/i.test(cssTpl) || cssTpl.length > 1500) throw new HttpError(400, 'Fondo no válido.');
      if (type.startsWith('video/')) throw new HttpError(415, 'Para el fondo usa una foto.');
    } else {
      original = imageKey(rawOriginal);
      if (!original || !original.startsWith('/')) throw new HttpError(400, 'Falta la foto original.');
    }
    const page = request.headers.get('x-all') === '1' ? '*' : pageKey(decodeURIComponent(request.headers.get('x-page') || '/'));
    const data = await request.arrayBuffer();
    const max = type.startsWith('video/') ? MAX_VIDEO : MAX_IMAGE;
    if (!data.byteLength || data.byteLength > max) throw new HttpError(413, type.startsWith('video/') ? 'El vídeo pesa demasiado (máx. 95 MB).' : 'La foto pesa demasiado (máx. 10 MB).');
    const key = `media/${Date.now()}-${randomHex(5)}.${ext}`;
    await env.UPLOADS.put(key, data, { httpMetadata: { contentType: type } });
    const css = cssTpl ? cssTpl.replace(/__NEW__/g, '/' + key) : null;
    await env.DB.prepare(`INSERT INTO image_edits (page, original, url, css) VALUES (?,?,?,?)
      ON CONFLICT(page, original) DO UPDATE SET url=excluded.url, css=excluded.css, updated_at=datetime('now')`).bind(page, original, '/' + key, css).run();
    clearEditsCache();
    return json({ ok: true, url: '/' + key });
  }
  mm = path.match(/^\/api\/admin\/images\/(\d+)\/delete$/);
  if (mm && m === 'POST') {
    await requireAdmin(request, env);
    await env.DB.prepare('DELETE FROM image_edits WHERE id=?').bind(+mm[1]).run();
    clearEditsCache();
    return json({ ok: true });
  }

  // Recuperación: crear o restablecer la cuenta de la dueña con la clave secreta SETUP_KEY
  // (`wrangler secret put SETUP_KEY`; no está en el repositorio).
  if (path === '/api/admin/bootstrap' && m === 'POST') {
    const key = request.headers.get('x-setup-key') || '';
    if (!env.SETUP_KEY || key.length < 24 || !safeEqual(await sha256(key), await sha256(env.SETUP_KEY))) throw new HttpError(403, 'No tienes permiso.');
    const b = await body(request);
    const email = str(b.email, 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'El email no es válido.');
    if (typeof b.password !== 'string' || b.password.length < 10) throw new HttpError(400, 'Contraseña demasiado corta (mín. 10).');
    const salt = randomHex(16);
    const hash = await hashPassword(b.password, salt);
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
    if (existing) {
      await env.DB.prepare("UPDATE users SET role='admin', pass_hash=?, pass_salt=? WHERE id=?").bind(hash, salt, existing.id).run();
      await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(existing.id).run();
    } else {
      await env.DB.prepare("INSERT INTO users (email, name, pass_hash, pass_salt, role) VALUES (?,?,?,?,'admin')").bind(email, str(b.name, 100) || 'INKLAB', hash, salt).run();
    }
    await env.DB.prepare('DELETE FROM login_attempts').run();
    return json({ ok: true });
  }

  throw new HttpError(404, 'No encontrado.');
}


async function login(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const since = new Date(Date.now() - FAIL_WINDOW_MIN * 60000).toISOString();
  const fails = (await env.DB.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip=? AND at > ?').bind(ip, since).first())?.n || 0;
  if (fails >= MAX_FAILS) throw new HttpError(429, `Demasiados intentos. Espera ${FAIL_WINDOW_MIN} minutos y vuelve a probar.`);
  const b = await body(request);
  const email = str(b.email, 200).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const u = await env.DB.prepare("SELECT id, pass_hash, pass_salt FROM users WHERE email=? AND role='admin'").bind(email).first();
  // Siempre calculamos un hash para no revelar si el email existe por el tiempo de respuesta
  const hash = await hashPassword(password, u ? u.pass_salt : '00'.repeat(16));
  if (!u || !safeEqual(hash, u.pass_hash)) {
    await env.DB.prepare('INSERT INTO login_attempts (ip, at) VALUES (?, ?)').bind(ip, new Date().toISOString()).run();
    throw new HttpError(401, 'Email o contraseña incorrectos.');
  }
  await env.DB.prepare('DELETE FROM login_attempts WHERE ip=? OR at < ?').bind(ip, since).run();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(new Date().toISOString()).run();
  const cookie = await createSession(env, u.id);
  return json({ ok: true }, 200, { 'set-cookie': cookie });
}

async function logout(request, env) {
  const token = getCookie(request, 'sid');
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha256(token)).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}
async function changePassword(request, env) {
  const u = await requireAdmin(request, env);
  const b = await body(request);
  const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id=?').bind(u.id).first();
  const cur = await hashPassword(String(b.current || ''), row.pass_salt);
  if (!safeEqual(cur, row.pass_hash)) throw new HttpError(400, 'La contraseña actual no es correcta.');
  if (typeof b.password !== 'string' || b.password.length < 10) throw new HttpError(400, 'La nueva contraseña debe tener al menos 10 caracteres.');
  const salt = randomHex(16);
  await env.DB.prepare('UPDATE users SET pass_hash=?, pass_salt=? WHERE id=?').bind(await hashPassword(b.password, salt), salt, u.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run();
  const cookie = await createSession(env, u.id);
  return json({ ok: true }, 200, { 'set-cookie': cookie });
}
