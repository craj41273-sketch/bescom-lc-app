// Live state for the LC demo, backed by the Neon Function API.
const API = 'https://br-small-paper-bihavrnk-lcapi.compute.c-5.ap-southeast-1.aws.neon.tech';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const set = (id, text) => { const el = $(id); if (el) el.textContent = String(text); };

const P = {
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
};
const ico = (n, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const badge = (kind, label, i) => `<span class="badge badge--${kind}">${ico(i || 'check', 2.5)} ${esc(label)}</span>`;
const detail = (label, val, full = false) =>
  `<div class="detail${full ? ' detail--full' : ''}"><div class="detail__label">${label}</div><div class="detail__value">${esc(val)}</div></div>`;
const empty = (title, text) =>
  `<div class="state-card"><div class="state-card__icon">${ico('shield')}</div><h3 class="state-card__title">${title}</h3><p class="state-card__text">${text}</p></div>`;
const scope = (n, label) => `${n} ${label} · Last 30 days`;

const selectOpts = (items, current) =>
  items.map(v => `<option value="${esc(v)}"${v === current ? ' selected' : ''}>${esc(v)}</option>`).join('');
const selectField = (label, name, items, current) =>
  `<label class="field"><span class="field__label">${label}</span><span class="select-wrap"><select class="input" name="${name}" required>${selectOpts(items, current)}</select>${ico('chevron')}</span></label>`;
const inputField = (label, name, value) =>
  `<label class="field"><span class="field__label">${label}</span><input class="input" type="text" name="${name}" value="${esc(value)}" required></label>`;
const modal = (id, title, fields, path, rowId) =>
  `<div class="modal" id="${id}" role="dialog" aria-modal="true" aria-labelledby="t-${id}"><div class="modal__dialog">` +
  `<div class="modal__icon">${ico('edit')}</div><h2 class="modal__title" id="t-${id}">${title}</h2>` +
  `<form action="#${id}" method="get" data-api="${path}"><div class="form-stack">` +
  `<input type="hidden" name="id" value="${rowId}">${fields}` +
  `<div class="form-actions"><a class="btn btn--secondary" href="#">Cancel</a>` +
  `<button class="btn btn--primary" type="submit">${ico('check')} Save changes</button></div></div></form></div></div>`;

const FEED_STATES = ['Charged', 'To be charged', 'LC pending'];
const PANELS = ['BESCOM', 'KPTCL'];
const FD_KIND = {
  'Charged': ['charged', 'Charged', 'bolt'],
  'To be charged': ['to-charge', 'To be charged', 'alert'],
  'LC pending': ['lc-pending', 'LC pending', 'clock'],
};

function renderAdmin(s) {
  set('op-count', s.operators.length);
  set('fd-count', s.feeders.length);
  set('tab-op-label', `Operators (${s.operators.length})`);
  set('tab-fd-label', `Feeders (${s.feeders.length})`);

  $('admin-op-list').innerHTML = s.operators.map(o =>
    `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(o.name)}</div>` +
    `<div class="lc-card__req">User ID: ${esc(o.userid)}</div></div>` +
    `${badge(o.panel === 'BESCOM' ? 'active' : 'lc-pending', o.panel, 'shield')}</div>` +
    `<div class="detail-grid">${detail('Station code', o.station, true)}</div>` +
    `<div class="lc-card__foot"><a class="btn btn--secondary" href="#live-edit-op-${o.id}">${ico('edit')} Edit operator</a></div></article>`
  ).join('') || empty('No operators', 'Add a shift operator above.');

  $('admin-fd-list').innerHTML = s.feeders.map(f => {
    const [k, l, i] = FD_KIND[f.state] || ['neutral', f.state, 'doc'];
    return `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(f.name)}</div>` +
      `<div class="lc-card__req">${esc(f.panel)}</div></div>${badge(k, l, i)}</div>` +
      `<div class="detail-grid">${detail('Station code', f.station, true)}</div>` +
      `<div class="lc-card__foot"><a class="btn btn--secondary" href="#live-edit-fd-${f.id}">${ico('edit')} Edit feeder</a></div></article>`;
  }).join('') || empty('No feeders', 'Add a feeder above.');

  $('admin-modals').innerHTML =
    s.operators.map(o => modal(`live-edit-op-${o.id}`, `Edit Shift Operator · ${esc(o.name)}`,
      inputField('Full name', 'opname', o.name) + inputField('User ID', 'opid', o.userid) +
      selectField('Panel', 'oppanel', PANELS, o.panel) + inputField('Station code', 'opstation', o.station),
      '/operators', o.id)).join('') +
    s.feeders.map(f => modal(`live-edit-fd-${f.id}`, `Edit Feeder · ${esc(f.name)}`,
      inputField('Feeder name', 'fdname', f.name) + inputField('Station code', 'fdstation', f.station) +
      selectField('Panel', 'fdpanel', PANELS, f.panel) +
      selectField('Feeder state', 'fdstate', FEED_STATES, f.state),
      '/feeders', f.id)).join('');
}

function reqCard(r, provided) {
  const foot = provided && r.provided ? `<div class="lc-card__foot"><a class="link-action" href="workflow-timeline.html">View workflow timeline${ico('chevron')}</a></div>` : '';
  return `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(r.id)}</div>` +
    `<div class="lc-card__req">${esc(r.type)} · Requested by ${esc(r.operator)}</div></div>` +
    `${badge(provided ? 'closed' : 'to-charge', provided ? 'Provided' : 'Awaiting KPTCL', provided ? 'check' : 'alert')}</div>` +
    `<div class="detail-grid">${detail('Feeder', r.feeder, true)}${detail('Station', r.station)}${detail('Requested', r.requested)}` +
    (provided && r.provided ? detail('Provided', r.provided) : '') + `</div>${foot}</article>`;
}

function provideCard(r) {
  const id = esc(r.id);
  return `<article class="lc-card"><span class="provide-target" id="provided-${id}"></span>` +
    `<div class="lc-card__head"><div><div class="lc-card__id">${id}</div>` +
    `<div class="lc-card__req">${esc(r.type)} · Requested by ${esc(r.operator)}</div></div>` +
    `${badge('to-charge', 'Awaiting KPTCL', 'alert')}` +
    `<span class="badge badge--closed provided-only">${ico('check', 2.5)} Provided</span></div>` +
    `<div class="detail-grid">${detail('Feeder', r.feeder, true)}${detail('Station', r.station)}${detail('Requested', r.requested)}</div>` +
    `<div class="lc-card__foot"><a class="btn btn--primary provide-only" href="#confirm-${id}">${ico('check')} Provide LC / LT</a>` +
    `<span class="provided-only provided-note">Provided on this device</span></div></article>`;
}

function renderRequests(s) {
  const awaiting = s.requests.filter(r => r.status !== 'Provided');
  const provided = s.requests.filter(r => r.status === 'Provided');

  if ($('bes-awaiting')) {
    $('bes-awaiting').innerHTML = awaiting.map(r => reqCard(r, false)).join('') || empty('No pending requests', 'Nothing awaiting KPTCL.');
    $('bes-provided').innerHTML = provided.map(r => reqCard(r, true)).join('') || empty('No provided requests', 'Nothing provided yet.');
    set('bes-awaiting-label', `Awaiting KPTCL (${awaiting.length})`);
    set('bes-provided-label', `Provided (${provided.length})`);
    set('bes-awaiting-scope', scope(awaiting.length, 'requests'));
    set('bes-provided-scope', scope(provided.length, 'requests'));
  }

  if ($('kpt-awaiting')) {
    $('kpt-awaiting').innerHTML = awaiting.map(provideCard).join('') || empty('No pending requests', 'Nothing awaiting KPTCL.');
    $('kpt-provided').innerHTML = provided.map(r => reqCard(r, true)).join('') || empty('No provided requests', 'Nothing provided yet.');
    set('kpt-awaiting-label', `Awaiting KPTCL (${awaiting.length})`);
    set('kpt-provided-label', `Provided (${provided.length})`);
    set('kpt-awaiting-scope', scope(awaiting.length, 'requests'));
    set('kpt-provided-scope', scope(provided.length, 'requests'));
    $('kpt-modals').innerHTML = awaiting.map(r =>
      `<div class="modal" id="confirm-${esc(r.id)}" role="dialog" aria-modal="true" aria-labelledby="t-c-${esc(r.id)}">` +
      `<div class="modal__dialog"><div class="modal__icon">${ico('alert')}</div>` +
      `<h2 class="modal__title" id="t-c-${esc(r.id)}">Confirm provide</h2>` +
      `<p class="modal__text">Provide ${esc(r.type)} for ${esc(r.id)} · ${esc(r.feeder)}? Saved in Neon and visible to BESCOM.</p>` +
      `<div class="modal__actions"><a class="btn btn--secondary" href="#">Cancel</a>` +
      `<a class="btn btn--primary" href="#provided-${esc(r.id)}" data-provide="${esc(r.id)}">Confirm provide</a></div></div></div>`
    ).join('');
  }

  set('home-requests', s.requests.length);
  set('home-active', awaiting.length);
  set('home-closed', provided.length);
}

function fillSelect(id, items) {
  const el = $(id);
  if (el) el.innerHTML = '<option value="">Select...</option>' + items.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
}

async function post(path, form) {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(new FormData(form)).toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  location.replace(location.pathname);
}

document.addEventListener('submit', e => {
  const form = e.target;
  const path = form.dataset.api;
  if (!path) return;
  e.preventDefault();
  post(path, form).catch(err => alert(err.message));
});

document.addEventListener('click', e => {
  const a = e.target.closest('a[data-provide]');
  if (!a) return;
  e.preventDefault();
  fetch(API + '/provide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ id: a.dataset.provide }).toString(),
  }).then(res => res.json().then(d => ({ res, d })))
    .then(({ res, d }) => { if (!res.ok) throw new Error(d.error || 'Provide failed'); location.replace(location.pathname); })
    .catch(err => alert(err.message));
});

(async () => {
  try {
    const res = await fetch(API + '/state', { cache: 'no-store' });
    if (!res.ok) return;
    const s = await res.json();
    if ($('admin-op-list')) renderAdmin(s);
    renderRequests(s);
    fillSelect('req-feeder', s.feeders.map(f => f.name));
    fillSelect('req-by', s.operators.map(o => o.name));
  } catch { /* static HTML fallback stays visible */ }
})();
