/* INKLAB · editor de textos para el administrador (solo se carga con sesión de administrador) */
(() => {
  'use strict';
  const norm = (s) => s.replace(/[\s ]+/g, ' ').trim();
  const SKIP = 'script,style,noscript,textarea,svg,select,option,iframe,#ie-bar,#ie-list,.cmplz-cookiebanner,#cmplz-manage-consent';
  let editing = false;
  const spans = [];

  const css = document.createElement('style');
  css.textContent = `
  #ie-bar{position:fixed;left:12px;bottom:12px;z-index:2147483647;display:flex;flex-wrap:wrap;gap:6px;align-items:center;max-width:calc(100vw - 24px);
    background:#111;color:#fff;padding:8px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.4);font:600 13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  #ie-bar button{font:inherit;border:0;border-radius:7px;padding:9px 12px;cursor:pointer;background:#2a2a2a;color:#fff}
  #ie-bar button.main{background:#b89b5e;color:#000}#ie-bar button:disabled{opacity:.5;cursor:default}
  #ie-bar label{display:flex;gap:5px;align-items:center;padding:0 6px;font-weight:500}#ie-bar .msg{padding:0 6px;color:#b89b5e}
  .ie-t{outline:1px dashed rgba(184,155,94,.9);outline-offset:2px;cursor:text;border-radius:2px}
  .ie-t:hover,.ie-t:focus{outline:2px solid #b89b5e;background:rgba(184,155,94,.15)}.ie-t.ie-changed{background:rgba(184,155,94,.35)}
  #ie-list{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.6);display:grid;place-items:center;padding:16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  #ie-list>div{background:#fff;color:#111;max-width:720px;width:100%;max-height:85vh;overflow:auto;border-radius:10px;padding:20px}
  #ie-list h2{margin:0 0 12px;font-size:18px}#ie-list .row{border-top:1px solid #eee;padding:10px 0;display:grid;gap:4px}
  #ie-list .o{color:#888;text-decoration:line-through}#ie-list .p{font-size:12px;color:#b89b5e}
  #ie-list button{font:inherit;border:0;border-radius:6px;padding:7px 10px;cursor:pointer;background:#eee;justify-self:start}#ie-list .close{float:right;background:#111;color:#fff}`;
  document.head.append(css);

  const bar = document.createElement('div');
  bar.id = 'ie-bar';
  bar.innerHTML = `<button type="button" class="main" data-a="toggle">✏️ Editar textos</button>
    <button type="button" data-a="save" disabled>Guardar</button>
    <label title="Útil para textos del menú o del pie, que se repiten en todas las páginas"><input type="checkbox" data-a="all"> en todas las páginas</label>
    <button type="button" data-a="list">Cambios</button><button type="button" data-a="out">Salir</button><span class="msg"></span>`;
  document.body.append(bar);
  const $ = (a) => bar.querySelector(`[data-a="${a}"]`);
  const msg = (t) => { bar.querySelector('.msg').textContent = t; };

  function textNodes() {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (!norm(n.nodeValue) || n.parentElement?.closest(SKIP) || n.parentElement?.closest('.ie-t')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    });
    while (w.nextNode()) out.push(w.currentNode);
    return out;
  }

  function changed() { return spans.filter((s) => norm(s.textContent) !== s.dataset.o); }
  function refresh() { const n = changed().length; $('save').disabled = !n; $('save').textContent = n ? `Guardar (${n})` : 'Guardar'; }

  // Mientras se edita, los enlaces y botones de la página no navegan
  const block = (e) => { if (editing && e.target.closest('a, button:not(#ie-bar button), [role=button]') && !e.target.closest('#ie-bar, .cmplz-cookiebanner, #cmplz-manage-consent')) { e.preventDefault(); e.stopPropagation(); } };
  document.addEventListener('click', block, true);

  function start() {
    editing = true;
    for (const n of textNodes()) {
      const s = document.createElement('span');
      s.className = 'ie-t';
      s.contentEditable = 'true';
      s.spellcheck = true;
      s.dataset.o = norm(n.nodeValue);
      n.parentNode.insertBefore(s, n);
      s.append(n);
      spans.push(s);
    }
    $('toggle').textContent = '✖ Terminar edición';
    msg('Haz clic en un texto para cambiarlo');
  }
  function stop() {
    if (changed().length && !confirm('Tienes cambios sin guardar. ¿Descartarlos?')) return;
    location.reload();
  }

  document.addEventListener('input', (e) => { const s = e.target.closest?.('.ie-t'); if (s) { s.classList.toggle('ie-changed', norm(s.textContent) !== s.dataset.o); refresh(); } });
  document.addEventListener('keydown', (e) => { if (e.target.closest?.('.ie-t') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  document.addEventListener('paste', (e) => { if (!e.target.closest?.('.ie-t')) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' ')); });

  async function api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Error al guardar');
    return d;
  }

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

  async function showList() {
    const { edits } = await api('/api/admin/texts');
    const box = document.createElement('div');
    box.id = 'ie-list';
    const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    box.innerHTML = `<div><button type="button" class="close">Cerrar</button><h2>Cambios de texto (${edits.length})</h2>${edits.length ? edits.map((e) => `
      <div class="row"><span class="p">${e.page === '*' ? 'Todas las páginas' : esc(e.page)}</span><span class="o">${esc(e.original)}</span><span>${esc(e.text)}</span>
      <button type="button" data-del="${e.id}">Deshacer (volver al original)</button></div>`).join('') : '<p>Todavía no has cambiado ningún texto.</p>'}</div>`;
    box.addEventListener('click', async (e) => {
      if (e.target === box || e.target.classList.contains('close')) { box.remove(); return; }
      const id = e.target.dataset.del;
      if (id && confirm('¿Volver al texto original?')) { await api(`/api/admin/texts/${id}/delete`, {}); location.reload(); }
    });
    document.body.append(box);
  }

  bar.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'toggle') editing ? stop() : start();
    if (a === 'save') save();
    if (a === 'list') showList().catch((x) => msg(x.message));
    if (a === 'out') { await fetch('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); location.reload(); }
  });
  window.addEventListener('beforeunload', (e) => { if (editing && changed().length) { e.preventDefault(); e.returnValue = ''; } });
})();
