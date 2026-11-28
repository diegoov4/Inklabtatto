// INKLAB · Cloudflare Worker
// Sirve la web estática (carpeta public/) y la API de usuarios, solicitudes y panel de administración.
import { makeDB } from './db.js';
import { LOGIN_PAGE, rewriteHtml, loadEdits, clearEditsCache, pageKey, norm } from './texts.js';
export { Store } from './db.js';

const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100000;
const STATUSES = ['nueva', 'revision', 'presupuesto', 'confirmada', 'completada', 'cancelada'];
const SERVICES = ['Tatuaje', 'Cover up', 'Piercing', 'Joyería', 'Gemas dentales', 'Láser', 'Micropigmentación', 'Otro'];
const MAX_UPLOAD = 6 * 1024 * 1024;
const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' };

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
  // Calco de la web original primero; después la web propia (área de clientes, panel, etc.)
  const buckets = [env.CALCO, env.SITE].filter(Boolean);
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
    const edits = await loadEdits(DB, admin).catch(() => []);
    return rewriteHtml(new Response(obj.body, { status, headers }), { edits, page: pageKey(path), admin });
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

async function api(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const m = request.method;

  // Auth
  if (path === '/api/auth/register' && m === 'POST') return register(request, env);
  if (path === '/api/auth/login' && m === 'POST') return login(request, env);
  if (path === '/api/auth/logout' && m === 'POST') return logout(request, env);
  if (path === '/api/auth/me' && m === 'GET') {
    const u = await currentUser(request, env);
    if (u) {
      const row = u.role === 'admin'
        ? await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE status='nueva'").first()
        : await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE user_id=? AND studio_updated_at IS NOT NULL AND studio_updated_at > COALESCE(client_seen_at, '')").bind(u.id).first();
      u.notices = row ? row.n : 0;
    }
    return json({ user: u });
  }
  if (path === '/api/auth/password' && m === 'POST') return changePassword(request, env);
  if (path === '/api/auth/profile' && m === 'POST') return updateProfile(request, env);

  // Solicitudes
  if (path === '/api/contact' && m === 'POST') return createRequest(request, env, false);
  if (path === '/api/requests' && m === 'POST') return createRequest(request, env, true);
  if (path === '/api/requests' && m === 'GET') {
    const u = await requireUser(request, env);
    const { results } = await env.DB.prepare(
      "SELECT *, (studio_updated_at IS NOT NULL AND studio_updated_at > COALESCE(client_seen_at, '')) AS unread FROM requests WHERE user_id = ? ORDER BY id DESC"
    ).bind(u.id).all();
    await env.DB.prepare("UPDATE requests SET client_seen_at=datetime('now') WHERE user_id=?").bind(u.id).run();
    return json({ requests: results.map(parseReq) });
  }
  let mm = path.match(/^\/api\/requests\/(\d+)\/cancel$/);
  if (mm && m === 'POST') {
    const u = await requireUser(request, env);
    const r = await env.DB.prepare("UPDATE requests SET status='cancelada', updated_at=datetime('now') WHERE id=? AND user_id=? AND status IN ('nueva','revision','presupuesto')")
      .bind(+mm[1], u.id).run();
    if (!r.meta.changes) throw new HttpError(400, 'Esta solicitud ya no se puede cancelar.');
    return json({ ok: true });
  }

  // Subida de imágenes de referencia
  if (path === '/api/uploads' && m === 'POST') return upload(request, env);
  mm = path.match(/^\/api\/uploads\/([a-z0-9\-/.]+)$/);
  if (mm && m === 'GET') return getUpload(request, env, mm[1]);

  // Favoritos
  if (path === '/api/favorites' && m === 'GET') {
    const u = await requireUser(request, env);
    const { results } = await env.DB.prepare('SELECT image, page, created_at FROM favorites WHERE user_id=? ORDER BY created_at DESC').bind(u.id).all();
    return json({ favorites: results });
  }
  if (path === '/api/favorites' && m === 'POST') {
    const u = await requireUser(request, env);
    const b = await body(request);
    const image = str(b.image, 300);
    if (!image.startsWith('/img/') && !image.startsWith('https://lh3.googleusercontent.com/')) throw new HttpError(400, 'Imagen no válida.');
    if (b.remove) await env.DB.prepare('DELETE FROM favorites WHERE user_id=? AND image=?').bind(u.id, image).run();
    else await env.DB.prepare('INSERT OR IGNORE INTO favorites (user_id, image, page) VALUES (?,?,?)').bind(u.id, image, str(b.page, 120)).run();
    return json({ ok: true });
  }

  // Administración
  if (path === '/api/admin/requests' && m === 'GET') {
    await requireAdmin(request, env);
    const status = url.searchParams.get('status');
    const q = status && STATUSES.includes(status)
      ? env.DB.prepare('SELECT * FROM requests WHERE status=? ORDER BY id DESC LIMIT 500').bind(status)
      : env.DB.prepare('SELECT * FROM requests ORDER BY id DESC LIMIT 500');
    const { results } = await q.all();
    const counts = await env.DB.prepare('SELECT status, COUNT(*) n FROM requests GROUP BY status').all();
    return json({ requests: results.map(parseReq), counts: Object.fromEntries(counts.results.map((r) => [r.status, r.n])) });
  }
  mm = path.match(/^\/api\/admin\/requests\/(\d+)$/);
  if (mm && m === 'POST') {
    await requireAdmin(request, env);
    const b = await body(request);
    if (b.status && !STATUSES.includes(b.status)) throw new HttpError(400, 'Estado no válido.');
    await env.DB.prepare(
      `UPDATE requests SET status=COALESCE(?, status), studio_note=?, price=?, appointment=?, updated_at=datetime('now'), studio_updated_at=datetime('now') WHERE id=?`
    ).bind(b.status || null, str(b.studio_note, 2000) || null, str(b.price, 60) || null, str(b.appointment, 60) || null, +mm[1]).run();
    return json({ ok: true });
  }
  // Crear o ascender una cuenta de administrador. Solo funciona con la clave secreta SETUP_KEY
  // (se configura con `wrangler secret put SETUP_KEY` y no se guarda en el repositorio).
  if (path === '/api/admin/bootstrap' && m === 'POST') {
    const key = request.headers.get('x-setup-key') || '';
    if (!env.SETUP_KEY || key.length < 24 || !safeEqual(await sha256(key), await sha256(env.SETUP_KEY))) throw new HttpError(403, 'No tienes permiso.');
    const b = await body(request);
    const email = str(b.email, 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'El email no es válido.');
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
    if (existing) {
      await env.DB.prepare("UPDATE users SET role='admin' WHERE id=?").bind(existing.id).run();
    } else {
      if (typeof b.password !== 'string' || b.password.length < 8) throw new HttpError(400, 'Contraseña demasiado corta.');
      const salt = randomHex(16);
      await env.DB.prepare("INSERT INTO users (email, name, phone, pass_hash, pass_salt, role) VALUES (?,?,?,?,?,'admin')")
        .bind(email, str(b.name, 100) || 'INKLAB', str(b.phone, 30) || null, await hashPassword(b.password, salt), salt).run();
    }
    return json({ ok: true });
  }
  // Copia única de los datos del Durable Object antiguo a D1 (protegido con SETUP_KEY).
  if (path === '/api/admin/migrate-d1' && m === 'POST') {
    const key = request.headers.get('x-setup-key') || '';
    if (!env.SETUP_KEY || key.length < 24 || !safeEqual(await sha256(key), await sha256(env.SETUP_KEY))) throw new HttpError(403, 'No tienes permiso.');
    if (!env.D1 || !env.STORE) throw new HttpError(400, 'Faltan las bases de datos de origen o destino.');
    const src = makeDB(env);
    const copied = {};
    for (const t of ['users', 'requests', 'favorites', 'sessions']) {
      const { results } = await src.prepare(`SELECT * FROM ${t}`).all();
      const stmts = results.map((row) => {
        const cols = Object.keys(row);
        return env.D1.prepare(`INSERT OR REPLACE INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...cols.map((c) => row[c]));
      });
      for (let i = 0; i < stmts.length; i += 50) await env.D1.batch(stmts.slice(i, i + 50));
      copied[t] = results.length;
    }
    return json({ ok: true, copied });
  }
  // Editor de textos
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
    let page = b.all ? '*' : pageKey(String(b.page || '/'));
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
  if (path === '/api/admin/users' && m === 'GET') {
    await requireAdmin(request, env);
    const { results } = await env.DB.prepare(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, (SELECT COUNT(*) FROM requests r WHERE r.user_id=u.id) AS requests
       FROM users u ORDER BY u.id DESC LIMIT 1000`
    ).all();
    return json({ users: results });
  }

  throw new HttpError(404, 'No encontrado.');
}

function parseReq(r) {
  let images = [];
  try { images = JSON.parse(r.images || '[]'); } catch {}
  const { client_seen_at, studio_updated_at, ...rest } = r;
  return { ...rest, unread: !!r.unread, images: images.map((k) => '/api/uploads/' + k) };
}

async function register(request, env) {
  const b = await body(request);
  const email = str(b.email, 200).toLowerCase();
  const name = str(b.name, 100);
  const phone = str(b.phone, 30);
  const password = typeof b.password === 'string' ? b.password : '';
  if (!name) throw new HttpError(400, 'Escribe tu nombre.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'El email no es válido.');
  if (password.length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres.');
  if (!b.privacy) throw new HttpError(400, 'Debes aceptar la política de privacidad.');
  const exists = await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first();
  if (exists) throw new HttpError(409, 'Ya existe una cuenta con ese email. Inicia sesión.');
  const salt = randomHex(16);
  const hash = await hashPassword(password, salt);
  const res = await env.DB.prepare('INSERT INTO users (email, name, phone, pass_hash, pass_salt) VALUES (?,?,?,?,?)')
    .bind(email, name, phone || null, hash, salt).run();
  const cookie = await createSession(env, res.meta.last_row_id);
  return json({ ok: true }, 200, { 'set-cookie': cookie });
}

async function login(request, env) {
  const b = await body(request);
  const email = str(b.email, 200).toLowerCase();
  const password = typeof b.password === 'string' ? b.password : '';
  const u = await env.DB.prepare('SELECT id, pass_hash, pass_salt FROM users WHERE email=?').bind(email).first();
  // Siempre calculamos un hash para no revelar si el email existe por el tiempo de respuesta
  const hash = await hashPassword(password, u ? u.pass_salt : '00'.repeat(16));
  if (!u || !safeEqual(hash, u.pass_hash)) throw new HttpError(401, 'Email o contraseña incorrectos.');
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
  const u = await requireUser(request, env);
  const b = await body(request);
  const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id=?').bind(u.id).first();
  const cur = await hashPassword(String(b.current || ''), row.pass_salt);
  if (!safeEqual(cur, row.pass_hash)) throw new HttpError(400, 'La contraseña actual no es correcta.');
  if (typeof b.password !== 'string' || b.password.length < 8) throw new HttpError(400, 'La nueva contraseña debe tener al menos 8 caracteres.');
  const salt = randomHex(16);
  await env.DB.prepare('UPDATE users SET pass_hash=?, pass_salt=? WHERE id=?').bind(await hashPassword(b.password, salt), salt, u.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id).run();
  const cookie = await createSession(env, u.id);
  return json({ ok: true }, 200, { 'set-cookie': cookie });
}

async function updateProfile(request, env) {
  const u = await requireUser(request, env);
  const b = await body(request);
  const name = str(b.name, 100);
  if (!name) throw new HttpError(400, 'Escribe tu nombre.');
  await env.DB.prepare('UPDATE users SET name=?, phone=? WHERE id=?').bind(name, str(b.phone, 30) || null, u.id).run();
  return json({ ok: true });
}

async function createRequest(request, env, needsUser) {
  const u = needsUser ? await requireUser(request, env) : await currentUser(request, env);
  const b = await body(request);
  if (b.website) return json({ ok: true }); // campo trampa anti-spam
  const name = str(b.name, 100) || (u && u.name);
  const email = str(b.email, 200) || (u && u.email) || '';
  const phone = str(b.phone, 30) || (u && u.phone) || '';
  const service = SERVICES.includes(b.service) ? b.service : 'Otro';
  const idea = str(b.idea, 4000);
  if (!name) throw new HttpError(400, 'Escribe tu nombre.');
  if (!email && !phone) throw new HttpError(400, 'Déjanos un teléfono o un email para responderte.');
  if (idea.length < 5) throw new HttpError(400, 'Cuéntanos un poco tu idea.');
  if (!u && !b.privacy) throw new HttpError(400, 'Debes aceptar la política de privacidad.');
  let images = Array.isArray(b.images) ? b.images.filter((k) => typeof k === 'string' && /^ref\/\d+\/[a-z0-9\-.]+$/.test(k)) : [];
  images = u ? images.filter((k) => k.startsWith(`ref/${u.id}/`)).slice(0, 5) : [];
  const res = await env.DB.prepare(
    `INSERT INTO requests (user_id, name, email, phone, service, artist, zone, size, idea, availability, images)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(u ? u.id : null, name, email, phone, service, str(b.artist, 60) || null, str(b.zone, 100) || null,
    str(b.size, 60) || null, idea, str(b.availability, 300) || null, JSON.stringify(images)).run();
  return json({ ok: true, id: res.meta.last_row_id });
}

async function upload(request, env) {
  const u = await requireUser(request, env);
  const type = (request.headers.get('content-type') || '').split(';')[0];
  const ext = IMAGE_TYPES[type];
  if (!ext) throw new HttpError(415, 'Solo se permiten imágenes (JPG, PNG, WEBP o HEIC).');
  const len = +request.headers.get('content-length') || 0;
  if (len > MAX_UPLOAD) throw new HttpError(413, 'La imagen pesa demasiado (máx. 6 MB).');
  const data = await request.arrayBuffer();
  if (data.byteLength > MAX_UPLOAD) throw new HttpError(413, 'La imagen pesa demasiado (máx. 6 MB).');
  const key = `ref/${u.id}/${Date.now()}-${randomHex(6)}.${ext}`;
  await env.UPLOADS.put(key, data, { httpMetadata: { contentType: type } });
  return json({ key, url: '/api/uploads/' + key });
}

async function getUpload(request, env, key) {
  const u = await requireUser(request, env);
  const owner = key.match(/^ref\/(\d+)\//);
  if (!owner) throw new HttpError(404, 'No encontrado.');
  if (u.role !== 'admin' && +owner[1] !== u.id) throw new HttpError(403, 'No tienes permiso.');
  const obj = await env.UPLOADS.get(key);
  if (!obj) throw new HttpError(404, 'No encontrado.');
  return new Response(obj.body, {
    headers: { 'content-type': obj.httpMetadata?.contentType || 'application/octet-stream', 'cache-control': 'private, max-age=3600' },
  });
}
