/* Minimal vanilla JS for local test flow: admin -> BESCOM request -> KPTCL provide */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
  };
  const badge = (kind, label, ico) =>
    `<span class="badge badge--${kind}">${svg(I[ico])} ${esc(label)}</span>`;
  const stateCard = (title, text, ico) =>
    `<div class="state-card"><div class="state-card__icon">${svg(I[ico])}</div><h3 class="state-card__title">${esc(title)}</h3><p class="state-card__text">${esc(text)}</p></div>`;
  const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const put = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

  // Submit via fetch + replace so reload/back never triggers "Confirm Form Resubmission".
  document.addEventListener('submit', async e => {
    const form = e.target;
    if (!form.action.startsWith(location.origin + '/api/')) return;
    e.preventDefault();
    const res = await fetch(form.action, {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
      cache: 'no-store',
    });
    if (res.ok) location.replace(location.pathname);
  });

  const editBtn = (href, label) =>
    `<div class="lc-card__foot"><a class="btn btn--secondary" href="${href}">${svg(I.edit)} Edit ${label}</a></div>`;

  const editText = (label, name, val) =>
    `<label class="field"><span class="field__label">${label}</span>` +
    `<input class="input" name="${name}" value="${esc(val)}" required></label>`;
  const editSelect = (label, name, opts, val) =>
    `<label class="field"><span class="field__label">${label}</span><div class="select-wrap">` +
    `<select class="input" name="${name}" required>` +
    opts.map(v => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(v)}</option>`).join('') +
    `</select>${svg(I.chevron)}</div></label>`;
  const editModal = (id, title, ico, action, idx, fields) =>
    `<div class="modal" id="${id}" role="dialog" aria-modal="true" aria-labelledby="t-${id}">` +
    `<div class="modal__dialog"><div class="modal__icon">${svg(I[ico])}</div>` +
    `<h2 class="modal__title" id="t-${id}">${title}</h2>` +
    `<form class="form-stack" action="${action}" method="post"><input type="hidden" name="index" value="${idx}">` +
    fields.join('') +
    `<div class="form-actions"><a class="btn btn--secondary" href="#">Cancel</a>` +
    `<button class="btn btn--primary" type="submit">Save changes</button></div></form></div></div>`;

  const opCard = (o, i) =>
    `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(o.name)}</div>` +
    `<div class="lc-card__req">User ID: ${esc(o.userid)}</div></div>` +
    `${badge(o.panel === 'BESCOM' ? 'active' : 'lc-pending', o.panel, o.panel === 'BESCOM' ? 'shield' : 'clock')}</div>` +
    `<div class="detail-grid"><div class="detail detail--full"><div class="detail__label">Station code</div>` +
    `<div class="detail__value">${esc(o.station)}</div></div></div>` +
    `${editBtn(`#edit-op-${i}`, 'operator')}</article>`;

  const fdKind = s => ({'Charged': ['charged', 'Charged', 'bolt'],
                        'To be charged': ['to-charge', 'To be charged', 'alert'],
                        'LC pending': ['lc-pending', 'LC pending', 'clock']}[s] || ['neutral', s, 'bolt']);
  const fdCard = (f, i) => {
    const [k, l, iko] = fdKind(f.state);
    return `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(f.name)}</div>` +
      `<div class="lc-card__req">${esc(f.panel)}</div></div>${badge(k, l, iko)}</div>` +
      `<div class="detail-grid"><div class="detail detail--full"><div class="detail__label">Station code</div>` +
      `<div class="detail__value">${esc(f.station)}</div></div></div>` +
      `${editBtn(`#edit-fd-${i}`, 'feeder')}</article>`;
  };

  const reqCard = (r, footer = '') =>
    `<article class="lc-card"><div class="lc-card__head"><div><div class="lc-card__id">${esc(r.id)}</div>` +
    `<div class="lc-card__req">${esc(r.type)} · Requested by ${esc(r.operator)}</div></div>` +
    `${r.status === 'Provided' ? badge('closed', 'Provided', 'check') : badge('to-charge', 'Awaiting KPTCL', 'alert')}</div>` +
    `<div class="detail-grid"><div class="detail detail--full"><div class="detail__label">Feeder</div>` +
    `<div class="detail__value">${esc(r.feeder)}</div></div>` +
    `<div class="detail"><div class="detail__label">Station</div><div class="detail__value">${esc(r.station)}</div></div>` +
    `<div class="detail"><div class="detail__label">Requested</div><div class="detail__value">${esc(r.requested)}</div></div>` +
    (r.provided ? `<div class="detail detail--full"><div class="detail__label">Provided</div><div class="detail__value">${esc(r.provided)}</div></div>` : '') +
    `</div>${footer ? `<div class="lc-card__foot">${footer}</div>` : ''}</article>`;

  const fillSelect = (id, items) => {
    const el = document.getElementById(id);
    if (!el) return;
    items.forEach(v => {
      const o = document.createElement('option');
      o.value = v; o.textContent = v;
      el.appendChild(o);
    });
  };

  (async () => {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) return;
    const s = await res.json();
    const page = document.body.dataset.page;

    if (page === 'admin') {
      set('op-count', s.operators.length);
      set('fd-count', s.feeders.length);
      set('tab-op-label', `Operators (${s.operators.length})`);
      set('tab-fd-label', `Feeders (${s.feeders.length})`);
      put('admin-op-list', s.operators.length ? s.operators.map(opCard).join('')
        : stateCard('No operators added yet', 'Add shift operator names using the form above.', 'user'));
      put('admin-fd-list', s.feeders.length ? s.feeders.map(fdCard).join('')
        : stateCard('No feeders added yet', 'Add feeders using the form above.', 'bolt'));
      put('admin-modals',
        s.operators.map((o, i) => editModal(`edit-op-${i}`, 'Edit Shift Operator', 'user', '/api/operators', i, [
          editText('Full name', 'opname', o.name),
          editText('User ID', 'opid', o.userid),
          editSelect('Panel', 'oppanel', ['BESCOM', 'KPTCL'], o.panel),
          editText('Station code', 'opstation', o.station),
        ])).join('') +
        s.feeders.map((f, i) => editModal(`edit-fd-${i}`, 'Edit Feeder', 'bolt', '/api/feeders', i, [
          editText('Feeder name', 'fdname', f.name),
          editText('Station code', 'fdstation', f.station),
          editSelect('Panel', 'fdpanel', ['BESCOM', 'KPTCL'], f.panel),
          editSelect('Feeder state', 'fdstate', ['Charged', 'To be charged', 'LC pending'], f.state),
        ])).join(''));
    }

    if (page === 'bescom-request') {
      fillSelect('f-feeder', s.feeders.map(f => f.name));
      fillSelect('f-operator', s.operators.map(o => o.name));
      const wait = s.requests.filter(r => r.status === 'Awaiting KPTCL');
      const done = s.requests.filter(r => r.status === 'Provided');
      set('bes-awaiting-label', `Awaiting KPTCL (${wait.length})`);
      set('bes-provided-label', `Provided (${done.length})`);
      set('bes-awaiting-count', `${wait.length} requests · Last 30 days`);
      set('bes-provided-count', `${done.length} requests · Last 30 days`);
      put('bes-awaiting-list', wait.length
        ? `<div class="lc-list">${wait.map(r => reqCard(r)).join('')}</div>`
        : stateCard('No requests awaiting KPTCL', 'Send an LC / LT request using the form above.', 'bolt'));
      put('bes-provided-list', done.length
        ? `<div class="lc-list">${done.map(r => reqCard(r, `<a class="link-action" href="workflow-timeline.html">View workflow timeline${svg(I.arrow)}</a>`)).join('')}</div>`
        : stateCard('No requests provided yet', 'LC / LT requests provided by KPTCL will appear here.', 'check'));
    }

    if (page === 'kptcl-provide') {
      const wait = s.requests.filter(r => r.status === 'Awaiting KPTCL');
      const done = s.requests.filter(r => r.status === 'Provided');
      set('kpt-awaiting-label', `Awaiting KPTCL (${wait.length})`);
      set('kpt-provided-label', `Provided (${done.length})`);
      set('kpt-awaiting-count', `${wait.length} requests · Last 30 days`);
      set('kpt-provided-count', `${done.length} requests · Last 30 days`);
      put('kpt-awaiting-list', wait.length
        ? `<div class="lc-list">${wait.map(r => reqCard(r,
            `<a class="btn btn--primary" href="#provide-${esc(r.id)}">${svg(I.check)} Provide LC / LT</a>`)).join('')}</div>`
        : stateCard('No pending requests', 'BESCOM LC / LT requests awaiting KPTCL will appear here.', 'check'));
      put('kpt-provided-list', done.length
        ? `<div class="lc-list">${done.map(r => reqCard(r, `<a class="link-action" href="workflow-timeline.html">View workflow timeline${svg(I.arrow)}</a>`)).join('')}</div>`
        : stateCard('No requests provided yet', 'Provided LC / LT requests will appear here.', 'check'));
      put('kpt-modals', wait.map(r =>
        `<div class="modal" id="provide-${esc(r.id)}" role="dialog" aria-modal="true">` +
        `<div class="modal__dialog"><div class="modal__icon">${svg(I.bolt)}</div>` +
        `<h2 class="modal__title">Provide LC / LT</h2>` +
        `<p class="modal__text">Provide ${esc(r.type)} for ${esc(r.id)} · ${esc(r.feeder)} to BESCOM?</p>` +
        `<form action="/api/provide" method="post"><input type="hidden" name="id" value="${esc(r.id)}">` +
        `<div class="modal__actions"><a class="btn btn--secondary" href="#">Cancel</a>` +
        `<button class="btn btn--primary" type="submit">Confirm provide</button></div></form></div></div>`).join(''));
    }
  })();
})();
