/* INKLAB · editor de contenido para la dueña (solo se carga con su sesión iniciada) */
(() => {
  'use strict';
  const norm = (s) => s.replace(/[\s ]+/g, ' ').trim();
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SKIP = 'script,style,noscript,textarea,svg,select,option,iframe,#ie-bar,.ie-modal,.cmplz-cookiebanner,#cmplz-manage-consent';
  let editing = false;
  const PAGES = [
    ['Inicio', '/'],
    ['— Tatuajes', '/tatuajes/'], ['Fine Line', '/fine-line/'], ['Realismo B&N', '/realismo-bn/'], ['Comic', '/comic/'], ['Cover Up', '/cover-up/'],
    ['Dotwork', '/dotwork/'], ['Geometría / Blackwork', '/geometria-blackwork/'], ['Lettering', '/lettering/'], ['Old School', '/old-school/'],
    ['— Piercing', '/piercing/'], ['Oreja', '/oreja/'], ['Ombligo', '/ombligo/'], ['Nariz / Septum', '/nariz-septum/'], ['Ceja / Bridge', '/ceja-bridge/'],
    ['Labio / Lengua', '/labio-lengua/'], ['Pezón', '/pezon/'], ['Microdermal', '/microdermal/'], ['Joyería', '/joyeria/'],
    ['— Gemas dentales', '/gemas/'], ['— Láser', '/laser/'], ['— Micropigmentación', '/micropigmentacion/'], ['— Equipo', '/equipo/'],
    ['— Contacto', '/contactanos/'], ['Aviso legal', '/aviso-legal/'], ['Política de privacidad', '/politica-de-privacidad/'], ['Política de cookies', '/politica-de-cookies/'],
  ];
  const here = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
  const spans = [];

  const css = document.createElement('style');
  css.textContent = `
  #ie-bar{position:fixed;left:12px;bottom:12px;z-index:2147483646;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100vw - 24px);
    background:#111;color:#fff;padding:8px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.4);font:600 13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  #ie-bar button{font:inherit;border:0;border-radius:7px;padding:9px 12px;cursor:pointer;background:#2a2a2a;color:#fff;position:relative}
  #ie-bar button.main{background:#b89b5e;color:#000}#ie-bar button:disabled{opacity:.5;cursor:default}
  #ie-bar select{font:inherit;border:0;border-radius:7px;padding:9px 8px;background:#2a2a2a;color:#fff;max-width:190px;cursor:pointer}
  #ie-bar label{display:flex;gap:5px;align-items:center;padding:0 6px;font-weight:500}#ie-bar .msg{padding:0 6px;color:#b89b5e}
  #ie-bar .badge{position:absolute;top:-6px;right:-6px;background:#e5484d;color:#fff;border-radius:9px;min-width:18px;height:18px;font-size:11px;line-height:18px;padding:0 4px}
  #ie-bar .min{display:none}
  .ie-t{outline:1px dashed rgba(184,155,94,.9);outline-offset:2px;cursor:text;border-radius:2px}
  .ie-t:hover,.ie-t:focus{outline:2px solid #b89b5e;background:rgba(184,155,94,.15)}.ie-t.ie-changed{background:rgba(184,155,94,.35)}
  body.ie-on img.ie-img{outline:3px dashed #b89b5e;outline-offset:-3px;cursor:pointer}
  body.ie-on img.ie-img:hover{outline:4px solid #b89b5e;filter:brightness(.85)}
  .ie-modal{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#111}
  .ie-modal>div{background:#fff;max-width:760px;width:100%;max-height:86vh;overflow:auto;border-radius:10px;padding:20px}
  .ie-modal h2{margin:0 0 12px;font-size:18px}.ie-modal h3{margin:18px 0 6px;font-size:15px}
  .ie-modal .row{border-top:1px solid #eee;padding:10px 0;display:grid;gap:4px}
  .ie-modal .o{color:#888;text-decoration:line-through}.ie-modal .p{font-size:12px;color:#9a7b3e}
  .ie-modal button{font:inherit;border:0;border-radius:6px;padding:8px 11px;cursor:pointer;background:#eee;justify-self:start}
  .ie-modal .close{float:right;background:#111;color:#fff}.ie-modal .gold{background:#b89b5e}
  .ie-modal .acts{display:flex;flex-wrap:wrap;gap:6px}.ie-modal a{color:#9a7b3e}
  .ie-modal .new{border-left:3px solid #b89b5e;padding-left:10px}.ie-modal .done{opacity:.55}
  .ie-modal img{max-width:120px;max-height:90px;border-radius:4px;object-fit:cover}
  .ie-modal label{display:grid;gap:4px;margin:10px 0;font-weight:600}.ie-modal input{padding:10px;border:1px solid #ccc;border-radius:6px;font:inherit}
  .ie-media-btn{position:absolute;z-index:2147483645;border:0;border-radius:8px;padding:10px 14px;background:#b89b5e;color:#000;font:700 13px/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.45)}
  .ie-media-btn:hover{background:#d2b46e}
  @media (max-width:600px){#ie-bar .opt{display:none}#ie-bar.open .opt{display:flex}#ie-bar .min{display:block}}`;
  document.head.append(css);

  const bar = document.createElement('div');
  bar.id = 'ie-bar';
  bar.innerHTML = `<select data-a="page" title="Ir a otra página">${PAGES.some((p) => p[1] === here) ? '' : `<option value="">📄 Esta página</option>`}${PAGES.map(([n, u]) => `<option value="${u}"${u === here ? ' selected' : ''}>📄 ${n}</option>`).join('')}</select>
    <button type="button" class="main" data-a="toggle">✏️ Editar</button>
    <button type="button" data-a="save" disabled>Guardar</button>
    <label class="opt" title="Para textos o fotos que se repiten en todas las páginas (menú, pie)"><input type="checkbox" data-a="all"> en todas las páginas</label>
    <button type="button" data-a="msgs">✉️ Mensajes<span class="badge" hidden></span></button>
    <button type="button" class="opt" data-a="list">Cambios</button>
    <button type="button" class="opt" data-a="pw">Contraseña</button>
    <button type="button" class="opt" data-a="out">Salir</button>
    <button type="button" class="min" data-a="more">⋯</button><span class="msg"></span>`;
  document.body.append(bar);
  const $ = (a) => bar.querySelector(`[data-a="${a}"]`);
  const msg = (t) => { bar.querySelector('.msg').textContent = t; };

  async function api(path, body, raw) {
    const init = raw ? { method: 'POST', ...raw } : body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {};
    const r = await fetch(path, init);
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) { alert('Tu sesión ha caducado. Vuelve a entrar.'); location.href = '/editar'; }
    if (!r.ok) throw new Error(d.error || 'Ha fallado la operación');
    return d;
  }
  function modal(html, onClick) {
    const box = document.createElement('div');
    box.className = 'ie-modal';
    box.innerHTML = `<div><button type="button" class="close">Cerrar</button>${html}</div>`;
    box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('close')) box.remove(); else onClick?.(e, box); });
    document.body.append(box);
    return box;
  }

  // Aviso de mensajes nuevos
  fetch('/api/auth/me').then((r) => r.json()).then((d) => { const n = d.user?.notices; const b = bar.querySelector('.badge'); if (n) { b.textContent = n > 9 ? '9+' : n; b.hidden = false; } });

  // ---------- Textos ----------
  function textNodes() {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (!norm(n.nodeValue) || n.parentElement?.closest(SKIP) || n.parentElement?.closest('.ie-t')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }
  const changed = () => spans.filter((s) => norm(s.textContent) !== s.dataset.o);
  function refresh() { const n = changed().length; $('save').disabled = !n; $('save').textContent = n ? `Guardar (${n})` : 'Guardar'; }

  // Mientras se edita, enlaces y botones de la página no navegan; un clic en una foto permite cambiarla
  document.addEventListener('click', (e) => {
    if (!editing || e.target.closest('#ie-bar, .ie-modal, .ie-media-btn, .cmplz-cookiebanner, #cmplz-manage-consent')) return;
    const img = e.target.closest('img.ie-img');
    if (img) { e.preventDefault(); e.stopPropagation(); pickImage(img); return; }
    if (e.target.closest('a, button, [role=button]')) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  function start() {
    editing = true;
    document.body.classList.add('ie-on');
    for (const n of textNodes()) {
      const s = document.createElement('span');
      s.className = 'ie-t';
      s.contentEditable = 'true';
      s.dataset.o = norm(n.nodeValue);
      n.parentNode.insertBefore(s, n);
      s.append(n);
      spans.push(s);
    }
    for (const img of document.images) {
      if (img.closest(SKIP) || (img.getAttribute('src') || '').startsWith('data:')) continue;
      if (img.complete && img.naturalWidth && img.naturalWidth < 40) continue; // iconos pequeños
      img.classList.add('ie-img');
      img.title = 'Clic para cambiar esta foto';
    }
    mediaButtons();
    try { sessionStorage.setItem('ie-editing', '1'); } catch {}
    $('toggle').textContent = '✖ Terminar';
    msg('Clic en un texto para cambiarlo, o en una foto para sustituirla');
  }
  function stop() {
    if (changed().length && !confirm('Tienes textos sin guardar. ¿Descartarlos?')) return;
    try { sessionStorage.removeItem('ie-editing'); } catch {}
    location.reload();
  }

  document.addEventListener('input', (e) => { const s = e.target.closest?.('.ie-t'); if (s) { s.classList.toggle('ie-changed', norm(s.textContent) !== s.dataset.o); refresh(); } });
  document.addEventListener('keydown', (e) => { if (e.target.closest?.('.ie-t') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  document.addEventListener('paste', (e) => { if (!e.target.closest?.('.ie-t')) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' ')); });

  async function save() {
    const list = changed();
    if (!list.length) return;
    const empty = list.find((s) => !norm(s.textContent));
    if (empty) { empty.focus(); msg('Un texto no puede quedar vacío'); return; }
    $('save').disabled = true; msg('Guardando…');
    try {
      for (const s of list) await api('/api/admin/texts', { page: location.pathname, original: s.dataset.o, text: norm(s.textContent), all: $('all').checked });
      msg('¡Guardado!');
      setTimeout(() => location.reload(), 500);
    } catch (e) { msg(e.message); refresh(); }
  }

  // ---------- Fondos de sección y vídeos (cabeceras) ----------
  function mediaButtons() {
    const placed = [];
    const put = (el, label, onClick) => {
      const r = el.getBoundingClientRect();
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ie-media-btn'; b.textContent = label;
      const shift = placed.filter((x) => x === el).length;
      b.style.top = `${r.bottom + scrollY - 56 - shift * 46}px`; // esquina inferior derecha de la sección
      b.style.left = `${Math.max(8, r.right + scrollX - 220)}px`;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onClick(); });
      document.body.append(b); placed.push(el);
    };
    for (const el of document.querySelectorAll('[id]')) {
      if (el.closest(SKIP)) continue;
      const bg = getComputedStyle(el).backgroundImage;
      const r = el.getBoundingClientRect();
      if (!bg || !bg.includes('url(') || r.width < 300 || r.height < 150) continue;
      if (!/^[A-Za-z][\w-]*$/.test(el.id)) continue;
      put(el, '📷 Cambiar fondo', () => pickBg(el, bg));
    }
    for (const v of document.querySelectorAll('video')) {
      // Divi solo muestra el vídeo de fondo cuando empieza a reproducirse: se usa la sección que lo contiene
      const host = v.closest('.et_pb_section') || v.parentElement?.closest('[id]') || v;
      const r = host.getBoundingClientRect();
      if (r.width < 200 || r.height < 100) continue;
      put(host, '🎬 Cambiar vídeo', () => pickVideo(v));
    }
  }
  function choose(accept, cb) {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = accept;
    input.onchange = () => input.files[0] && cb(input.files[0]);
    input.click();
  }
  const scope = () => ($('all').checked ? ' en TODAS las páginas' : ' en esta página');
  function pickBg(el, bg) {
    choose('image/jpeg,image/png,image/webp', async (file) => {
      if (!confirm(`¿Poner «${file.name}» como fondo de esta sección${scope()}?`)) return;
      msg('Subiendo fondo…');
      try {
        const tpl = bg.replace(/url\((["']?)[^)]*\1\)/g, 'url("__NEW__")');
        const blob = await shrink(file);
        await api('/api/admin/images', null, { headers: { 'content-type': blob.type, 'x-original': encodeURIComponent('bg:#' + el.id), 'x-css': encodeURIComponent(tpl), 'x-page': encodeURIComponent(location.pathname), 'x-all': $('all').checked ? '1' : '0' }, body: blob });
        msg('¡Fondo cambiado!'); setTimeout(() => location.reload(), 400);
      } catch (e) { msg(e.message); }
    });
  }
  function pickVideo(v) {
    choose('video/mp4,video/webm', async (file) => {
      if (file.size > 95 * 1024 * 1024) { alert('El vídeo pesa demasiado (máximo 95 MB). Prueba a exportarlo más corto o con menos calidad.'); return; }
      if (file.size > 25 * 1024 * 1024 && !confirm(`El vídeo pesa ${(file.size / 1048576).toFixed(0)} MB: la web tardará más en cargar en móviles. ¿Continuar?`)) return;
      if (!confirm(`¿Sustituir el vídeo por «${file.name}»${scope()}?`)) return;
      const src = v.querySelector('source')?.getAttribute('src') ? v.querySelector('source') : v;
      const original = src.dataset.ieOriginal || new URL(src.getAttribute('src') || v.currentSrc, location.href).pathname;
      msg('Subiendo vídeo… (puede tardar)');
      try {
        await api('/api/admin/images', null, { headers: { 'content-type': file.type || 'video/mp4', 'x-original': encodeURIComponent(original), 'x-page': encodeURIComponent(location.pathname), 'x-all': $('all').checked ? '1' : '0' }, body: file });
        msg('¡Vídeo cambiado!'); setTimeout(() => location.reload(), 400);
      } catch (e) { msg(e.message); }
    });
  }

  // ---------- Fotos ----------
  function pickImage(img) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,image/gif';
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      const original = img.dataset.ieOriginal || new URL(img.currentSrc || img.src, location.href).pathname;
      if (!confirm(`¿Sustituir esta foto por «${file.name}»${$('all').checked ? ' en TODAS las páginas' : ' en esta página'}?`)) return;
      msg('Subiendo foto…');
      try {
        const blob = await shrink(file);
        await api('/api/admin/images', null, { headers: { 'content-type': blob.type, 'x-original': encodeURIComponent(original), 'x-page': encodeURIComponent(location.pathname), 'x-all': $('all').checked ? '1' : '0' }, body: blob });
        msg('¡Foto cambiada!');
        setTimeout(() => location.reload(), 400);
      } catch (e) { msg(e.message); }
    };
    input.click();
  }
  // Reduce fotos muy grandes (máx. 2000 px) para que la web cargue rápido
  async function shrink(file) {
    if (file.type === 'image/gif') return file;
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      if (k === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      return await new Promise((res) => c.toBlob((b) => res(b || file), type, 0.86));
    } catch { return file; }
  }

  // ---------- Cambios hechos ----------
  async function showList() {
    const [{ edits }, { images }] = await Promise.all([api('/api/admin/texts'), api('/api/admin/images')]);
    const where = (p) => (p === '*' ? 'Todas las páginas' : esc(p));
    modal(`<h2>Cambios hechos</h2>
      <h3>Textos (${edits.length})</h3>${edits.length ? edits.map((e) => `<div class="row"><span class="p">${where(e.page)}</span><span class="o">${esc(e.original)}</span><span>${esc(e.text)}</span><button type="button" data-del-text="${e.id}">Deshacer</button></div>`).join('') : '<p>Ninguno.</p>'}
      <h3>Fotos, fondos y vídeos (${images.length})</h3>${images.length ? images.map((e) => `<div class="row"><span class="p">${where(e.page)} · ${e.original.startsWith('bg:') ? 'Fondo de cabecera' : /\.(mp4|webm)$/i.test(e.url) ? 'Vídeo' : 'Foto'}</span><div class="acts">${/\.(mp4|webm)$/i.test(e.url) ? `<a href="${esc(e.url)}" target="_blank">Ver vídeo nuevo</a>` : `${e.original.startsWith('bg:') ? '' : `<img src="${esc(e.original)}" alt="original"> → `}<img src="${esc(e.url)}" alt="nueva">`}</div><button type="button" data-del-img="${e.id}">Deshacer (volver a la original)</button></div>`).join('') : '<p>Ninguna.</p>'}`,
    async (e) => {
      const t = e.target.dataset.delText, i = e.target.dataset.delImg;
      if ((t || i) && confirm('¿Volver al original?')) {
        await api(t ? `/api/admin/texts/${t}/delete` : `/api/admin/images/${i}/delete`, {});
        location.reload();
      }
    });
  }

  // ---------- Mensajes del formulario de contacto ----------
  async function showMessages() {
    const { requests } = await api('/api/admin/requests');
    const fecha = (s) => new Date(s.replace(' ', 'T') + 'Z').toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
    const wa = (p) => 'https://wa.me/' + p.replace(/\D/g, '').replace(/^(?=[67]\d{8}$)/, '34');
    modal(`<h2>Mensajes del formulario (${requests.length})</h2>${requests.length ? requests.map((r) => `
      <div class="row ${r.status === 'nueva' ? 'new' : 'done'}"><strong>${esc(r.name)} · ${esc(r.service)}</strong><span class="p">${fecha(r.created_at)}${r.status === 'nueva' ? ' · NUEVO' : ' · atendido'}</span>
      <span>${esc(r.idea).replace(/\n/g, '<br>')}</span>
      <div class="acts">${r.phone ? `<a href="tel:${esc(r.phone)}">📞 ${esc(r.phone)}</a> <a href="${wa(r.phone)}" target="_blank" rel="noopener">WhatsApp</a>` : ''} ${r.email ? `<a href="mailto:${esc(r.email)}">✉️ ${esc(r.email)}</a>` : ''}</div>
      <div class="acts"><button type="button" data-done="${r.id}" data-v="${r.status === 'nueva' ? 1 : 0}">${r.status === 'nueva' ? 'Marcar como atendido' : 'Marcar como nuevo'}</button><button type="button" data-del="${r.id}">Borrar</button></div></div>`).join('') : '<p>Todavía no hay mensajes.</p>'}`,
    async (e, box) => {
      const d = e.target.dataset;
      if (d.done) { await api(`/api/admin/requests/${d.done}`, { done: d.v === '1' }); box.remove(); showMessages(); }
      if (d.del && confirm('¿Borrar este mensaje?')) { await api(`/api/admin/requests/${d.del}`, { delete: true }); box.remove(); showMessages(); }
    });
  }

  // ---------- Contraseña ----------
  function showPassword() {
    const box = modal(`<h2>Cambiar contraseña</h2><form><label>Contraseña actual<input type="password" name="current" required autocomplete="current-password"></label>
      <label>Nueva contraseña (mín. 10 caracteres)<input type="password" name="password" required minlength="10" autocomplete="new-password"></label>
      <button type="submit" class="gold">Cambiar</button> <span class="p" data-m></span></form>`);
    box.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      try { await api('/api/auth/password', { current: f.current.value, password: f.password.value }); box.querySelector('[data-m]').textContent = '¡Contraseña cambiada!'; f.reset(); }
      catch (x) { box.querySelector('[data-m]').textContent = x.message; }
    });
  }

  $('page').addEventListener('change', (e) => {
    const url = e.target.value;
    if (!url) return;
    if (editing && changed().length && !confirm('Tienes textos sin guardar. ¿Cambiar de página y descartarlos?')) { e.target.value = here; return; }
    editing = false; // no avisar dos veces al salir
    location.href = url;
  });
  // Si venía editando desde otra página, sigue en modo edición (espera a que carguen fotos y scripts)
  try { if (sessionStorage.getItem('ie-editing') === '1') window.addEventListener('load', () => setTimeout(start, 400), { once: true }); } catch {}

  bar.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    try {
      if (a === 'toggle') editing ? stop() : start();
      if (a === 'save') save();
      if (a === 'list') await showList();
      if (a === 'msgs') await showMessages();
      if (a === 'pw') showPassword();
      if (a === 'more') bar.classList.toggle('open');
      if (a === 'out') { try { sessionStorage.removeItem('ie-editing'); } catch {} await fetch('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); location.reload(); }
    } catch (x) { msg(x.message); }
  });
  window.addEventListener('beforeunload', (e) => { if (editing && changed().length) { e.preventDefault(); e.returnValue = ''; } });
})();
