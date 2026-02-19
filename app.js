/* ============================================================
   RIVAS STAKEHOLDER NETWERK — APP (v2 light mode)
   ============================================================ */

// ── STATE ─────────────────────────────────────────────────
const state = {
  view:    'network',
  period:  'month',          // 'month' | 'year'
  filters: { type: 'all', hcat: 'all', cat: 'all', topic: 'all', person: 'all' },
  search:  '',
  sortCol: 'naam',
  sortDir: 'asc',
  selected: null,
};

// ── HELPERS ───────────────────────────────────────────────
function initials(name) {
  return name.split(' ')
    .filter(w => w.length > 1 && !/^\(/.test(w))
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

function fmt(n, dec = 1) {
  if (typeof n !== 'number') return '—';
  return n.toFixed(dec).replace(/\.0$/, '');
}

function fmtEur(n) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
}

// Hours value based on selected period
function hrsVal(o) {
  const base = o.urenPerMaand || 0;
  return state.period === 'year' ? base * 12 : base;
}

function hrsLabel() {
  return state.period === 'year' ? 'uur/jaar' : 'uur/mnd';
}

// Singular/plural helper
function aanwezigenLabel(n) {
  return n === 1 ? '1 aanwezige' : `${n} aanwezigen`;
}

// ── FILTERED ──────────────────────────────────────────────
function filtered() {
  let list = OVERLEGGEN;
  if (state.filters.type   !== 'all') list = list.filter(o => o.type       === state.filters.type);
  if (state.filters.hcat   !== 'all') list = list.filter(o => o.hoofdcat   === state.filters.hcat);
  if (state.filters.cat    !== 'all') list = list.filter(o => o.categorie   === state.filters.cat);
  if (state.filters.topic  !== 'all') list = list.filter(o => o.onderwerp   === state.filters.topic);
  if (state.filters.person !== 'all') list = list.filter(o => o.aanwezigRivas.includes(state.filters.person));
  if (state.search.trim()) {
    const q = state.search.toLowerCase();
    list = list.filter(o =>
      o.naam.toLowerCase().includes(q) ||
      o.onderwerp.toLowerCase().includes(q) ||
      o.categorie.toLowerCase().includes(q) ||
      o.partijGroep.toLowerCase().includes(q) ||
      o.aanwezigRivas.some(p => p.toLowerCase().includes(q))
    );
  }
  return list;
}

// ── STATS BOX (sidebar) ───────────────────────────────────
function updateStats() {
  const list = filtered();
  document.getElementById('stat-total').textContent = list.length;
  document.getElementById('stat-ext').textContent   = list.filter(o => o.type === 'Extern').length;
  document.getElementById('stat-int').textContent   = list.filter(o => o.type === 'Intern').length;
  const hrs = list.reduce((s, o) => s + hrsVal(o), 0);
  document.getElementById('stat-hours').textContent = fmt(hrs);
  document.getElementById('stat-hours-lbl').textContent = state.period === 'year' ? 'Uur/jaar' : 'Uur/maand';
}

// ── FILTER CHIPS ──────────────────────────────────────────
function buildFilterChips() {
  // Hoofdcategorie chips
  const hc = document.getElementById('filter-hcat');
  hc.innerHTML = `<button class="chip active" data-filter="hcat" data-value="all">Alles</button>`;
  Object.entries(HOOFDCAT_CONFIG).forEach(([key, cfg]) => {
    hc.innerHTML += `<button class="chip" data-filter="hcat" data-value="${key}" data-hcat="${key}">${cfg.icon} ${key}</button>`;
  });

  // Category dropdown
  const catSel = document.getElementById('filter-cat');
  catSel.innerHTML = `<option value="all">Alle categorieën</option>`;
  CATEGORIES.forEach(c => {
    catSel.innerHTML += `<option value="${c}">${c}</option>`;
  });
  catSel.addEventListener('change', () => {
    state.filters.cat = catSel.value;
    refreshTopicChips();
    refresh();
  });

  // Topics
  refreshTopicChips();

  // Persons
  const pc = document.getElementById('filter-person');
  pc.innerHTML = `<button class="chip active" data-filter="person" data-value="all">Alles</button>`;
  PERSONS.forEach(p => {
    pc.innerHTML += `<button class="chip" data-filter="person" data-value="${p}">${initials(p)}</button>`;
  });

  // Wire chip clicks (delegated)
  ['filter-hcat', 'filter-topic', 'filter-person'].forEach(id => {
    document.getElementById(id).addEventListener('click', e => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      const f = btn.dataset.filter;
      state.filters[f] = btn.dataset.value;
      document.querySelectorAll(`#filter-${f === 'hcat' ? 'hcat' : f === 'topic' ? 'topic' : 'person'} .chip`)
        .forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      refresh();
    });
  });

  // Type chips (already in HTML)
  document.getElementById('filter-type').addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    state.filters.type = btn.dataset.value;
    document.querySelectorAll('#filter-type .chip').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    refresh();
  });
}

function refreshTopicChips() {
  const tc = document.getElementById('filter-topic');
  // Topics filtered by selected categorie
  let relevantOverleg = OVERLEGGEN;
  if (state.filters.cat !== 'all') relevantOverleg = relevantOverleg.filter(o => o.categorie === state.filters.cat);
  const topics = [...new Set(relevantOverleg.map(o => o.onderwerp))].sort();

  tc.innerHTML = `<button class="chip active" data-filter="topic" data-value="all">Alles</button>`;
  topics.forEach(t => {
    tc.innerHTML += `<button class="chip" data-filter="topic" data-value="${t}">${t}</button>`;
  });
  // Reset topic filter if no longer relevant
  if (!topics.includes(state.filters.topic)) state.filters.topic = 'all';
}

// ── VIEW SWITCH ───────────────────────────────────────────
function switchView(v) {
  state.view = v;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  document.getElementById(`view-${v}`).classList.add('active');
  refresh();
}

// ── REFRESH ───────────────────────────────────────────────
function refresh() {
  updateStats();
  if (state.view === 'network')   renderNetwork();
  if (state.view === 'table')     renderTable();
  if (state.view === 'persons')   renderPersons();
  if (state.view === 'stats')     renderStats();
  if (state.view === 'insights')  renderInsights();
  if (state.view === 'simulator') renderSimulator();
}

// ── DETAIL PANEL ──────────────────────────────────────────
function openPanel(content) {
  const panel = document.getElementById('detail-panel');
  document.getElementById('panel-content').innerHTML = content;
  panel.classList.remove('hidden');
  requestAnimationFrame(() => panel.classList.add('open'));
  panel.querySelectorAll('[data-open-overleg]').forEach(el => {
    el.addEventListener('click', () => showOverlegPanel(el.dataset.openOverleg));
  });
  panel.querySelectorAll('[data-open-person]').forEach(el => {
    el.addEventListener('click', () => showPersonPanel(el.dataset.openPerson));
  });
}

function closePanel() {
  const panel = document.getElementById('detail-panel');
  panel.classList.remove('open');
  setTimeout(() => panel.classList.add('hidden'), 310);
}

function hcatIcon(hcat) { return (HOOFDCAT_CONFIG[hcat] || {}).icon || '📋'; }
function hcatColor(hcat) { return (HOOFDCAT_CONFIG[hcat] || {}).color || '#1a6bb5'; }

function showOverlegPanel(id) {
  const o = OVERLEGGEN.find(x => x.id === id);
  if (!o) return;
  state.selected = id;

  const related = OVERLEGGEN.filter(x =>
    x.id !== id && (x.onderwerp === o.onderwerp || x.partijGroep === o.partijGroep)
  ).slice(0, 8);

  const hcat = o.hoofdcat || 'Regionale gremia';
  const cfg  = HOOFDCAT_CONFIG[hcat] || {};
  const panelIconClass = hcat === 'Intern' ? 'hcat-intern'
    : hcat === 'Verantwoording verzekeraars' ? 'hcat-verantw'
    : hcat === 'Transformatieplannen'        ? 'hcat-transf'
    : 'hcat-regionaal';

  const personsHTML = o.aanwezigRivas.length
    ? o.aanwezigRivas.map(p => `
        <div class="person-item" data-open-person="${p}">
          <div class="avatar">${initials(p)}</div>
          <span class="person-item-name">${p}</span>
        </div>`).join('')
    : `<div style="color:var(--text-muted);font-size:12px">Geen aanwezigen geregistreerd</div>`;

  const relatedHTML = related.map(r => `
    <div class="related-item" data-open-overleg="${r.id}">
      <div class="related-dot" style="background:${hcatColor(r.hoofdcat)}"></div>
      <span class="related-item-name">${r.naam}</span>
      <span class="related-item-topic">${r.onderwerp}</span>
    </div>`).join('');

  const hrsM = fmt(o.urenPerMaand);
  const hrsJ = fmt(o.urenPerMaand * 12);

  openPanel(`
    <div class="panel-hero">
      <div class="panel-icon ${panelIconClass}">${cfg.icon || '📋'}</div>
      <div>
        <div class="panel-title">${o.naam}</div>
        <div class="panel-sub">${hcat} · ${o.categorie}</div>
      </div>
    </div>

    <div class="panel-meta-grid">
      <div class="meta-item">
        <div class="meta-key">Type</div>
        <div class="meta-val"><span class="badge badge-${o.type.toLowerCase()}">${o.type}</span></div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Zekerheid</div>
        <div class="meta-val"><span class="badge badge-${o.zekerheid.toLowerCase()}">${o.zekerheid}</span></div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Onderwerp</div>
        <div class="meta-val">${o.onderwerp}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Partijgroep</div>
        <div class="meta-val">${o.partijGroep}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Frequentie</div>
        <div class="meta-val">${o.frequentie}× per jaar</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Duur per keer</div>
        <div class="meta-val">${fmt(o.duurUur)} uur</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Uur per maand</div>
        <div class="meta-val" style="color:var(--accent)">${hrsM} uur</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Uur per jaar</div>
        <div class="meta-val" style="color:var(--accent2)">${hrsJ} uur</div>
      </div>
      ${o.regio ? `<div class="meta-item full"><div class="meta-key">Regio</div><div class="meta-val">${o.regio}</div></div>` : ''}
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Aanwezig namens Rivas (${aanwezigenLabel(o.aanwezigRivas.length)})</div>
      <div class="person-list">${personsHTML}</div>
    </div>

    ${related.length ? `
    <div class="panel-section">
      <div class="panel-section-title">Vergelijkbare overleggen (${related.length})</div>
      <div class="related-list">${relatedHTML}</div>
    </div>` : ''}
  `);
}

function showPersonPanel(name) {
  const overleggen = OVERLEGGEN.filter(o => o.aanwezigRivas.includes(name));
  const extCount   = overleggen.filter(o => o.type === 'Extern').length;
  const intCount   = overleggen.filter(o => o.type === 'Intern').length;
  const totalHrsM  = overleggen.reduce((s, o) => s + (o.urenPerMaand || 0), 0);
  const topics     = [...new Set(overleggen.map(o => o.onderwerp))];

  const listHTML = overleggen
    .sort((a, b) => (b.urenPerMaand || 0) - (a.urenPerMaand || 0))
    .map(o => `
    <div class="related-item" data-open-overleg="${o.id}">
      <div class="related-dot" style="background:${hcatColor(o.hoofdcat)}"></div>
      <span class="related-item-name">${o.naam}</span>
      <span class="related-item-topic">${fmt(o.urenPerMaand)} u/mnd</span>
    </div>`).join('');

  openPanel(`
    <div class="panel-hero">
      <div class="panel-icon person">👤</div>
      <div>
        <div class="panel-title">${name}</div>
        <div class="panel-sub">Rivas medewerker</div>
      </div>
    </div>

    <div class="panel-meta-grid">
      <div class="meta-item">
        <div class="meta-key">Overleggen</div>
        <div class="meta-val" style="color:var(--accent)">${overleggen.length}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Uur / maand</div>
        <div class="meta-val" style="color:var(--accent)">${fmt(totalHrsM)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Uur / jaar</div>
        <div class="meta-val" style="color:var(--accent2)">${fmt(totalHrsM * 12)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Extern / Intern</div>
        <div class="meta-val">${extCount} / ${intCount}</div>
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Onderwerpen (${topics.length})</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px">
        ${topics.map(t => `<span class="topic-pill">${t}</span>`).join('')}
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Overleggen (${overleggen.length}) — gesorteerd op uren</div>
      <div class="related-list">${listHTML || '<div style="color:var(--text-muted);font-size:12px">Geen overleggen</div>'}</div>
    </div>
  `);
}

// ── TABLE VIEW ────────────────────────────────────────────
function renderTable() {
  const sortKeyMap = { name: 'naam', hcat: 'hoofdcat', topic: 'onderwerp', freq: 'frequentie', hours: 'urenPerMaand' };
  const list = filtered().slice().sort((a, b) => {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    const key = sortKeyMap[state.sortCol] || 'naam';
    const av = a[key] ?? ''; const bv = b[key] ?? '';
    return (av < bv ? -1 : av > bv ? 1 : 0) * dir;
  });

  document.getElementById('table-count').textContent = `${list.length} overleggen`;

  const maxFreq = Math.max(...OVERLEGGEN.map(x => x.frequentie));
  const tbody = document.getElementById('table-body');
  tbody.innerHTML = list.map(o => {
    const avatars = o.aanwezigRivas.slice(0, 5).map(p =>
      `<div class="avatar" title="${p}" data-open-person="${p}">${initials(p)}</div>`
    ).join('');
    const more = o.aanwezigRivas.length > 5
      ? `<div class="avatar" style="background:var(--bg3);color:var(--text-muted);font-size:9px">+${o.aanwezigRivas.length - 5}</div>` : '';
    const pct = Math.round((o.frequentie / maxFreq) * 100);
    const hcat = o.hoofdcat || 'Regionale gremia';
    const cfg  = HOOFDCAT_CONFIG[hcat] || {};
    const hrs  = hrsVal(o);

    return `
      <tr data-id="${o.id}">
        <td><strong>${o.naam}</strong><br><span style="color:var(--text-muted);font-size:11px">${o.categorie}</span></td>
        <td>
          <span class="badge-hcat" style="background:${cfg.colorLight || '#e8f0fe'};color:${cfg.color || '#1a6bb5'}">
            ${cfg.icon || ''} ${hcat}
          </span>
        </td>
        <td>${o.onderwerp}</td>
        <td>
          <div class="freq-bar-wrap">
            <div class="freq-bar-bg"><div class="freq-bar-fill" style="width:${pct}%"></div></div>
            <span class="freq-val">${o.frequentie}×</span>
          </div>
        </td>
        <td style="color:var(--accent);font-weight:600">${fmt(hrs)} <span style="font-size:10px;color:var(--text-muted)">${hrsLabel()}</span></td>
        <td><div class="avatar-group">${avatars}${more}</div></td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('tr').forEach(row => {
    row.addEventListener('click', () => showOverlegPanel(row.dataset.id));
  });
  tbody.querySelectorAll('.avatar[data-open-person]').forEach(el => {
    el.addEventListener('click', e => { e.stopPropagation(); showPersonPanel(el.dataset.openPerson); });
  });

  document.querySelectorAll('thead th[data-sort]').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    if (th.dataset.sort === state.sortCol)
      th.classList.add(state.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
    th.onclick = () => {
      if (state.sortCol === th.dataset.sort) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortCol = th.dataset.sort; state.sortDir = 'asc'; }
      renderTable();
    };
  });
}

// ── PERSONS VIEW ──────────────────────────────────────────
function renderPersons() {
  const grid = document.getElementById('persons-grid');
  const q = state.search.toLowerCase();
  const persons = PERSONS.filter(p => !q || p.toLowerCase().includes(q));

  grid.innerHTML = persons.map(name => {
    const overleggen = OVERLEGGEN.filter(o => o.aanwezigRivas.includes(name));
    const extCount   = overleggen.filter(o => o.type === 'Extern').length;
    const totalHrs   = overleggen.reduce((s, o) => s + hrsVal(o), 0);
    const topics     = [...new Set(overleggen.map(o => o.onderwerp))].slice(0, 3);
    const extraTopics = [...new Set(overleggen.map(o => o.onderwerp))].length - topics.length;

    return `
      <div class="person-card" data-person="${name}">
        <div class="person-avatar">${initials(name)}</div>
        <div class="person-name">${name}</div>
        <div class="person-stats">
          <div class="person-stat">
            <div class="person-stat-num">${overleggen.length}</div>
            <div class="person-stat-lbl">Overleggen</div>
          </div>
          <div class="person-stat">
            <div class="person-stat-num">${extCount}</div>
            <div class="person-stat-lbl">Extern</div>
          </div>
          <div class="person-stat">
            <div class="person-stat-num">${fmt(totalHrs)}</div>
            <div class="person-stat-lbl">${hrsLabel()}</div>
          </div>
        </div>
        <div class="person-topic-pills">
          ${topics.map(t => `<span class="topic-pill">${t}</span>`).join('')}
          ${extraTopics > 0 ? `<span class="topic-pill">+${extraTopics}</span>` : ''}
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.person-card').forEach(card => {
    card.addEventListener('click', () => showPersonPanel(card.dataset.person));
  });
}

// ── STATS VIEW ────────────────────────────────────────────
function renderStats() {
  const list     = filtered();
  const content  = document.getElementById('stats-content');
  const lbl      = hrsLabel();
  const mul      = state.period === 'year' ? 12 : 1;

  // Update period badge in header
  const pb = document.getElementById('stats-period-label');
  if (pb) pb.textContent = state.period === 'year' ? 'Per jaar' : 'Per maand';

  // ── 1. Samenvatting ─────────────────────────────────────
  const totalHrs = list.reduce((s, o) => s + hrsVal(o), 0);
  const totalOrgHrs = list.reduce((s, o) => s + hrsVal(o) * o.aanwezigRivas.length, 0);
  const avgHrs = list.length ? totalHrs / list.length : 0;

  // ── 2. Uren per hoofdcategorie ───────────────────────────
  const hcatData = Object.keys(HOOFDCAT_CONFIG).map(hcat => ({
    label: hcat,
    icon:  HOOFDCAT_CONFIG[hcat].icon,
    color: HOOFDCAT_CONFIG[hcat].color,
    colorLight: HOOFDCAT_CONFIG[hcat].colorLight,
    hrs:   list.filter(o => o.hoofdcat === hcat).reduce((s, o) => s + hrsVal(o), 0),
    count: list.filter(o => o.hoofdcat === hcat).length,
  })).sort((a, b) => b.hrs - a.hrs);
  const maxHcatHrs = Math.max(...hcatData.map(x => x.hrs), 1);

  // ── 3. Uren per persoon (top 10) ────────────────────────
  const personData = PERSONS.map(name => ({
    name,
    hrs: list.filter(o => o.aanwezigRivas.includes(name)).reduce((s, o) => s + hrsVal(o), 0),
    cnt: list.filter(o => o.aanwezigRivas.includes(name)).length,
  })).sort((a, b) => b.hrs - a.hrs).slice(0, 10);
  const maxPersonHrs = Math.max(...personData.map(x => x.hrs), 1);

  // ── 4. Uren per onderwerp (top 10) ──────────────────────
  const topicData = TOPICS.map(t => ({
    label: t,
    hrs:   list.filter(o => o.onderwerp === t).reduce((s, o) => s + hrsVal(o), 0),
    count: list.filter(o => o.onderwerp === t).length,
  })).sort((a, b) => b.hrs - a.hrs).slice(0, 10);
  const maxTopicHrs = Math.max(...topicData.map(x => x.hrs), 1);

  // ── 5. Pareto analyse ───────────────────────────────────
  const sorted    = list.slice().sort((a, b) => hrsVal(b) - hrsVal(a));
  const totalH    = sorted.reduce((s, o) => s + hrsVal(o), 0);
  let cumSum = 0; let paretoIdx = 0;
  for (let i = 0; i < sorted.length; i++) {
    cumSum += hrsVal(sorted[i]);
    if (cumSum / totalH >= 0.8 && paretoIdx === 0) paretoIdx = i + 1;
  }
  const paretoPct = totalH > 0 ? Math.round((paretoIdx / sorted.length) * 100) : 0;

  content.innerHTML = `
    <!-- Samenvatting -->
    <div class="stats-card">
      <div class="stats-card-title">📈 Samenvatting (${list.length} overleggen)</div>
      <div class="summary-grid">
        <div class="summary-item">
          <div class="summary-num">${fmt(totalHrs)}</div>
          <div class="summary-lbl">${lbl} (org.)</div>
        </div>
        <div class="summary-item">
          <div class="summary-num">${fmt(totalOrgHrs)}</div>
          <div class="summary-lbl">${lbl} (totaal)</div>
        </div>
        <div class="summary-item">
          <div class="summary-num">${fmt(avgHrs, 1)}</div>
          <div class="summary-lbl">gem. ${lbl}</div>
        </div>
      </div>
    </div>

    <!-- Pareto -->
    <div class="stats-card">
      <div class="stats-card-title">⚖️ Pareto-analyse (80/20)</div>
      <div class="pareto-info">
        <strong>${paretoIdx} overleggen</strong> (${paretoPct}% van totaal) vertegenwoordigen
        <strong>80%</strong> van alle vergaderuren.
        De overige ${list.length - paretoIdx} overleggen vertegenwoordigen slechts 20%.
      </div>
      <div class="bar-chart-wrap" id="pareto-bars"></div>
    </div>

    <!-- Uren per hoofdcategorie -->
    <div class="stats-card">
      <div class="stats-card-title">🗂️ Uren per hoofdcategorie</div>
      <div class="bar-chart-wrap">
        ${hcatData.map(d => `
          <div class="bar-row">
            <div class="bar-label" title="${d.label}">${d.icon} ${d.label.split(' ')[0]}</div>
            <div class="bar-bg">
              <div class="bar-fill" style="width:${(d.hrs/maxHcatHrs*100).toFixed(1)}%;background:${d.color}"></div>
            </div>
            <div class="bar-val">${fmt(d.hrs)} u</div>
          </div>`).join('')}
      </div>
    </div>

    <!-- Uren per onderwerp -->
    <div class="stats-card">
      <div class="stats-card-title">🏷️ Uren per onderwerp (top 10)</div>
      <div class="bar-chart-wrap">
        ${topicData.map((d, i) => `
          <div class="bar-row">
            <div class="bar-label" title="${d.label}">${d.label}</div>
            <div class="bar-bg">
              <div class="bar-fill" style="width:${(d.hrs/maxTopicHrs*100).toFixed(1)}%;background:hsl(${210 - i*12},60%,${45 + i*2}%)"></div>
            </div>
            <div class="bar-val">${fmt(d.hrs)} u</div>
          </div>`).join('')}
      </div>
    </div>

    <!-- Uren per persoon -->
    <div class="stats-card full-width">
      <div class="stats-card-title">👤 Vergaderdruk per persoon (${lbl})</div>
      <div class="bar-chart-wrap">
        ${personData.map((d, i) => `
          <div class="bar-row" style="cursor:pointer" data-person="${d.name}">
            <div class="bar-label">${d.name.split(' ')[0]} ${d.name.split(' ').slice(-1)[0]}</div>
            <div class="bar-bg">
              <div class="bar-fill" style="width:${(d.hrs/maxPersonHrs*100).toFixed(1)}%;background:${i < 3 ? 'var(--hcat-intern)' : 'var(--accent2)'}"></div>
            </div>
            <div class="bar-val">${fmt(d.hrs)} u <span style="color:var(--text-muted);font-size:10px">(${d.cnt})</span></div>
          </div>`).join('')}
      </div>
    </div>
  `;

  // Pareto top items
  const paretoBars = document.getElementById('pareto-bars');
  if (paretoBars) {
    paretoBars.innerHTML = sorted.slice(0, 8).map((o, i) => {
      const pct = totalH > 0 ? (hrsVal(o) / totalH * 100).toFixed(1) : 0;
      return `
        <div class="bar-row" style="cursor:pointer" data-id="${o.id}">
          <div class="bar-label" title="${o.naam}">${o.naam.length > 22 ? o.naam.slice(0,20)+'…' : o.naam}</div>
          <div class="bar-bg">
            <div class="bar-fill" style="width:${pct}%;background:${i < paretoIdx ? 'var(--accent)' : 'var(--border)'}"></div>
          </div>
          <div class="bar-val">${fmt(hrsVal(o))} u</div>
        </div>`;
    }).join('');
    paretoBars.querySelectorAll('[data-id]').forEach(el => {
      el.addEventListener('click', () => showOverlegPanel(el.dataset.id));
    });
  }

  // Person click
  content.querySelectorAll('[data-person]').forEach(el => {
    el.addEventListener('click', () => showPersonPanel(el.dataset.person));
  });
}

// ── INSIGHTS VIEW ─────────────────────────────────────────
function renderInsights() {
  const list    = filtered();
  const content = document.getElementById('insights-content');
  const mul     = state.period === 'year' ? 12 : 1;

  // ── Top tijdslopers (per persoon) ──────────────────────
  const personLoad = PERSONS.map(name => ({
    name,
    hrs:   list.filter(o => o.aanwezigRivas.includes(name)).reduce((s, o) => s + hrsVal(o), 0),
    cnt:   list.filter(o => o.aanwezigRivas.includes(name)).length,
  })).sort((a, b) => b.hrs - a.hrs);

  // ── Top tijdslopers (per overleg) ──────────────────────
  const overlegLoad = list.slice().sort((a, b) => hrsVal(b) - hrsVal(a));

  // ── Overlap detectie (overleggen met zelfde onderwerp) ─
  const overlapGroups = TOPICS.map(t => {
    const matches = list.filter(o => o.onderwerp === t);
    return { topic: t, overleggen: matches };
  }).filter(g => g.overleggen.length >= 2).sort((a, b) => b.overleggen.length - a.overleggen.length);

  // ── Aanbevelingen ──────────────────────────────────────
  const heavyPersons  = personLoad.filter(p => p.hrs > 8);
  const heavyMeetings = overlegLoad.filter(o => hrsVal(o) > 3);
  const aanbevelingen = [];

  if (heavyPersons.length > 0) {
    aanbevelingen.push(`<strong>${heavyPersons.length} ${heavyPersons.length === 1 ? 'persoon heeft' : 'personen hebben'}</strong> meer dan 8 ${hrsLabel()} aan vergaderingen: ${heavyPersons.slice(0,3).map(p=>p.name.split(' ')[0]).join(', ')}. Overweeg mandatering of vertegenwoordiging.`);
  }
  if (overlapGroups.length > 0) {
    aanbevelingen.push(`Er zijn <strong>${overlapGroups.length} onderwerpen</strong> die in meerdere overleggen terugkomen. Mogelijke consolidatie bespaart structureel vergadertijd.`);
  }
  const externHrs = list.filter(o => o.type === 'Extern').reduce((s, o) => s + hrsVal(o), 0);
  const internHrs = list.filter(o => o.type === 'Intern').reduce((s, o) => s + hrsVal(o), 0);
  if (externHrs > 0 && internHrs > 0) {
    const ratio = (externHrs / (externHrs + internHrs) * 100).toFixed(0);
    aanbevelingen.push(`<strong>${ratio}% van de vergadertijd</strong> gaat naar externe overleggen. Interne afstemming is ${100 - ratio}%. Stel vast of dit de gewenste balans is.`);
  }
  if (heavyMeetings.length > 2) {
    aanbevelingen.push(`De <strong>top-3 zwaarste overleggen</strong> (${overlegLoad.slice(0,3).map(o => o.naam.split(' ').slice(0,2).join(' ')).join(', ')}) vertegenwoordigen samen ${fmt(overlegLoad.slice(0,3).reduce((s,o)=>s+hrsVal(o),0))} ${hrsLabel()}. Evalueer of deelname noodzakelijk is.`);
  }
  aanbevelingen.push(`Overleggen met zekerheid <em>Laag</em> (${list.filter(o=>o.zekerheid==='Laag').length}) zijn kandidaten voor herafweging of schrapping.`);

  content.innerHTML = `
    <!-- Zware vergaderaars -->
    <div class="insight-card">
      <div class="insight-card-header">
        <div class="insight-icon warn">⚠️</div>
        <div>
          <div class="insight-title">Hoogste vergaderdruk per persoon</div>
          <div class="insight-subtitle">Personen met de meeste vergaderuren (${hrsLabel()})</div>
        </div>
      </div>
      <div class="insight-list">
        ${personLoad.filter(p => p.cnt > 0).slice(0, 7).map((p, i) => `
          <div class="insight-item" data-person="${p.name}">
            <div class="insight-item-rank" style="${i < 3 ? 'background:var(--hcat-intern)' : ''}">${i + 1}</div>
            <div class="insight-item-label">${p.name}</div>
            <div class="insight-item-value">${fmt(p.hrs)} ${hrsLabel()} · ${p.cnt} overleggen</div>
          </div>`).join('')}
      </div>
    </div>

    <!-- Zwaarste overleggen -->
    <div class="insight-card">
      <div class="insight-card-header">
        <div class="insight-icon info">📊</div>
        <div>
          <div class="insight-title">Zwaarste overleggen naar tijdsbeslag</div>
          <div class="insight-subtitle">Top 8 overleggen op ${hrsLabel()}</div>
        </div>
      </div>
      <div class="insight-list">
        ${overlegLoad.slice(0, 8).map((o, i) => {
          const cfg = HOOFDCAT_CONFIG[o.hoofdcat] || {};
          return `
          <div class="insight-item" data-id="${o.id}">
            <div class="insight-item-rank" style="background:${cfg.color || 'var(--accent)'}">${i + 1}</div>
            <div class="insight-item-label">${o.naam}<br><span style="color:var(--text-muted);font-size:10px">${cfg.icon || ''} ${o.hoofdcat} · ${aanwezigenLabel(o.aanwezigRivas.length)}</span></div>
            <div class="insight-item-value">${fmt(hrsVal(o))} ${hrsLabel()}</div>
          </div>`;
        }).join('')}
      </div>
    </div>

    <!-- Overlap -->
    ${overlapGroups.length > 0 ? `
    <div class="insight-card">
      <div class="insight-card-header">
        <div class="insight-icon purple">🔁</div>
        <div>
          <div class="insight-title">Mogelijke overlap (zelfde onderwerp)</div>
          <div class="insight-subtitle">${overlapGroups.length} onderwerpen komen in meerdere overleggen terug</div>
        </div>
      </div>
      ${overlapGroups.slice(0, 6).map(g => `
        <div class="overlap-pair">
          <div class="overlap-pair-title">🏷️ ${g.topic} — ${g.overleggen.length} overleggen</div>
          <div class="overlap-pair-detail">${g.overleggen.map(o => o.naam).join(' · ')}</div>
        </div>`).join('')}
    </div>` : ''}

    <!-- Aanbevelingen -->
    <div class="insight-card">
      <div class="insight-card-header">
        <div class="insight-icon success">💡</div>
        <div>
          <div class="insight-title">Aanbevelingen</div>
          <div class="insight-subtitle">Automatisch gegenereerd op basis van de huidige selectie</div>
        </div>
      </div>
      ${aanbevelingen.map(a => `
        <div class="aanbeveling-item">
          <div class="aanbeveling-bullet">→</div>
          <div style="line-height:1.6">${a}</div>
        </div>`).join('')}
    </div>
  `;

  content.querySelectorAll('[data-person]').forEach(el => {
    el.addEventListener('click', () => showPersonPanel(el.dataset.person));
  });
  content.querySelectorAll('[data-id]').forEach(el => {
    el.addEventListener('click', () => showOverlegPanel(el.dataset.id));
  });
}

// ── SIMULATOR VIEW ────────────────────────────────────────
function renderSimulator() {
  const content = document.getElementById('simulator-content');
  const list    = filtered();

  // Total org hours (sum across all Rivas attendees)
  const totalOrgHrsM  = list.reduce((s, o) => s + (o.urenPerMaand || 0) * o.aanwezigRivas.length, 0);
  const totalOrgHrsJ  = totalOrgHrsM * 12;
  const totalHrsM     = list.reduce((s, o) => s + (o.urenPerMaand || 0), 0);

  content.innerHTML = `
    <div class="simulator-inputs">
      <div class="sim-input-title">⚙️ Stel je scenario in</div>

      <div class="sim-slider-group">
        <div class="sim-slider-label">
          <span class="sim-slider-name">Uurloon / intern uurtarief</span>
          <span class="sim-slider-val" id="sim-val-loon">€ 85</span>
        </div>
        <input type="range" id="sim-loon" min="40" max="250" step="5" value="85" />
        <div class="sim-slider-desc">Gehanteerd intern uurtarief ter indicatie van de tijdswaarde (incl. overhead). Dit is <em>geen</em> directe kostenbesparing.</div>
      </div>

      <div class="sim-slider-group">
        <div class="sim-slider-label">
          <span class="sim-slider-name">Consolidatie percentage</span>
          <span class="sim-slider-val" id="sim-val-pct">20%</span>
        </div>
        <input type="range" id="sim-pct" min="0" max="60" step="5" value="20" />
        <div class="sim-slider-desc">Percentage van overleggen dat je door consolidatie, mandatering of schrapping zou kunnen reduceren.</div>
      </div>
    </div>

    <div class="simulator-results" id="sim-results">
      <!-- filled by JS -->
    </div>

    <div class="sim-breakdown" id="sim-breakdown">
      <!-- filled by JS -->
    </div>

    <div class="sim-disclaimer">
      <strong>Belangrijk: dit gaat niet om geld besparen, maar om tijd terugwinnen.</strong><br><br>
      De bovenstaande berekening toont de <em>tijdswaarde</em> van vergaderuren — niet een directe kostenreductie.
      Vrijgespeelde tijd wordt niet automatisch omgezet in besparingen: medewerkers gaan met die tijd
      <strong>meer doen waar het écht om gaat</strong> — directe zorgverlening, kwaliteitsverbetering,
      innovatie en herstel. Minder vergaderen betekent ook: minder werkdruk, meer werkplezier en
      meer ruimte voor verbinding met cliënten en collega's.<br><br>
      Gebruik dit instrument als <strong>gesprekshulp</strong>, niet als financieel model.
    </div>
  `;

  function updateSim() {
    const loon    = parseInt(document.getElementById('sim-loon').value);
    const pct     = parseInt(document.getElementById('sim-pct').value);
    document.getElementById('sim-val-loon').textContent = `€ ${loon}`;
    document.getElementById('sim-val-pct').textContent  = `${pct}%`;

    const factor  = pct / 100;
    const savedM  = totalOrgHrsM * factor;
    const savedJ  = savedM * 12;
    const valJ    = savedJ * loon;

    document.getElementById('sim-results').innerHTML = `
      <div class="sim-results-title">📉 Scenario: ${pct}% van vergaderuren consolideren</div>
      <div class="sim-results-grid">
        <div class="sim-result-item">
          <div class="sim-result-num">${fmt(savedM)} u</div>
          <div class="sim-result-lbl">Vrij per maand</div>
        </div>
        <div class="sim-result-item">
          <div class="sim-result-num">${fmt(savedJ)} u</div>
          <div class="sim-result-lbl">Vrij per jaar</div>
        </div>
        <div class="sim-result-item">
          <div class="sim-result-num">${fmtEur(valJ)}</div>
          <div class="sim-result-lbl">Tijdswaarde/jaar</div>
        </div>
      </div>
      <div style="font-size:12px;opacity:0.8;line-height:1.6">
        Gebaseerd op ${list.length} overleggen · totaal ${fmt(totalOrgHrsM)} org. uur/mnd · tarief € ${loon}/uur
      </div>
    `;

    // Breakdown per hoofdcategorie
    const breakdown = Object.entries(HOOFDCAT_CONFIG).map(([hcat, cfg]) => {
      const hcatList = list.filter(o => o.hoofdcat === hcat);
      const orgHrs   = hcatList.reduce((s, o) => s + (o.urenPerMaand || 0) * o.aanwezigRivas.length, 0);
      const save     = orgHrs * factor;
      return { hcat, cfg, orgHrs, save };
    }).filter(d => d.orgHrs > 0).sort((a, b) => b.orgHrs - a.orgHrs);

    document.getElementById('sim-breakdown').innerHTML = `
      <div class="sim-breakdown-title">📂 Besparing per hoofdcategorie</div>
      <div class="sim-breakdown-row" style="font-weight:700;color:var(--text-muted);font-size:11px;text-transform:uppercase">
        <div>Categorie</div>
        <div style="text-align:right">Org. u/mnd</div>
        <div style="text-align:right">Besparing/mnd</div>
      </div>
      ${breakdown.map(d => `
        <div class="sim-breakdown-row">
          <div class="sim-breakdown-name">${d.cfg.icon} ${d.hcat}</div>
          <div class="sim-breakdown-hrs">${fmt(d.orgHrs)} u</div>
          <div class="sim-breakdown-save">−${fmt(d.save)} u</div>
        </div>`).join('')}
    `;
  }

  document.getElementById('sim-loon').addEventListener('input', updateSim);
  document.getElementById('sim-pct').addEventListener('input',  updateSim);
  updateSim();
}

// ── NETWORK VIEW ──────────────────────────────────────────
let simulation, svg, g, zoom;

function renderNetwork() {
  const container = document.getElementById('network-container');
  const W = container.clientWidth;
  const H = container.clientHeight;
  const list = filtered();

  const overlegNodes = list.map(o => ({
    id: o.id, kind: 'overleg',
    label: o.naam.length > 30 ? o.naam.slice(0, 28) + '…' : o.naam,
    fullLabel: o.naam,
    hcat: o.hoofdcat,
    hrs:  o.urenPerMaand,
    freq: o.frequentie,
    aanwezig: o.aanwezigRivas.length,
    data: o,
  }));

  const personNames = [...new Set(list.flatMap(o => o.aanwezigRivas))];
  const personNodes = personNames.map(name => ({
    id: 'p_' + name, kind: 'person',
    label: initials(name), fullLabel: name, name,
  }));

  const nodes   = [...overlegNodes, ...personNodes];
  const nodeById = Object.fromEntries(nodes.map(n => [n.id, n]));

  const links = [];
  list.forEach(o => {
    o.aanwezigRivas.forEach(name => {
      if (nodeById['p_' + name]) links.push({ source: o.id, target: 'p_' + name });
    });
  });

  const svgEl = document.getElementById('network-svg');
  svgEl.innerHTML = '';

  svg  = d3.select('#network-svg');
  zoom = d3.zoom().scaleExtent([0.1, 4]).on('zoom', e => g.attr('transform', e.transform));
  svg.call(zoom);
  g = svg.append('g');

  const maxHrs  = Math.max(...list.map(o => o.urenPerMaand || 0), 1);
  const rScale  = d3.scaleSqrt().domain([0, maxHrs]).range([7, 24]);

  // Links
  const link = g.append('g').selectAll('line')
    .data(links).join('line')
    .attr('stroke', 'rgba(26,107,181,0.15)')
    .attr('stroke-width', 1);

  // Overleg nodes
  const overlegG = g.append('g').selectAll('g.node-overleg')
    .data(overlegNodes).join('g').attr('class', 'node-overleg')
    .call(d3.drag()
      .on('start', (e,d) => { if (!e.active) simulation.alphaTarget(0.3).restart(); d.fx=d.x; d.fy=d.y; })
      .on('drag',  (e,d) => { d.fx=e.x; d.fy=e.y; })
      .on('end',   (e,d) => { if (!e.active) simulation.alphaTarget(0); d.fx=null; d.fy=null; }));

  overlegG.append('circle')
    .attr('r',    d => rScale(d.hrs || 0))
    .attr('fill', d => hcatColor(d.hcat))
    .attr('fill-opacity', 0.82)
    .attr('stroke', d => hcatColor(d.hcat))
    .attr('stroke-width', 2)
    .attr('stroke-opacity', 0.4);

  overlegG.append('text')
    .attr('dy', d => rScale(d.hrs || 0) + 11)
    .attr('text-anchor', 'middle')
    .attr('font-size', 9)
    .attr('fill', 'var(--text-muted)')
    .attr('font-family', 'Inter, sans-serif')
    .text(d => d.label.split(' ').slice(0, 3).join(' '));

  // Person nodes
  const personG = g.append('g').selectAll('g.node-person')
    .data(personNodes).join('g').attr('class', 'node-person')
    .call(d3.drag()
      .on('start', (e,d) => { if (!e.active) simulation.alphaTarget(0.3).restart(); d.fx=d.x; d.fy=d.y; })
      .on('drag',  (e,d) => { d.fx=e.x; d.fy=e.y; })
      .on('end',   (e,d) => { if (!e.active) simulation.alphaTarget(0); d.fx=null; d.fy=null; }));

  personG.append('circle')
    .attr('r', 17)
    .attr('fill', '#0891b2')
    .attr('fill-opacity', 0.85)
    .attr('stroke', '#67c7d8')
    .attr('stroke-width', 2);

  personG.append('text')
    .attr('dy', '0.35em')
    .attr('text-anchor', 'middle')
    .attr('font-size', 9).attr('font-weight', '700').attr('fill', '#fff')
    .attr('font-family', 'Inter, sans-serif')
    .text(d => d.label);

  personG.append('text')
    .attr('dy', 30)
    .attr('text-anchor', 'middle')
    .attr('font-size', 9).attr('fill', 'var(--text-muted)')
    .attr('font-family', 'Inter, sans-serif')
    .text(d => d.fullLabel.split(' ')[0]);

  // Tooltip
  const tooltip = document.getElementById('network-tooltip');

  function showTip(e, d) {
    let html = '';
    if (d.kind === 'overleg') {
      const cfg = HOOFDCAT_CONFIG[d.hcat] || {};
      html = `
        <div><span class="tooltip-badge" style="background:${cfg.colorLight||'#e8f0fe'};color:${cfg.color||'#1a6bb5'}">${cfg.icon||''} ${d.hcat}</span></div>
        <div class="tooltip-title">${d.fullLabel}</div>
        <div class="tooltip-meta">
          ${d.freq}× per jaar · ${fmt(d.hrs)} ${hrsLabel()}<br>
          ${aanwezigenLabel(d.aanwezig)}
        </div>`;
    } else {
      const cnt = list.filter(o => o.aanwezigRivas.includes(d.name)).length;
      const hrs = list.filter(o => o.aanwezigRivas.includes(d.name)).reduce((s,o) => s+hrsVal(o), 0);
      html = `
        <div><span class="tooltip-badge" style="background:rgba(8,145,178,0.15);color:#0891b2">👤 Persoon</span></div>
        <div class="tooltip-title">${d.fullLabel}</div>
        <div class="tooltip-meta">${cnt} overleggen · ${fmt(hrs)} ${hrsLabel()}</div>`;
    }
    tooltip.innerHTML = html;
    tooltip.classList.remove('hidden');
    moveTip(e);
  }

  function moveTip(e) {
    const rect = document.getElementById('network-container').getBoundingClientRect();
    let x = e.clientX - rect.left + 14;
    let y = e.clientY - rect.top  + 14;
    if (x + 260 > rect.width)  x -= 276;
    if (y + 120 > rect.height) y -= 130;
    tooltip.style.left = x + 'px';
    tooltip.style.top  = y + 'px';
  }

  function hideTip() { tooltip.classList.add('hidden'); }

  overlegG
    .on('mouseenter', showTip).on('mousemove', moveTip).on('mouseleave', hideTip)
    .on('click', (e, d) => { hideTip(); showOverlegPanel(d.id); });

  personG
    .on('mouseenter', showTip).on('mousemove', moveTip).on('mouseleave', hideTip)
    .on('click', (e, d) => { hideTip(); showPersonPanel(d.name); });

  if (simulation) simulation.stop();
  simulation = d3.forceSimulation(nodes)
    .force('link',      d3.forceLink(links).id(d => d.id).distance(85).strength(0.35))
    .force('charge',    d3.forceManyBody().strength(-260))
    .force('center',    d3.forceCenter(W / 2, H / 2))
    .force('collision', d3.forceCollide().radius(d => d.kind === 'person' ? 26 : rScale(d.hrs || 0) + 18))
    .force('x',         d3.forceX(W / 2).strength(0.04))
    .force('y',         d3.forceY(H / 2).strength(0.04))
    .on('tick', () => {
      link.attr('x1', d => d.source.x).attr('y1', d => d.source.y)
          .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      overlegG.attr('transform', d => `translate(${d.x},${d.y})`);
      personG.attr('transform',  d => `translate(${d.x},${d.y})`);
    });

  document.getElementById('btn-zoom-in').onclick    = () => svg.transition().call(zoom.scaleBy, 1.4);
  document.getElementById('btn-zoom-reset').onclick = () => svg.transition().call(zoom.transform, d3.zoomIdentity.translate(W/2, H/2).scale(0.85).translate(-W/2, -H/2));
  document.getElementById('btn-zoom-out').onclick   = () => svg.transition().call(zoom.scaleBy, 0.7);
}

// ── INIT ──────────────────────────────────────────────────
function init() {
  buildFilterChips();

  // View buttons
  document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Period toggle
  document.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.period = btn.dataset.period;
      document.querySelectorAll('.period-btn').forEach(b => b.classList.toggle('active', b.dataset.period === state.period));
      refresh();
    });
  });

  // Search
  document.getElementById('search').addEventListener('input', e => {
    state.search = e.target.value;
    refresh();
  });

  // Panel close
  document.getElementById('panel-close').addEventListener('click', closePanel);
  document.getElementById('detail-panel').addEventListener('click', e => {
    if (e.target === document.getElementById('detail-panel')) closePanel();
  });

  // Initial render
  refresh();

  // Resize
  window.addEventListener('resize', () => {
    if (state.view === 'network') renderNetwork();
  });
}

document.addEventListener('DOMContentLoaded', init);
