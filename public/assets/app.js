/* INKLAB · interacción de la web, área de clientes y panel del estudio */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const STATUS = {
    nueva: 'Recibida', revision: 'En valoración', presupuesto: 'Presupuesto enviado',
    confirmada: 'Cita confirmada', completada: 'Completada', cancelada: 'Cancelada',
  };
  const FLOW = ['nueva', 'revision', 'presupuesto', 'confirmada', 'completada'];

  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: {}, credentials: 'same-origin' };
    if (opts.json !== undefined) { init.method = opts.method || 'POST'; init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opts.json); }
    if (opts.body) { init.method = 'POST'; init.body = opts.body; init.headers['content-type'] = opts.type; }
    const res = await fetch(path, init);
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) throw Object.assign(new Error(data.error || 'No se ha podido completar. Inténtalo de nuevo.'), { status: res.status });
    return data;
  }
  const fmtDate = (s) => { if (!s) return ''; const d = new Date(s.replace(' ', 'T') + (s.includes('Z') || s.includes('+') ? '' : 'Z')); return isNaN(d) ? s : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); };
  const formData = (form) => Object.fromEntries(new FormData(form).entries());
  function msg(form, text, ok) { const m = $('.form-msg', form); if (m) { m.textContent = text; m.className = 'form-msg ' + (ok ? 'ok' : 'err'); } }
  function busy(form, on) { $$('button[type=submit]', form).forEach((b) => (b.disabled = on)); }

  // ---------- Menú ----------
  const burger = $('.burger');
  burger?.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    burger.setAttribute('aria-expanded', open);
  });
  $$('.sub-toggle').forEach((b) => b.addEventListener('click', () => {
    const li = b.closest('.has-sub'); li.classList.toggle('open'); b.textContent = li.classList.contains('open') ? '−' : '+';
  }));

  // ---------- Mapa bajo demanda ----------
  $$('.map[data-map] button').forEach((b) => b.addEventListener('click', () => {
    const box = b.closest('.map');
    box.innerHTML = `<iframe src="${box.dataset.map}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa de INKLAB en Plaza Aluche" allowfullscreen></iframe>`;
  }));

  // ---------- Lightbox ----------
  const lb = $('#lightbox');
  let group = [], idx = 0;
  function show(i) { idx = (i + group.length) % group.length; $('img', lb).src = group[idx].href; }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-lightbox]');
    if (!a || !lb) return;
    e.preventDefault();
    group = $$(`a[data-lightbox="${a.dataset.lightbox}"]`);
    show(group.indexOf(a));
    lb.hidden = false; document.body.style.overflow = 'hidden';
  });
  function closeLb() { lb.hidden = true; $('img', lb).src = ''; document.body.style.overflow = ''; }
  lb?.addEventListener('click', (e) => {
    if (e.target.closest('.lb-next')) show(idx + 1);
    else if (e.target.closest('.lb-prev')) show(idx - 1);
    else if (e.target === lb || e.target.closest('.lb-close')) closeLb();
  });
  document.addEventListener('keydown', (e) => {
    if (!lb || lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowRight') show(idx + 1);
    if (e.key === 'ArrowLeft') show(idx - 1);
  });
  let tx = 0;
  lb?.addEventListener('touchstart', (e) => (tx = e.touches[0].clientX), { passive: true });
  lb?.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) show(idx + (d < 0 ? 1 : -1)); });

  // ---------- Sesión ----------
  let me = null;
  const ready = api('/api/auth/me').then((d) => (me = d.user)).catch(() => null).then(() => {
    const label = $('[data-account-label]');
    if (me && label) { label.textContent = 'Mi cuenta'; $('[data-account]').href = '/cuenta/'; }
    return me;
  });

  // ---------- Favoritos ----------
  let favs = new Set();
  ready.then(async (u) => {
    if (!u || !$('.fav')) return;
    try { const d = await api('/api/favorites'); favs = new Set(d.favorites.map((f) => f.image)); } catch {}
    $$('.fav').forEach((b) => b.classList.toggle('on', favs.has(b.dataset.fav)));
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('.fav');
    if (!b) return;
    e.preventDefault();
    if (!me) { location.href = '/entrar/?next=' + encodeURIComponent(location.pathname) + '&fav=1'; return; }
    const on = !b.classList.contains('on');
    b.classList.toggle('on', on);
    try { await api('/api/favorites', { json: { image: b.dataset.fav, page: b.dataset.page, remove: !on } }); on ? favs.add(b.dataset.fav) : favs.delete(b.dataset.fav); }
    catch { b.classList.toggle('on', !on); }
    if (!on && b.closest('[data-favorites]')) b.closest('.g-item').remove();
  });

  // ---------- Pestañas ----------
  function tabs(root, onChange) {
    const btns = $$('[role=tab]', root);
    function select(name, push) {
      if (!btns.some((b) => b.dataset.tab === name)) return;
      btns.forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === name));
      $$('[data-panel], form[data-form]', root.parentElement).forEach((p) => {
        const key = p.dataset.panel || p.dataset.form;
        if (btns.some((b) => b.dataset.tab === key)) p.hidden = key !== name;
      });
      if (push) history.replaceState(null, '', '#' + name);
      onChange?.(name);
    }
    btns.forEach((b) => b.addEventListener('click', () => select(b.dataset.tab, true)));
    return select;
  }

  // ---------- Formulario de contacto público ----------
  $('form[data-form=contact]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, d = formData(f);
    if (!f.reportValidity()) return;
    busy(f, true);
    try {
      await api('/api/contact', { json: { ...d, privacy: !!d.privacy } });
      f.reset(); msg(f, '¡Gracias! Hemos recibido tu idea y te responderemos lo antes posible.', true);
    } catch (err) { msg(f, err.message); }
    busy(f, false);
  });

  // ---------- Entrar / registrarse ----------
  const authCard = $('.auth-card');
  if (authCard) {
    const params = new URLSearchParams(location.search);
    const next = params.get('next') && params.get('next').startsWith('/') ? params.get('next') : '/cuenta/';
    const select = tabs($('.tabs', authCard));
    if (params.get('registro') || location.hash === '#registro') select('register');
    ready.then((u) => { if (u) location.replace(next); });
    $('form[data-form=login]').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
      busy(f, true);
      try { await api('/api/auth/login', { json: formData(f) }); location.href = next; }
      catch (err) { msg(f, err.message); busy(f, false); }
    });
    $('form[data-form=register]').addEventListener('submit', async (e) => {
      e.preventDefault(); const f = e.target; if (!f.reportValidity()) return;
      const d = formData(f); busy(f, true);
      try { await api('/api/auth/register', { json: { ...d, privacy: !!d.privacy } }); location.href = next === '/cuenta/' ? '/cuenta/#nueva' : next; }
      catch (err) { msg(f, err.message); busy(f, false); }
    });
  }

  $$('[data-logout]').forEach((b) => b.addEventListener('click', async () => { await api('/api/auth/logout', { json: {} }).catch(() => {}); location.href = '/'; }));

  // ---------- Área de cliente ----------
  const dash = $('[data-require]');
  if (dash) {
    ready.then((u) => {
      if (!u) { location.replace('/entrar/?next=' + encodeURIComponent(location.pathname + location.search + location.hash)); return; }
      if (dash.dataset.require === 'admin' && u.role !== 'admin') { location.replace('/cuenta/'); return; }
      dash.dataset.require === 'admin' ? initAdmin() : initAccount(u);
    });
  }

  function progress(status) {
    if (status === 'cancelada') return '';
    const n = FLOW.indexOf(status);
    return `<div class="progress" title="${esc(STATUS[status])}">${FLOW.map((_, i) => `<span class="${i <= n ? 'on' : ''}"></span>`).join('')}</div>`;
  }

  function reqCard(r, admin) {
    return `<article class="req" data-id="${r.id}">
      <div class="req-top"><h3>${esc(r.service)}${r.artist ? ' · ' + esc(r.artist) : ''}${admin ? ' — ' + esc(r.name) : ''}</h3><span class="badge ${r.status}">${STATUS[r.status] || r.status}</span></div>
      ${progress(r.status)}
      <p class="meta">Solicitud #${r.id} · ${fmtDate(r.created_at)}${r.zone ? ' · Zona: ' + esc(r.zone) : ''}${r.size ? ' · Tamaño: ' + esc(r.size) : ''}</p>
      ${admin ? `<p class="meta">${r.phone ? `<a href="tel:${esc(r.phone)}">${esc(r.phone)}</a> · <a href="https://wa.me/${esc(r.phone.replace(/\D/g, '').replace(/^(?=[67])/, '34'))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${r.email ? ` · <a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ''}${r.user_id ? '' : ' · (formulario web, sin cuenta)'}</p>` : ''}
      <p class="idea">${esc(r.idea)}</p>
      ${r.availability ? `<p class="meta">Disponibilidad: ${esc(r.availability)}</p>` : ''}
      ${r.images?.length ? `<div class="thumbs">${r.images.map((u) => `<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="Referencia" loading="lazy"></a>`).join('')}</div>` : ''}
      ${(r.studio_note || r.price || r.appointment) ? `<div class="studio">${r.appointment ? `<p><strong>Cita:</strong> ${esc(r.appointment)}</p>` : ''}${r.price ? `<p><strong>Presupuesto:</strong> ${esc(r.price)}</p>` : ''}${r.studio_note ? `<p><strong>Mensaje del estudio:</strong> ${esc(r.studio_note)}</p>` : ''}</div>` : ''}
      ${admin ? adminEditor(r) : (['nueva', 'revision', 'presupuesto'].includes(r.status) ? `<p><button class="btn btn-line btn-sm" type="button" data-cancel="${r.id}">Cancelar solicitud</button></p>` : '')}
    </article>`;
  }

  async function loadRequests() {
    const box = $('[data-requests]');
    try {
      const { requests } = await api('/api/requests');
      box.innerHTML = requests.length ? requests.map((r) => reqCard(r)).join('')
        : `<div class="empty"><h3>Aún no tienes solicitudes</h3><p class="muted">Cuéntanos tu idea y te asignaremos al especialista adecuado.</p><button class="btn btn-gold" type="button" data-goto="nueva">Nueva solicitud</button></div>`;
    } catch (err) { box.innerHTML = `<p class="form-msg err">${esc(err.message)}</p>`; }
  }

  async function loadFavorites() {
    const box = $('[data-favorites]');
    try {
      const { favorites } = await api('/api/favorites');
      box.innerHTML = favorites.length ? favorites.map((f) => `<figure class="g-item"><a href="${esc(f.image)}" data-lightbox="favs"><img src="${esc(f.image.replace('/img/full/', '/img/thumb/').replace('=w2000', '=w700'))}" alt="" loading="lazy"></a><button class="fav on" type="button" data-fav="${esc(f.image)}" aria-label="Quitar de mis diseños">${$('.fav svg')?.outerHTML || '♥'}</button></figure>`).join('')
        : '<div class="empty"><p class="muted">Todavía no has guardado diseños. Explora las galerías de <a href="/tatuajes/">tatuajes</a>, <a href="/piercing/">piercing</a> o del <a href="/equipo/">equipo</a>.</p></div>';
    } catch (err) { box.innerHTML = `<p class="form-msg err">${esc(err.message)}</p>`; }
  }

  function initAccount(u) {
    $('[data-user-name]').textContent = u.name.split(' ')[0];
    if (u.role === 'admin') $('[data-admin-only]').hidden = false;
    const select = tabs($('.dash-tabs'), (t) => { if (t === 'solicitudes') loadRequests(); if (t === 'favoritos') loadFavorites(); });
    const start = location.hash.slice(1);
    select(['nueva', 'favoritos', 'perfil'].includes(start) ? start : 'solicitudes');
    document.addEventListener('click', (e) => { const g = e.target.closest('[data-goto]'); if (g) select(g.dataset.goto, true); });

    // Prefijar servicio / artista desde los botones de la web
    const p = new URLSearchParams(location.search);
    const rf = $('form[data-form=request]');
    if (p.get('servicio')) rf.service.value = p.get('servicio');
    if (p.get('artista')) rf.artist.value = p.get('artista');
    if (u.phone) rf.phone.value = u.phone;

    // Subida de fotos de referencia
    const keys = [];
    const list = $('[data-upload-list]');
    $('[data-upload]').addEventListener('change', async (e) => {
      for (const file of [...e.target.files]) {
        if (keys.length >= 5) { msg(rf, 'Máximo 5 fotos por solicitud.'); break; }
        const im = document.createElement('img'); im.className = 'uploading'; im.src = URL.createObjectURL(file); list.append(im);
        try {
          const d = await api('/api/uploads', { body: file, type: file.type || 'image/jpeg' });
          keys.push(d.key); im.classList.remove('uploading');
        } catch (err) { im.remove(); msg(rf, err.message); }
      }
      e.target.value = '';
    });

    rf.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!rf.reportValidity()) return;
      busy(rf, true);
      try {
        await api('/api/requests', { json: { ...formData(rf), images: keys } });
        rf.reset(); keys.length = 0; list.innerHTML = '';
        if (u.phone) rf.phone.value = u.phone;
        msg(rf, '¡Solicitud enviada! Te responderemos pronto.', true);
        setTimeout(() => select('solicitudes', true), 900);
      } catch (err) { msg(rf, err.message); }
      busy(rf, false);
    });

    $('[data-requests]').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-cancel]');
      if (!b || !confirm('¿Seguro que quieres cancelar esta solicitud?')) return;
      try { await api(`/api/requests/${b.dataset.cancel}/cancel`, { json: {} }); loadRequests(); } catch (err) { alert(err.message); }
    });

    const pf = $('form[data-form=profile]');
    pf.name.value = u.name; pf.phone.value = u.phone || ''; pf.email.value = u.email;
    pf.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!pf.reportValidity()) return; busy(pf, true);
      try { await api('/api/auth/profile', { json: formData(pf) }); msg(pf, 'Datos guardados.', true); $('[data-user-name]').textContent = pf.name.value.split(' ')[0]; }
      catch (err) { msg(pf, err.message); }
      busy(pf, false);
    });
    const pw = $('form[data-form=password]');
    pw.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!pw.reportValidity()) return; busy(pw, true);
      try { await api('/api/auth/password', { json: formData(pw) }); pw.reset(); msg(pw, 'Contraseña cambiada.', true); }
      catch (err) { msg(pw, err.message); }
      busy(pw, false);
    });
  }

  // ---------- Panel del estudio ----------
  function adminEditor(r) {
    return `<details><summary>Responder / cambiar estado</summary>
      <form class="form" data-admin-edit="${r.id}">
        <div class="row"><label class="field"><span>Estado</span><select name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === r.status ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field"><span>Fecha y hora de la cita</span><input name="appointment" value="${esc(r.appointment || '')}" placeholder="Ej.: martes 12 dic, 17:00 con Miguel"></label></div>
        <label class="field"><span>Presupuesto</span><input name="price" value="${esc(r.price || '')}" placeholder="Ej.: 120 € (señal 30 €)"></label>
        <label class="field"><span>Mensaje para el cliente</span><textarea name="studio_note" rows="3">${esc(r.studio_note || '')}</textarea></label>
        <button class="btn btn-gold btn-sm" type="submit">Guardar</button><p class="form-msg" role="status"></p>
      </form></details>`;
  }

  function initAdmin() {
    let current = '';
    const box = $('[data-admin-requests]');
    async function load() {
      try {
        const { requests, counts } = await api('/api/admin/requests' + (current ? '?status=' + current : ''));
        const total = Object.values(counts).reduce((a, b) => a + b, 0);
        $('[data-status-filter]').innerHTML = `<button class="chip ${current ? '' : 'on'}" data-status="">Todas (${total})</button>` +
          Object.entries(STATUS).map(([k, v]) => `<button class="chip ${current === k ? 'on' : ''}" data-status="${k}">${v} (${counts[k] || 0})</button>`).join('');
        box.innerHTML = requests.length ? requests.map((r) => reqCard(r, true)).join('') : '<div class="empty"><p class="muted">No hay solicitudes en este estado.</p></div>';
      } catch (err) { box.innerHTML = `<p class="form-msg err">${esc(err.message)}</p>`; }
    }
    async function loadUsers() {
      const { users } = await api('/api/admin/users');
      $('[data-admin-users] tbody').innerHTML = users.map((u) => `<tr><td>${esc(u.name)}${u.role === 'admin' ? ' <span class="badge">admin</span>' : ''}</td><td><a href="mailto:${esc(u.email)}">${esc(u.email)}</a></td><td>${u.phone ? `<a href="tel:${esc(u.phone)}">${esc(u.phone)}</a>` : '—'}</td><td>${u.requests}</td><td>${fmtDate(u.created_at)}</td></tr>`).join('');
    }
    tabs($('.dash-tabs'), (t) => (t === 'a-clientes' ? loadUsers() : load()));
    $('[data-status-filter]').addEventListener('click', (e) => { const b = e.target.closest('[data-status]'); if (b) { current = b.dataset.status; load(); } });
    box.addEventListener('submit', async (e) => {
      const f = e.target.closest('[data-admin-edit]'); if (!f) return;
      e.preventDefault(); busy(f, true);
      try { await api('/api/admin/requests/' + f.dataset.adminEdit, { json: formData(f) }); msg(f, 'Guardado. El cliente lo verá en su cuenta.', true); setTimeout(load, 900); }
      catch (err) { msg(f, err.message); busy(f, false); }
    });
    load();
  }
})();
