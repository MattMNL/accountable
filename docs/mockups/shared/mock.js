/* Sample data and helpers shared by the three mockups, so they differ in design only.
   "Today" is Tuesday, December 15, 2026, and "now" is about 10:40 AM. */
(function () {
  const TODAY = '2026-12-15';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];

  const STAGES = [
    { id: 'new', name: 'New', prob: 10, color: '#06D6A0', tint: '#D2F8EE' },
    { id: 'qualified', name: 'Qualified', prob: 25, color: '#FFC145', tint: '#FFF4DE' },
    { id: 'proposal', name: 'Proposal', prob: 50, color: '#118AB2', tint: '#D4EAF1' },
    { id: 'negotiation', name: 'Negotiation', prob: 75, color: '#F78C6B', tint: '#FEEAE4' },
    { id: 'won', name: 'Won', prob: 100, color: '#073B4C' },
    { id: 'lost', name: 'Lost', prob: 0, color: '#6B8590' },
  ];
  const STAGE = Object.fromEntries(STAGES.map(s => [s.id, s]));
  const OPEN = ['new', 'qualified', 'proposal', 'negotiation'];

  // stage, name, organization, main contact, value, close date, probability set by hand
  const D = (stage, name, org, contact, value, close, prob) => ({ stage, name, org, contact, value, close, prob });
  const deals = [
    D('new', 'Data warehouse assessment', 'Harbor & Finch Logistics', 'Priya Raman', 18000, '2027-02-20'),
    D('new', 'Annual platform subscription', 'Lumen Dental Group', 'Marcus Webb', 42000, '2027-03-12'),
    D('new', 'Onboarding package', 'Cobalt Ridge Energy', null, 9500, '2027-01-28'),
    D('new', 'Analytics add-on', 'Pinewood Academy Trust', 'Hannah Osei', 14000, '2027-02-05'),
    D('new', 'Team licences, 40 seats', 'Brightwater Credit Union', 'Daniel Kovacs', 36000, '2027-03-30'),
    D('new', 'Integration workshop', 'Fernhill Retail', 'Sofia Marin', 7500, '2027-01-15'),
    D('new', 'Premium support renewal', 'Orchard Lane Hotels', null, 21000, '2027-04-02'),
    D('new', 'Pilot project', 'Tidewater Freight', 'Jonah Pierce', 12000, '2027-02-26'),

    D('qualified', 'Platform migration', 'Northgate Clinics', 'Elena Duarte', 64000, '2027-01-30'),
    D('qualified', 'Annual platform subscription', 'Redfern Manufacturing', 'Tom Achebe', 48500, '2027-02-13'),
    D('qualified', 'Reporting module', 'Saltmarsh Media', 'Grace Liu', 16000, '2026-12-10'),
    D('qualified', 'Onboarding package', 'Kestrel Architects', 'Owen Brandt', 11000, '2027-01-22', 35),
    D('qualified', 'Security review service', 'Granite Peak Insurance', 'Amara Nwosu', 27000, '2027-03-05'),
    D('qualified', 'Customer portal build', 'Willow & Vine Markets', null, 58000, '2027-02-27'),
    D('qualified', 'Training days', 'Meridian Public Schools', 'Leo Fischer', 8500, '2027-01-09'),

    D('proposal', 'Enterprise licence', 'Atlas Freightways', 'Ravi Menon', 125000, '2027-01-31'),
    D('proposal', 'Premium support renewal', 'Brookline Health Partners', 'Nadia Petrov', 32000, '2026-12-31'),
    D('proposal', 'Data migration', 'Quarry Hill Builders', 'Sam Okafor', 22500, '2026-12-08'),
    D('proposal', 'Annual platform subscription', 'Silverline Payments', 'Clara Jensen', 86000, '2027-01-16', 60),
    D('proposal', 'Workflow automation', 'Bluefin Seafoods', 'Mateo Ruiz', 19000, '2027-02-10'),
    D('proposal', 'Onboarding package', 'Copperleaf Studios', 'Ivy Chen', 13500, '2027-01-06'),
    D('proposal', 'Team licences, 25 seats', 'Evergreen Housing Trust', null, 24000, '2027-02-18'),
    D('proposal', 'API access tier', 'Vantage Point Analytics', 'Felix Adeyemi', 45000, '2027-01-23'),

    D('negotiation', 'Multi-year platform agreement', 'Halcyon Bank', 'Julia Moreau', 148000, '2026-12-22'),
    D('negotiation', 'Licence expansion', 'Ironbridge Engineering', 'Ethan Brooks', 39000, '2027-01-12'),
    D('negotiation', 'Onboarding and training', 'Redwood Veterinary', 'Ben Carter', 28000, '2026-12-18'),
    D('negotiation', 'Support plan upgrade', 'Lakeshore Logistics', 'Aisha Rahman', 17500, '2026-12-03'),
    D('negotiation', 'Analytics add-on', 'Summit Outdoor Co.', 'Peter Lindqvist', 34000, '2027-01-08'),
    D('negotiation', 'Annual platform subscription', 'Crescent Legal LLP', 'Maya Goldberg', 52000, '2026-12-29', 90),

    D('won', 'Team licences, 15 seats', 'Kingfisher Travel', 'Theo Grant', 14500, '2026-12-14'),
    D('won', 'Annual platform subscription', 'Foxglove Pharmacy', 'Lena Hart', 68000, '2026-12-11'),
    D('won', 'Onboarding package', 'Marlow Coffee Roasters', 'Rafael Costa', 8500, '2026-12-04'),
    D('won', 'Premium support renewal', 'Ashford Credit Union', 'Chloe Dubois', 26000, '2026-11-27'),
    D('won', 'Enterprise licence', 'Beacon Freight', 'Victor Hale', 54000, '2026-11-19'),

    D('lost', 'Data warehouse assessment', 'Oakmont Realty', 'Iris Novak', 21000, '2026-12-09'),
    D('lost', 'Pilot project', 'Juniper Learning', 'Kofi Mensah', 6000, '2026-11-24'),
    D('lost', 'Customer portal build', 'Stonegate Retail', null, 44000, '2026-11-18'),
  ].map((d, i) => ({ id: i + 1, ...d }));

  // Revenue and deals won per month, January to December 2026
  const months = [
    [34000, 2], [18500, 1], [57000, 2], [42000, 1], [29500, 2], [88000, 3],
    [12000, 1], [64500, 2], [71000, 2], [46000, 1], [80000, 2], [91000, 3],
  ].map(([value, count], i) => ({ label: MONTHS[i], full: `${MONTHS_FULL[i]} 2026`, value, count }));

  // Deals added in the last 12 months, by the furthest stage each one reached
  const funnel = [
    { stage: 'new', count: 64, value: 2486000 },
    { stage: 'qualified', count: 49, value: 2032000 },
    { stage: 'proposal', count: 36, value: 1604000 },
    { stage: 'negotiation', count: 27, value: 1104000 },
    { stage: 'won', count: 18, value: 566000 },
  ].map((f, i, all) => ({ ...f, name: STAGE[f.stage].name, carried: i ? Math.round((f.value / all[i - 1].value) * 100) : null }));

  // type, description, record kind, record name, organization, due date
  const F = (type, text, kind, record, org, due) => ({ type, text, kind, record, org, due, overdue: due < TODAY });
  const followUps = [
    F('call', 'Call Aisha about the revised support terms', 'deal', 'Support plan upgrade', 'Lakeshore Logistics', '2026-12-11'),
    F('email', 'Send Grace the reporting module demo recording', 'contact', 'Grace Liu', 'Saltmarsh Media', '2026-12-12'),
    F('meeting', 'Book the security workshop with Amara’s team', 'deal', 'Security review service', 'Granite Peak Insurance', '2026-12-14'),
    F('meeting', 'Final terms review with Julia', 'deal', 'Multi-year platform agreement', 'Halcyon Bank', '2026-12-15'),
    F('call', 'Check Ben has the signed order form', 'deal', 'Onboarding and training', 'Redwood Veterinary', '2026-12-16'),
    F('email', 'Send Ravi the revised licence quote', 'deal', 'Enterprise licence', 'Atlas Freightways', '2026-12-17'),
    F('call', 'First call with Hannah about the analytics add-on', 'contact', 'Hannah Osei', 'Pinewood Academy Trust', '2026-12-18'),
    F('email', 'Share the retail case study with Marcus', 'contact', 'Marcus Webb', 'Lumen Dental Group', '2026-12-21'),
    F('meeting', 'Plan the kick-off with Maya', 'deal', 'Annual platform subscription', 'Crescent Legal LLP', '2026-12-22'),
  ];

  // type, text, record kind, record name, organization, when it was recorded, full date for the tooltip
  const A = (type, text, kind, record, org, when, full) => ({ type, text, kind, record, org, when, full });
  const activity = [
    A('call', 'Julia wants quarterly billing on the multi-year agreement.', 'deal', 'Multi-year platform agreement', 'Halcyon Bank', '25 min ago', 'Dec 15, 2026, 10:15 AM'),
    A('stage', 'Moved from Proposal to Negotiation', 'deal', 'Licence expansion', 'Ironbridge Engineering', '1 hour ago', 'Dec 15, 2026, 9:32 AM'),
    A('email', 'Sent Ravi the updated licence terms.', 'contact', 'Ravi Menon', 'Atlas Freightways', '2 hours ago', 'Dec 15, 2026, 8:47 AM'),
    A('status', 'Status changed from Lead to Qualified', 'contact', 'Felix Adeyemi', 'Vantage Point Analytics', '3 hours ago', 'Dec 15, 2026, 7:58 AM'),
    A('stage', 'Moved from Negotiation to Won', 'deal', 'Team licences, 15 seats', 'Kingfisher Travel', '21 hours ago', 'Dec 14, 2026, 1:40 PM'),
    A('status', 'Status changed from Qualified to Customer', 'contact', 'Theo Grant', 'Kingfisher Travel', '21 hours ago', 'Dec 14, 2026, 1:40 PM'),
    A('meeting', 'Demo of the analytics add-on for Peter’s team.', 'deal', 'Analytics add-on', 'Summit Outdoor Co.', 'Dec 14', 'Dec 14, 2026, 9:00 AM'),
    A('note', 'Clara asked for two references from payment companies.', 'deal', 'Annual platform subscription', 'Silverline Payments', 'Dec 12', 'Dec 12, 2026, 4:20 PM'),
    A('stage', 'Moved from Negotiation to Won', 'deal', 'Annual platform subscription', 'Foxglove Pharmacy', 'Dec 11', 'Dec 11, 2026, 2:05 PM'),
    A('status', 'Status changed from Qualified to Customer', 'contact', 'Lena Hart', 'Foxglove Pharmacy', 'Dec 11', 'Dec 11, 2026, 2:05 PM'),
  ];

  // Formats (docs/spec.md, "Words and formats")
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = n => {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + n;
  };
  const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
  const fmtDate = iso => {
    const [y, m, d] = iso.split('-').map(Number);
    return y === 2026 ? `${MONTHS[m - 1]} ${d}` : `${MONTHS[m - 1]} ${d}, ${y}`;
  };
  const dueLabel = iso => (iso === TODAY ? 'Today' : fmtDate(iso));
  const initials = name => name.split(' ').map(p => p[0]).join('').slice(0, 2);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  const prob = d => d.prob ?? STAGE[d.stage].prob;
  const expected = d => (d.value * prob(d)) / 100;
  const isOpen = d => OPEN.includes(d.stage);
  const isLate = d => isOpen(d) && d.close < TODAY;
  const inStage = id => deals.filter(d => d.stage === id);
  const summary = list => ({
    count: list.length,
    value: list.reduce((a, d) => a + d.value, 0),
    expected: Math.round(list.reduce((a, d) => a + expected(d), 0)),
  });

  const openDeals = deals.filter(isOpen);
  const board = summary(openDeals);
  const thisMonth = months[11];
  const lastMonth = months[10];
  const figures = {
    openValue: board.value,
    openCount: board.count,
    expected: board.expected,
    wonValue: thisMonth.value,
    wonCount: thisMonth.count,
    lastMonthValue: lastMonth.value,
    change: Math.round((thisMonth.value / lastMonth.value - 1) * 100),
    overdue: followUps.filter(f => f.overdue).length,
    dueSoon: followUps.filter(f => !f.overdue).length,
    yearValue: months.reduce((a, m) => a + m.value, 0),
    yearCount: months.reduce((a, m) => a + m.count, 0),
  };

  // Icons: paths from lucide, which the app will use through lucide-react
  const ICONS = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    pipeline: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
    deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    organizations: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
    meeting: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    status: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    up: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  };
  const TYPE_NAMES = { call: 'Call', email: 'Email', note: 'Note', meeting: 'Meeting', stage: 'Stage change', status: 'Status change' };
  const icon = (name, size = 16) =>
    `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  const marker = (id, size = 14) => {
    if (id === 'won') return `<span class="mk mk-won">${icon('check', size)}</span>`;
    if (id === 'lost') return `<span class="mk mk-lost">${icon('x', size)}</span>`;
    return `<span class="mk mk-dot" style="background:${STAGE[id].color}"></span>`;
  };
  const alertPill = word => `<span class="pill pill-alert">${icon('clock', 12)}${word}</span>`;

  const NAV = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '#dashboard' },
    { id: 'pipeline', label: 'Pipeline', icon: 'pipeline', href: '#pipeline' },
    { id: 'deals', label: 'Deals', icon: 'deals', href: '#' },
    { id: 'contacts', label: 'Contacts', icon: 'contacts', href: '#' },
    { id: 'organizations', label: 'Organizations', icon: 'organizations', href: '#' },
  ];
  const navHTML = () =>
    NAV.map(n => `<a href="${n.href}" data-nav="${n.id}">${icon(n.icon, 18)}<span>${n.label}</span></a>`).join('');

  const tableView = (headers, rows, numeric = []) =>
    `<table class="mini-table"><thead><tr>${headers.map((h, i) => `<th class="${numeric.includes(i) ? 'num' : ''}">${h}</th>`).join('')}</tr></thead>` +
    `<tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${numeric.includes(i) ? 'num' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

  const tableButton = () => `<button class="btn btn-quiet" data-table-toggle aria-pressed="false">${icon('table', 14)}<span>Show as table</span></button>`;

  // Behaviour: tooltips, chart/table toggles, follow-up checkboxes and the two screens
  function initTips() {
    const tip = document.createElement('div');
    tip.id = 'tip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    const show = el => {
      tip.textContent = el.dataset.tip;
      tip.style.display = 'block';
      const r = (el.querySelector('.anchor') || el).getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const x = Math.max(8, Math.min(r.left + r.width / 2 - t.width / 2, innerWidth - t.width - 8));
      let y = r.top - t.height - 8;
      if (y < 8) y = r.bottom + 8;
      tip.style.left = x + 'px';
      tip.style.top = y + 'px';
    };
    const hide = () => { tip.style.display = 'none'; };
    document.addEventListener('mouseover', e => {
      const el = e.target.closest('[data-tip]');
      el ? show(el) : hide();
    });
    document.addEventListener('focusin', e => {
      const el = e.target.closest('[data-tip]');
      el ? show(el) : hide();
    });
    document.addEventListener('scroll', hide, true);
  }

  function init(renderCharts) {
    initTips();
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-table-toggle]');
      if (t) {
        const on = t.closest('.chart-panel').classList.toggle('as-table');
        t.querySelector('span').textContent = on ? 'Show as chart' : 'Show as table';
        t.setAttribute('aria-pressed', String(on));
      }
      const c = e.target.closest('.check');
      if (c) {
        const item = c.closest('[data-followup]');
        const done = item.classList.toggle('done');
        c.setAttribute('aria-checked', String(done));
      }
    });
    const route = () => {
      const id = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
      document.querySelectorAll('[data-screen]').forEach(s => { s.hidden = s.dataset.screen !== id; });
      document.querySelectorAll('[data-nav]').forEach(a => {
        if (a.dataset.nav === id) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
      document.title = `${id === 'pipeline' ? 'Pipeline' : 'Dashboard'} · ${document.body.dataset.mockup} · Accountable`;
      renderCharts();
    };
    addEventListener('hashchange', route);
    let timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(renderCharts, 100); });
    route();
    document.fonts.ready.then(renderCharts);
  }

  window.MOCK = {
    TODAY, STAGES, STAGE, OPEN, deals, months, funnel, followUps, activity, figures, board,
    money, moneyShort, plural, fmtDate, dueLabel, initials, esc, prob, expected, isLate, inStage, summary,
    icon, marker, alertPill, TYPE_NAMES, navHTML, tableView, tableButton, init,
  };
})();
