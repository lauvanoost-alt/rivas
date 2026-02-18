/* ============================================================
   RIVAS STAKEHOLDER NETWERK — APP
   ============================================================ */

// ── STATE ────────────────────────────────────────────────────
const state = {
  view: 'network',
  filters: { type: 'all', topic: 'all', person: 'all' },
  search: '',
  sortCol: 'naam',
  sortDir: 'asc',
  selected: null,
};

// ── HELPERS ──────────────────────────────────────────────────
function initials(name) {
  return name.split(' ')
    .filter(w => w.length > 1 && !/^\(/.test(w))
    .slice(0, 2)
    .map(w => w[0].toUpperCase())
    .join('');
}

function fmt(n, dec = 1) {
  return typeof n === 'number' ? n.toFixed(dec).replace('.0', '') : '—';
}

function filtered() {
  let list = OVERLEGGEN;
  if (state.filters.type !== 'all') list = list.filter(o => o.type === state.filters.type);
  if (state.filters.topic !== 'all') list = list.filter(o => o.onderwerp === state.filters.topic);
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

// ── STATS ────────────────────────────────────────────────────
function updateStats() {
  const list = filtered();
  document.getElementById('stat-total').textContent = list.length;
  document.getElementById('stat-ext').textContent   = list.filter(o => o.type === 'Extern').length;
  document.getElementById('stat-int').textContent   = list.filter(o => o.type === 'Intern').length;
  const hrs = list.reduce((s, o) => s + (o.urenPerMaand || 0), 0);
  document.getElementById('stat-hours').textContent = fmt(hrs);
}

// ── FILTER CHIPS ─────────────────────────────────────────────
function buildFilterChips() {
  // Topics
  const tc = document.getElementById('filter-topic');
  tc.innerHTML = `<button class="chip active" data-filter="topic" data-value="all">Alles</button>`;
  TOPICS.forEach(t => {
    tc.innerHTML += `<button class="chip" data-filter="topic" data-value="${t}">${t}</button>`;
  });

  // Persons
  const pc = document.getElementById('filter-person');
  pc.innerHTML = `<button class="chip active" data-filter="person" data-value="all">Alles</button>`;
  PERSONS.forEach(p => {
    pc.innerHTML += `<button class="chip" data-filter="person" data-value="${p}">${initials(p)}</button>`;
  });

  // Chip click
  document.querySelectorAll('.chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      state.filters[f] = btn.dataset.value;
      document.querySelectorAll(`.chip[data-filter="${f}"]`).forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      refresh();
    });
  });
}

// ── VIEW TOGGLE ──────────────────────────────────────────────
function switchView(v) {
  state.view = v;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  document.getElementById(`view-${v}`).classList.add('active');
  refresh();
}

// ── REFRESH ──────────────────────────────────────────────────
function refresh() {
  updateStats();
  if (state.view === 'network') renderNetwork();
  if (state.view === 'table')   renderTable();
  if (state.view === 'persons') renderPersons();
}

// ── DETAIL PANEL ─────────────────────────────────────────────
function openPanel(content) {
  const panel = document.getElementById('detail-panel');
  document.getElementById('panel-content').innerHTML = content;
  panel.classList.remove('hidden');
  requestAnimationFrame(() => panel.classList.add('open'));

  // Wire up clickable items inside panel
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

function showOverlegPanel(id) {
  const o = OVERLEGGEN.find(x => x.id === id);
  if (!o) return;
  state.selected = id;

  // Find related (same topic or same partijGroep)
  const related = OVERLEGGEN.filter(x =>
    x.id !== id && (x.onderwerp === o.onderwerp || x.partijGroep === o.partijGroep)
  ).slice(0, 8);

  const typeClass = o.type.toLowerCase();
  const icon = o.type === 'Extern' ? '🌐' : '🏢';

  const personsHTML = o.aanwezigRivas.length
    ? o.aanwezigRivas.map(p => `
        <div class="person-item" data-open-person="${p}">
          <div class="avatar">${initials(p)}</div>
          <span class="person-item-name">${p}</span>
        </div>`).join('')
    : '<div style="color:var(--text-muted);font-size:12px">Geen aanwezigen geregistreerd</div>';

  const relatedHTML = related.map(r => `
    <div class="related-item" data-open-overleg="${r.id}">
      <div class="related-dot ${r.type.toLowerCase()}"></div>
      <span class="related-item-name">${r.naam}</span>
      <span class="related-item-topic">${r.onderwerp}</span>
    </div>`).join('');

  openPanel(`
    <div class="panel-hero">
      <div class="panel-icon ${typeClass}">${icon}</div>
      <div>
        <div class="panel-title">${o.naam}</div>
        <div class="panel-sub">${o.categorie} · ${o.partijGroep}</div>
      </div>
    </div>

    <div class="panel-meta-grid">
      <div class="meta-item">
        <div class="meta-key">Type</div>
        <div class="meta-val"><span class="badge badge-${typeClass}">${o.type}</span></div>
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
        <div class="meta-key">Frequentie</div>
        <div class="meta-val">${o.frequentie}× per jaar</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Duur per keer</div>
        <div class="meta-val">${fmt(o.duurUur)} uur</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Uur per maand</div>
        <div class="meta-val" style="color:var(--accent)">${fmt(o.urenPerMaand)} uur</div>
      </div>
      ${o.regio ? `<div class="meta-item full"><div class="meta-key">Regio</div><div class="meta-val">${o.regio}</div></div>` : ''}
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Aanwezig namens Rivas (${o.aanwezigRivas.length})</div>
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
  const totalHrs   = overleggen.reduce((s, o) => s + (o.urenPerMaand || 0), 0);
  const topics     = [...new Set(overleggen.map(o => o.onderwerp))];

  const listHTML = overleggen.map(o => `
    <div class="related-item" data-open-overleg="${o.id}">
      <div class="related-dot ${o.type.toLowerCase()}"></div>
      <span class="related-item-name">${o.naam}</span>
      <span class="related-item-topic">${o.onderwerp}</span>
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
        <div class="meta-val" style="color:var(--accent)">${fmt(totalHrs)}</div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Extern</div>
        <div class="meta-val"><span class="badge badge-extern">${extCount}</span></div>
      </div>
      <div class="meta-item">
        <div class="meta-key">Intern</div>
        <div class="meta-val"><span class="badge badge-intern">${intCount}</span></div>
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Onderwerpen (${topics.length})</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:4px">
        ${topics.map(t => `<span class="topic-pill">${t}</span>`).join('')}
      </div>
    </div>

    <div class="panel-section">
      <div class="panel-section-title">Overleggen (${overleggen.length})</div>
      <div class="related-list">${listHTML || '<div style="color:var(--text-muted);font-size:12px">Geen overleggen</div>'}</div>
    </div>
  `);
}

// ── TABLE VIEW ────────────────────────────────────────────────
function renderTable() {
  const list = filtered().slice().sort((a, b) => {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    const map = { naam: 'naam', type: 'type', topic: 'onderwerp', freq: 'frequentie', hours: 'urenPerMaand' };
    const key = map[state.sortCol] || 'naam';
    const av = a[key] ?? '';
    const bv = b[key] ?? '';
    return (av < bv ? -1 : av > bv ? 1 : 0) * dir;
  });

  document.getElementById('table-count').textContent = `${list.length} overleggen`;

  const tbody = document.getElementById('table-body');
  tbody.innerHTML = list.map(o => {
    const avatars = o.aanwezigRivas.slice(0, 6).map(p =>
      `<div class="avatar" title="${p}" data-open-person="${p}">${initials(p)}</div>`
    ).join('');
    const more = o.aanwezigRivas.length > 6
      ? `<div class="avatar" style="background:var(--bg3);color:var(--text-muted)">+${o.aanwezigRivas.length - 6}</div>` : '';

    const maxFreq = Math.max(...OVERLEGGEN.map(x => x.frequentie));
    const pct = Math.round((o.frequentie / maxFreq) * 100);

    return `
      <tr data-id="${o.id}">
        <td><strong>${o.naam}</strong><br><span style="color:var(--text-muted);font-size:11px">${o.categorie}</span></td>
        <td><span class="badge badge-${o.type.toLowerCase()}">${o.type}</span></td>
        <td>${o.onderwerp}</td>
        <td>
          <div class="freq-bar-wrap">
            <div class="freq-bar-bg"><div class="freq-bar-fill" style="width:${pct}%"></div></div>
            <span class="freq-val">${o.frequentie}×</span>
          </div>
        </td>
        <td style="color:var(--accent);font-weight:600">${fmt(o.urenPerMaand)}</td>
        <td><div class="avatar-group">${avatars}${more}</div></td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('tr').forEach(row => {
    row.addEventListener('click', () => showOverlegPanel(row.dataset.id));
  });

  tbody.querySelectorAll('.avatar[data-open-person]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      showPersonPanel(el.dataset.openPerson);
    });
  });

  // Sort headers
  document.querySelectorAll('thead th[data-sort]').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    if (th.dataset.sort === state.sortCol) {
      th.classList.add(state.sortDir === 'asc' ? 'sorted-asc' : 'sorted-desc');
    }
    th.onclick = () => {
      if (state.sortCol === th.dataset.sort) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortCol = th.dataset.sort; state.sortDir = 'asc'; }
      renderTable();
    };
  });
}

// ── PERSONS VIEW ─────────────────────────────────────────────
function renderPersons() {
  const grid = document.getElementById('persons-grid');
  const q = state.search.toLowerCase();

  const persons = PERSONS.filter(p => !q || p.toLowerCase().includes(q));
  grid.innerHTML = persons.map(name => {
    const overleggen = OVERLEGGEN.filter(o => o.aanwezigRivas.includes(name));
    const extCount   = overleggen.filter(o => o.type === 'Extern').length;
    const totalHrs   = overleggen.reduce((s, o) => s + (o.urenPerMaand || 0), 0);
    const topics     = [...new Set(overleggen.map(o => o.onderwerp))].slice(0, 4);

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
            <div class="person-stat-lbl">Uur/mnd</div>
          </div>
        </div>
        <div class="person-topic-pills">
          ${topics.map(t => `<span class="topic-pill">${t}</span>`).join('')}
          ${topics.length < [...new Set(overleggen.map(o => o.onderwerp))].length
            ? `<span class="topic-pill">+${[...new Set(overleggen.map(o => o.onderwerp))].length - topics.length}</span>` : ''}
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.person-card').forEach(card => {
    card.addEventListener('click', () => showPersonPanel(card.dataset.person));
  });
}

// ── NETWORK VIEW ─────────────────────────────────────────────
let simulation, svg, g, zoom;

function renderNetwork() {
  const container = document.getElementById('network-container');
  const W = container.clientWidth;
  const H = container.clientHeight;

  const list = filtered();

  // Build nodes & links
  const overlegNodes = list.map(o => ({
    id: o.id,
    kind: 'overleg',
    label: o.naam.length > 30 ? o.naam.slice(0, 28) + '…' : o.naam,
    fullLabel: o.naam,
    type: o.type,
    onderwerp: o.onderwerp,
    hrs: o.urenPerMaand,
    freq: o.frequentie,
    data: o,
  }));

  // Gather unique persons who appear in filtered list
  const personNames = [...new Set(list.flatMap(o => o.aanwezigRivas))];
  const personNodes = personNames.map(name => ({
    id: 'p_' + name,
    kind: 'person',
    label: initials(name),
    fullLabel: name,
    type: 'person',
    name,
  }));

  const nodes = [...overlegNodes, ...personNodes];
  const nodeById = Object.fromEntries(nodes.map(n => [n.id, n]));

  const links = [];
  list.forEach(o => {
    o.aanwezigRivas.forEach(name => {
      if (nodeById['p_' + name]) {
        links.push({ source: o.id, target: 'p_' + name, topic: o.onderwerp });
      }
    });
  });

  // Clear & init SVG
  const svgEl = document.getElementById('network-svg');
  svgEl.innerHTML = '';

  svg = d3.select('#network-svg');
  zoom = d3.zoom().scaleExtent([0.15, 4]).on('zoom', e => {
    g.attr('transform', e.transform);
  });
  svg.call(zoom);

  g = svg.append('g');

  // Defs: arrow
  svg.append('defs').append('marker')
    .attr('id', 'arrow')
    .attr('viewBox', '0 -4 8 8')
    .attr('refX', 18).attr('refY', 0)
    .attr('markerWidth', 6).attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path').attr('d', 'M0,-4L8,0L0,4').attr('fill', 'rgba(255,255,255,0.15)');

  // Color scale for topics
  const topicColor = d3.scaleOrdinal(d3.schemeTableau10).domain(TOPICS);

  // Radius scale
  const maxHrs = Math.max(...list.map(o => o.urenPerMaand || 0), 1);
  const rScale = d3.scaleSqrt().domain([0, maxHrs]).range([8, 26]);

  // Links
  const link = g.append('g').selectAll('line')
    .data(links).join('line')
    .attr('class', 'link')
    .attr('stroke', d => topicColor(d.topic))
    .attr('stroke-opacity', 0.25)
    .attr('stroke-width', 1);

  // Overleg nodes
  const overlegG = g.append('g').selectAll('g.node-overleg')
    .data(overlegNodes).join('g')
    .attr('class', 'node-overleg')
    .call(d3.drag()
      .on('start', dragstarted)
      .on('drag',  dragged)
      .on('end',   dragended));

  overlegG.append('circle')
    .attr('r', d => rScale(d.hrs))
    .attr('fill', d => d.type === 'Extern' ? '#2f81f7' : '#3fb950')
    .attr('fill-opacity', 0.85)
    .attr('stroke', d => d.type === 'Extern' ? '#90c0ff' : '#7ee787')
    .attr('stroke-width', 1.5);

  overlegG.append('text')
    .attr('dy', d => rScale(d.hrs) + 12)
    .attr('text-anchor', 'middle')
    .attr('font-size', 9)
    .attr('fill', '#8b949e')
    .text(d => d.label);

  // Person nodes
  const personG = g.append('g').selectAll('g.node-person')
    .data(personNodes).join('g')
    .attr('class', 'node-person')
    .call(d3.drag()
      .on('start', dragstarted)
      .on('drag',  dragged)
      .on('end',   dragended));

  personG.append('circle')
    .attr('r', 18)
    .attr('fill', '#bc8cff')
    .attr('fill-opacity', 0.85)
    .attr('stroke', '#e0c8ff')
    .attr('stroke-width', 1.5);

  personG.append('text')
    .attr('dy', '0.35em')
    .attr('text-anchor', 'middle')
    .attr('font-size', 9)
    .attr('font-weight', '700')
    .attr('fill', '#fff')
    .text(d => d.label);

  personG.append('text')
    .attr('dy', 32)
    .attr('text-anchor', 'middle')
    .attr('font-size', 9)
    .attr('fill', '#8b949e')
    .text(d => d.fullLabel.split(' ')[0]);

  // Tooltip
  const tooltip = document.getElementById('network-tooltip');

  function showTip(e, d) {
    let html = '';
    if (d.kind === 'overleg') {
      const typeClass = d.type.toLowerCase();
      html = `
        <div><span class="tooltip-badge ${typeClass}">${d.type}</span></div>
        <div class="tooltip-title">${d.fullLabel}</div>
        <div class="tooltip-meta">
          ${d.onderwerp}<br>
          ${d.freq}× per jaar · ${fmt(d.hrs)} uur/mnd<br>
          ${d.data.aanwezigRivas.length} aanwezigen
        </div>`;
    } else {
      const cnt = list.filter(o => o.aanwezigRivas.includes(d.name)).length;
      const hrs = list.filter(o => o.aanwezigRivas.includes(d.name))
                      .reduce((s, o) => s + (o.urenPerMaand || 0), 0);
      html = `
        <div><span class="tooltip-badge" style="background:rgba(188,140,255,0.2);color:#bc8cff">Persoon</span></div>
        <div class="tooltip-title">${d.fullLabel}</div>
        <div class="tooltip-meta">${cnt} overleggen · ${fmt(hrs)} uur/mnd</div>`;
    }
    tooltip.innerHTML = html;
    tooltip.classList.remove('hidden');
    moveTip(e);
  }

  function moveTip(e) {
    const rect = document.getElementById('network-container').getBoundingClientRect();
    let x = e.clientX - rect.left + 14;
    let y = e.clientY - rect.top + 14;
    if (x + 250 > rect.width)  x -= 270;
    if (y + 120 > rect.height) y -= 130;
    tooltip.style.left = x + 'px';
    tooltip.style.top  = y + 'px';
  }

  function hideTip() { tooltip.classList.add('hidden'); }

  overlegG
    .on('mouseenter', showTip)
    .on('mousemove', moveTip)
    .on('mouseleave', hideTip)
    .on('click', (e, d) => { hideTip(); showOverlegPanel(d.id); });

  personG
    .on('mouseenter', showTip)
    .on('mousemove', moveTip)
    .on('mouseleave', hideTip)
    .on('click', (e, d) => { hideTip(); showPersonPanel(d.name); });

  // Simulation
  if (simulation) simulation.stop();

  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(90).strength(0.4))
    .force('charge', d3.forceManyBody().strength(-280))
    .force('center', d3.forceCenter(W / 2, H / 2))
    .force('collision', d3.forceCollide().radius(d => d.kind === 'person' ? 28 : rScale(d.hrs || 0) + 22))
    .force('x', d3.forceX(W / 2).strength(0.04))
    .force('y', d3.forceY(H / 2).strength(0.04))
    .on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      overlegG.attr('transform', d => `translate(${d.x},${d.y})`);
      personG.attr('transform', d => `translate(${d.x},${d.y})`);
    });

  function dragstarted(e, d) {
    if (!e.active) simulation.alphaTarget(0.3).restart();
    d.fx = d.x; d.fy = d.y;
  }
  function dragged(e, d) { d.fx = e.x; d.fy = e.y; }
  function dragended(e, d) {
    if (!e.active) simulation.alphaTarget(0);
    d.fx = null; d.fy = null;
  }

  // Zoom controls
  document.getElementById('btn-zoom-in').onclick = () =>
    svg.transition().call(zoom.scaleBy, 1.4);
  document.getElementById('btn-zoom-reset').onclick = () =>
    svg.transition().call(zoom.transform, d3.zoomIdentity.translate(W/2, H/2).scale(0.85).translate(-W/2, -H/2));
  document.getElementById('btn-zoom-out').onclick = () =>
    svg.transition().call(zoom.scaleBy, 0.7);
}

// ── INIT ─────────────────────────────────────────────────────
function init() {
  buildFilterChips();

  // View toggle
  document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Search
  document.getElementById('search').addEventListener('input', e => {
    state.search = e.target.value;
    refresh();
  });

  // Type filter chips (already wired in buildFilterChips)

  // Panel close
  document.getElementById('panel-close').addEventListener('click', closePanel);
  document.getElementById('detail-panel').addEventListener('click', e => {
    if (e.target === document.getElementById('detail-panel')) closePanel();
  });

  // Initial render
  refresh();

  // Re-render network on resize
  window.addEventListener('resize', () => {
    if (state.view === 'network') renderNetwork();
  });
}

document.addEventListener('DOMContentLoaded', init);
