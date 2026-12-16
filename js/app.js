/* ==========================================================
   EasyPrescribe · Rx OS 2.0 — application logic
   Everything runs in the browser; data lives in localStorage.
   ========================================================== */
(() => {
  'use strict';

  // ── Tiny helpers ─────────────────────────────────────────
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    raw(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
  };
  const isTyping = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoDate = (offsetDays = 0) => { const d = new Date(); d.setDate(d.getDate() + offsetDays); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
  const fmtDate = (ts, withTime) => {
    const d = new Date(ts);
    const s = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    return withTime ? `${s} · ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : s;
  };

  // ── Data ────────────────────────────────────────────────
  const DRUGS = window.EP_DRUGS || [];
  const DUPN = window.EP_DUP_NAMES || {};
  const byName = new Map(DRUGS.map((d) => [d.name.toLowerCase(), d]));

  const ORGANS = {
    brain: { label: 'Brain & nerves', short: 'Brain' },
    eyes: { label: 'Eyes', short: 'Eyes' },
    ent: { label: 'Ear, nose & throat', short: 'ENT' },
    thyroid: { label: 'Thyroid', short: 'Thyroid' },
    lungs: { label: 'Lungs & airways', short: 'Lungs' },
    heart: { label: 'Heart', short: 'Heart' },
    blood: { label: 'Blood & vessels', short: 'Blood' },
    liver: { label: 'Liver', short: 'Liver' },
    stomach: { label: 'Stomach', short: 'Stomach' },
    pancreas: { label: 'Pancreas & metabolism', short: 'Pancreas' },
    kidneys: { label: 'Kidneys', short: 'Kidneys' },
    intestine: { label: 'Intestines', short: 'Gut' },
    bladder: { label: 'Bladder & prostate', short: 'Urinary' },
    skin: { label: 'Skin', short: 'Skin' },
    joints: { label: 'Bones, muscles & joints', short: 'Joints' },
  };
  const ORDER = Object.keys(ORGANS);

  const ACCENTS = { cyan: '#0891b2', violet: '#7c3aed', emerald: '#059669', rose: '#e11d48', ink: '#1e293b' };

  const COMPLAINT_CHIPS = ['Fever', 'Cough', 'Cold / runny nose', 'Sore throat', 'Headache', 'Body ache', 'Acidity', 'Abdominal pain', 'Loose stools', 'Vomiting', 'Giddiness', 'Breathlessness', 'Joint pain', 'Rash / itching', 'Burning urination', 'Fatigue'];
  const ADVICE_CHIPS = ['Drink plenty of fluids', 'Adequate rest', 'Avoid oily & spicy food', 'Steam inhalation twice daily', 'Warm saline gargles', 'Low-salt diet', '30-min brisk walk daily', 'Avoid alcohol & smoking', 'Review with reports', 'Return immediately if symptoms worsen'];

  const DOSE_HINT = { Tab: '1 tab', Cap: '1 cap', Syrup: '5 ml', Susp: '5 ml', Drops: '1 drop', Inhaler: '2 puffs', Respules: '1 respule', Spray: '1 spray / nostril', Inj: '1 vial', Cream: 'Thin layer', Ointment: 'Thin layer', Gel: 'Thin layer', Lotion: 'Apply', Sachet: '1 sachet', Powder: '1 tsp', Mouthwash: '10 ml', Shampoo: 'Apply', Other: '' };
  const TOPICAL = new Set(['Cream', 'Ointment', 'Gel', 'Lotion', 'Shampoo']);
  const CYCLE = [0, 1, 0.5, 2];

  // Interaction / safety rules (reference aid — not exhaustive)
  const RULES = [
    { a: 'qt', min: 2, sev: 'warn', title: 'QT prolongation', text: 'Two or more QT-prolonging drugs — consider an ECG or an alternative.' },
    { a: 'anticoag', b: ['nsaid', 'antiplatelet'], sev: 'danger', title: 'Bleeding risk', text: 'Anticoagulant combined with an antiplatelet or NSAID.' },
    { a: 'antiplatelet', b: ['nsaid'], sev: 'warn', title: 'GI bleeding risk', text: 'Antiplatelet with NSAID; ibuprofen can also blunt low-dose aspirin. Consider gastroprotection.' },
    { a: 'raas', b: ['ksparing', 'potassium'], sev: 'warn', title: 'Hyperkalaemia risk', text: 'RAAS blocker with potassium-sparing diuretic / potassium — monitor K⁺ and creatinine.' },
    { a: 'clopi', b: ['ppi2c19'], sev: 'warn', title: 'Reduced clopidogrel effect', text: 'Omeprazole / esomeprazole inhibit CYP2C19; pantoprazole is usually preferred.' },
    { a: 'serotonergic', min: 2, sev: 'warn', title: 'Serotonin syndrome risk', text: 'Two or more serotonergic drugs.' },
    { a: 'cnsdep', min: 2, sev: 'warn', title: 'Additive sedation', text: 'CNS / respiratory depression risk — counsel the patient; avoid driving.' },
    { all: ['nsaid', 'raas', 'diuretic'], sev: 'warn', title: '“Triple whammy”', text: 'NSAID + RAAS blocker + diuretic raises acute kidney injury risk.' },
    { a: 'antiplatelet', min: 2, sev: 'info', title: 'Dual antiplatelet', text: 'Confirm that dual antiplatelet therapy is intended.' },
    { a: 'thyroxine', b: ['cation'], sev: 'info', title: 'Absorption', text: 'Take levothyroxine 4 h apart from calcium, iron or antacids.' },
    { a: 'chelates', b: ['cation'], sev: 'info', title: 'Absorption', text: 'Separate from calcium, iron or antacids by at least 2 h.' },
  ];
  const ALLERGY_XREF = { aspirin: ['nsaid'], nsaid: ['nsaid', 'aspirin'], nsaids: ['nsaid', 'aspirin'], penicillin: ['penicillin'], penicillins: ['penicillin'], sulfa: ['sulfonamide'], sulpha: ['sulfonamide'], sulfonamide: ['sulfonamide'], cephalosporin: ['cephalosporin'], quinolone: ['fluoroquinolone'], fluoroquinolone: ['fluoroquinolone'], macrolide: ['macrolide'] };

  // ── Icons ───────────────────────────────────────────────
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    layers: '<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="m2 13 10 5 10-5"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7Z"/>',
    message: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.4-4.9A8.5 8.5 0 1 1 20.5 11.5Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.9-.9-.9.8a3.6 3.6 0 0 1-2-2l.8-.9-.9-1.9Z"/>',
    download: '<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 20h14"/>',
    printer: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0Z"/>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    repeat: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
    upload: '<path d="M12 20V9m-4.5 4.5L12 9l4.5 4.5M5 4h14"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const hydrateIcons = (root = document) => $$('i[data-ic]', root).forEach((el) => { if (!el.firstChild) el.innerHTML = ic(el.dataset.ic); });

  // ── State ───────────────────────────────────────────────
  function newRxId() {
    const d = new Date();
    return `RX-${String(d.getFullYear()).slice(2)}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
  function blankRx() {
    return {
      rxId: newRxId(), created: Date.now(),
      patient: { name: '', age: '', ageUnit: 'Y', sex: '', weight: '', phone: '', pid: '' },
      vitals: { bp: '', pulse: '', temp: '', spo2: '' },
      complaints: '', diagnosis: '', allergies: '', tests: '', advice: '', followup: '',
      meds: [],
    };
  }
  function normalizeRx(r) {
    if (!r || typeof r !== 'object') return null;
    const b = blankRx();
    const out = Object.assign(b, r);
    out.patient = Object.assign(blankRx().patient, r.patient || {});
    out.vitals = Object.assign(blankRx().vitals, r.vitals || {});
    out.meds = (r.meds || []).map((m) => Object.assign({ id: uid(), name: '', cls: 'Custom', form: 'Tab', strength: '', dose: '', pattern: [1, 0, 1], sos: false, timing: 'After food', durN: '5', durU: 'days', notes: '', acts: [], watch: [], dup: [], tags: [], weekly: false }, m));
    return out;
  }
  function defaultClinic() {
    // Picks up hospital details saved by EasyPrescribe v1 (same browser).
    return {
      doctor: 'Dr. Your Name', quals: 'MBBS, MD (General Medicine)', specialty: 'Consultant Physician', reg: 'Reg. No. TSMC/00000',
      name: LS.raw('hospitalName') || 'O Hospitals',
      since: LS.raw('sinceValue') || '2000',
      address: LS.raw('hospitalAddress') || 'Plot No. 9, Beside Rythu Bazar, Vanasthalipuram, Hyderabad',
      phone: LS.raw('cellValue') || '', email: '', timings: 'Mon–Sat · 10:00 AM – 8:00 PM',
      logo: LS.raw('logoURL') || '', signature: '', accent: 'cyan', cc: '91',
    };
  }

  const firstVisit = LS.get('ep_draft', null) === null && LS.get('ep_history', []).length === 0;
  let rx = normalizeRx(LS.get('ep_draft', null)) || blankRx();
  let clinic = Object.assign(defaultClinic(), LS.get('ep_clinic', {}));
  let alerts = [];
  const ui = { hover: null, focusOrgan: null, tagging: null, editing: null, ac: [], acIdx: -1, sel: null, pattern: [1, 0, 1], sos: false, timing: 'After food', saved: true };

  // ── Formatting ──────────────────────────────────────────
  const fmtPat = (p) => p.map((x) => (x === 0.5 ? '½' : String(x))).join('-');
  function fmtDur(m) {
    if (m.durU === 'cont') return 'Continue';
    const n = String(m.durN || '').trim();
    if (!n) return '';
    const u = { days: 'day', weeks: 'week', months: 'month' }[m.durU] || m.durU;
    return `${n} ${u}${n === '1' ? '' : 's'}`;
  }
  function qty(m) {
    if (!['Tab', 'Cap'].includes(m.form) || m.sos || m.weekly || m.durU === 'cont') return 0;
    const n = parseFloat(m.durN); if (!n) return 0;
    const perDay = m.pattern.reduce((a, b) => a + b, 0);
    const days = n * ({ days: 1, weeks: 7, months: 30 }[m.durU] || 1);
    return Math.ceil(perDay * days);
  }
  const tempUnit = (t) => { const v = parseFloat(t); return v && v < 45 ? '°C' : '°F'; };
  function fmtAge(p) {
    if (!p.age) return '';
    return `${p.age} ${{ Y: 'y', M: 'mo', D: 'd' }[p.ageUnit] || 'y'}`;
  }
  function fmtFollow(iso) {
    if (!iso) return null;
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((d - today) / 86400000);
    const rel = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : diff > 1 ? `in ${diff} days` : `${-diff} days ago`;
    return { date: d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }), rel };
  }

  // ── Organ state ─────────────────────────────────────────
  function organState(meds) {
    const st = {};
    meds.forEach((m) => {
      (m.acts || []).forEach((o) => { (st[o] = st[o] || { acts: [], watch: [] }).acts.push(m); });
      (m.watch || []).forEach((o) => { (st[o] = st[o] || { acts: [], watch: [] }).watch.push(m); });
    });
    return st;
  }

  // acts vs watch for display — an organ in both shows once, flagged "aw"
  function splitOrgans(m) {
    const acts = m.acts || [];
    const watch = (m.watch || []).filter((o) => !acts.includes(o));
    const both = new Set((m.watch || []).filter((o) => acts.includes(o)));
    return { acts, watch, both };
  }

  // ── Safety alerts ───────────────────────────────────────
  function computeAlerts() {
    const out = [];
    const meds = rx.meds;
    const allergies = (rx.allergies || '').split(/[,;\n/]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.length >= 3);
    meds.forEach((m) => {
      const d = byName.get(m.name.toLowerCase());
      const hay = `${m.name} ${m.cls} ${d ? d.aka : ''} ${(m.dup || []).join(' ')} ${(m.tags || []).join(' ')}`.toLowerCase();
      allergies.forEach((a) => {
        const keys = [a, ...(ALLERGY_XREF[a] || [])];
        if (keys.some((k) => hay.includes(k))) out.push({ sev: 'danger', title: `Allergy match — ${a}`, text: `${m.name} may conflict with the recorded allergy.`, meds: [m.id] });
      });
    });
    const groups = {};
    meds.forEach((m) => (m.dup || []).forEach((g) => { (groups[g] = groups[g] || []).push(m); }));
    Object.entries(groups).forEach(([g, ms]) => {
      if (ms.length > 1) out.push({ sev: g === 'paracetamol' ? 'danger' : 'warn', title: `Duplicate therapy · ${DUPN[g] || g}`, text: ms.map((m) => m.name).join(' + ') + (g === 'paracetamol' ? ' — watch total daily paracetamol.' : ''), meds: ms.map((m) => m.id) });
    });
    const withTag = (t) => meds.filter((m) => (m.tags || []).includes(t));
    RULES.forEach((r) => {
      if (r.min) {
        const ms = withTag(r.a);
        if (ms.length >= r.min) out.push({ sev: r.sev, title: r.title, text: `${ms.map((m) => m.name).join(' + ')}. ${r.text}`, meds: ms.map((m) => m.id) });
      } else if (r.b) {
        const A = withTag(r.a);
        const B = meds.filter((m) => r.b.some((t) => (m.tags || []).includes(t)));
        const pairs = A.flatMap((a) => B.filter((b) => b.id !== a.id).map((b) => [a, b]));
        if (pairs.length) {
          const ids = [...new Set(pairs.flat().map((m) => m.id))];
          const names = [...new Set(pairs.flat().map((m) => m.name))];
          out.push({ sev: r.sev, title: r.title, text: `${names.join(' + ')}. ${r.text}`, meds: ids });
        }
      } else if (r.all) {
        const sets = r.all.map(withTag);
        const ids = new Set(sets.flat().map((m) => m.id));
        if (sets.every((s) => s.length) && ids.size >= 2) out.push({ sev: r.sev, title: r.title, text: r.text, meds: [...ids] });
      }
    });
    meds.filter((m) => m.weekly).forEach((m) => out.push({ sev: 'info', title: `${m.name} · weekly drug`, text: 'Usually dosed once WEEKLY — double-check the schedule and duration.', meds: [m.id] }));
    const order = { danger: 0, warn: 1, info: 2 };
    return out.sort((a, b) => order[a.sev] - order[b.sev]);
  }

  // ── Body map SVG ────────────────────────────────────────
  const SIL = 'M90 63L90 82C80 86 66 86 60 92C52 98 50 108 49 120L44 180L38 244C37 252 36 260 40 264C45 266 47 260 48 252L56 186L62 140L66 128C67 160 70 190 68 214C66 234 64 250 66 262L72 340L74 412C72 420 68 426 74 430L92 430C95 426 94 418 93 412L96 340L100 282L104 340L107 412C106 418 105 426 108 430L126 430C132 426 128 420 126 412L128 340L134 262C136 250 134 234 132 214C130 190 133 160 134 128L138 140L144 186L152 252C153 260 155 266 160 264C164 260 163 252 162 244L156 180L151 120C150 108 148 98 140 92C134 86 120 86 110 82L110 63ZM123 40A23 23 0 1 1 77 40A23 23 0 1 1 123 40Z';
  const VESSELS = '<path d="M104 130L102 86L100 66"/><path d="M104 150L100 196L100 262"/><path d="M100 262L86 290L84 345L84 412"/><path d="M100 262L114 290L116 345L116 412"/><path d="M100 112L70 104L56 128L50 180L43 244"/><path d="M100 112L130 104L144 128L150 180L157 244"/>';
  const SHAPES = {
    lungs: '<path d="M96 104C86 102 76 112 74 130C72 148 76 160 86 160C92 160 96 154 96 146Z"/><path d="M104 104C114 102 124 112 126 130C128 148 124 160 114 160C108 160 104 154 104 146Z"/><path class="deco" fill="none" d="M100 88V108M100 108L90 120M100 108L110 120"/>',
    heart: '<path d="M108 152C97 144 95 135 100 130C103 127 106 128 108 132C110 128 113 127 116 130C121 135 119 144 108 152Z"/>',
    liver: '<path d="M72 170C82 162 104 163 112 169C108 179 96 187 80 189C73 186 70 178 72 170Z"/>',
    stomach: '<path d="M114 166C123 163 131 169 129 181C127 192 115 196 107 190C105 186 109 184 114 183C118 180 118 174 114 173Z"/>',
    pancreas: '<path d="M88 193C96 189 110 189 119 191C118 196 102 198 90 198Z"/>',
    kidneys: '<ellipse cx="80" cy="200" rx="5.5" ry="8.5"/><ellipse cx="120" cy="200" rx="5.5" ry="8.5"/>',
    intestine: '<path d="M82 212Q100 206 118 212Q125 226 118 241Q100 248 82 241Q75 226 82 212Z"/><path class="deco" fill="none" d="M86 220Q93 215 100 220T114 220M86 229Q93 224 100 229T114 229M88 237Q95 232 102 237T113 237"/>',
    bladder: '<ellipse cx="100" cy="257" rx="8" ry="6"/>',
    brain: '<ellipse cx="100" cy="30" rx="16" ry="11"/><path class="deco" fill="none" d="M100 20V40M92 24Q87 30 92 36M108 24Q113 30 108 36"/>',
    eyes: '<circle cx="92" cy="45" r="3"/><circle cx="108" cy="45" r="3"/>',
    ent: '<ellipse cx="77" cy="43" rx="3" ry="5.5"/><ellipse cx="123" cy="43" rx="3" ry="5.5"/><path d="M100 47L97 54H103Z"/>',
    thyroid: '<path d="M100 78C96 72 89 73 89 78C89 83 96 84 100 80C104 84 111 83 111 78C111 73 104 72 100 78Z"/>',
    joints: [[60, 100], [140, 100], [53, 152], [147, 152], [44, 240], [156, 240], [78, 266], [122, 266], [84, 345], [116, 345], [84, 408], [116, 408]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6"/>`).join(''),
  };
  const DRAW_ORDER = ['lungs', 'heart', 'liver', 'stomach', 'pancreas', 'kidneys', 'intestine', 'bladder', 'brain', 'eyes', 'ent', 'thyroid', 'joints'];
  const ANCHOR = { brain: [100, 23, 'r'], eyes: [92, 45, 'l'], ent: [124, 43, 'r'], thyroid: [96, 78, 'l'], lungs: [80, 124, 'l'], heart: [110, 140, 'r'], blood: [50, 180, 'l'], liver: [82, 176, 'l'], stomach: [123, 178, 'r'], pancreas: [112, 194, 'r'], kidneys: [80, 202, 'l'], intestine: [90, 228, 'l'], bladder: [106, 257, 'r'], skin: [159, 214, 'r'], joints: [116, 345, 'r'] };

  function holoSVG() {
    const organs = DRAW_ORDER.map((k) => `<g class="organ" id="org-${k}" data-o="${k}">${SHAPES[k]}</g>`).join('');
    return `<svg class="body" viewBox="-46 0 292 446" role="img" aria-label="Human body organ map">
      <defs>
        <linearGradient id="silFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ef0ff" stop-opacity=".18"/><stop offset=".55" stop-color="#6d5dfc" stop-opacity=".09"/><stop offset="1" stop-color="#3ef0ff" stop-opacity=".03"/></linearGradient>
        <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ef0ff" stop-opacity="0"/><stop offset=".85" stop-color="#3ef0ff" stop-opacity=".3"/><stop offset="1" stop-color="#ffffff" stop-opacity=".8"/></linearGradient>
        <radialGradient id="floorGlow"><stop offset="0" stop-color="#3ef0ff" stop-opacity=".4"/><stop offset="1" stop-color="#3ef0ff" stop-opacity="0"/></radialGradient>
        <pattern id="dotGrid" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#7dd3fc" fill-opacity=".22"/></pattern>
        <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <clipPath id="silClip"><path d="${SIL}"/></clipPath>
      </defs>
      <rect x="-46" y="0" width="292" height="446" fill="url(#dotGrid)"/>
      <ellipse cx="100" cy="434" rx="78" ry="12" fill="url(#floorGlow)"/>
      <ellipse class="ring" cx="100" cy="434" rx="52" ry="7"/>
      <ellipse class="ring r2" cx="100" cy="434" rx="68" ry="10"/>
      <path class="sil" d="${SIL}"/>
      <g class="organ" id="org-blood" data-o="blood">${VESSELS}</g>
      ${organs}
      <g class="organ" id="org-skin" data-o="skin"><path d="${SIL}"/></g>
      <g clip-path="url(#silClip)" pointer-events="none"><rect class="scan" x="-46" y="0" width="292" height="40"/></g>
      <g id="callouts" pointer-events="none"></g>
      <text class="hud" x="-42" y="10">BIO-SCAN // RX OS</text>
      <text class="hud" id="hudRight" x="242" y="10" text-anchor="end">0 SYS</text>
      <text class="hud" x="-42" y="442">ANTERIOR VIEW</text>
      <text class="hud" id="hudRx" x="242" y="442" text-anchor="end"></text>
    </svg>`;
  }

  function paperSVG(st, acc) {
    const attrs = (k) => {
      const a = st[k] && st[k].acts.length, w = st[k] && st[k].watch.length;
      if (k === 'skin') return a ? `fill="none" stroke="${acc}" stroke-width="2.4"` : w ? 'fill="none" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="3 2"' : 'fill="none" stroke="none"';
      if (k === 'blood') return a ? `fill="none" stroke="${acc}" stroke-width="1.8"` : w ? 'fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-dasharray="2 2"' : 'fill="none" stroke="#fbcfd6" stroke-width="1"';
      if (a && w) return `fill="${acc}" fill-opacity=".85" stroke="#f59e0b" stroke-width="1.4"`;
      if (a) return `fill="${acc}" fill-opacity=".88" stroke="${acc}" stroke-width=".8"`;
      if (w) return 'fill="#fdecc8" stroke="#f59e0b" stroke-width="1.1" stroke-dasharray="2 1.5"';
      return 'fill="#e6ebf2" stroke="#b9c5d5" stroke-width=".6"';
    };
    const organs = DRAW_ORDER.map((k) => `<g ${attrs(k)}>${SHAPES[k]}</g>`).join('');
    return `<svg viewBox="30 0 140 446" xmlns="http://www.w3.org/2000/svg"><path d="${SIL}" fill="#f4f7fb" stroke="#cdd6e2" stroke-width=".9"/><g ${attrs('blood')}>${VESSELS}</g>${organs}<g ${attrs('skin')}><path d="${SIL}"/></g></svg>`;
  }

  function callouts(list) {
    const sides = { l: [], r: [] };
    list.forEach((o) => { const a = ANCHOR[o.k]; if (a) sides[a[2]].push({ ...o, x: a[0], y: a[1] }); });
    let out = '';
    ['l', 'r'].forEach((s) => {
      const arr = sides[s].sort((a, b) => a.y - b.y);
      let prev = -99;
      arr.forEach((o) => { o.ly = Math.max(o.y, prev + 14); prev = o.ly; });
      const overflow = prev - 425;
      if (overflow > 0) arr.forEach((o) => { o.ly -= overflow; });
      arr.forEach((o) => {
        const ex = s === 'l' ? 22 : 178, tx = s === 'l' ? 16 : 184;
        out += `<g class="callout ${o.type === 'w' ? 'w' : ''}"><polyline points="${o.x},${o.y} ${ex},${o.ly} ${tx},${o.ly}" fill="none"/><circle cx="${o.x}" cy="${o.y}" r="1.7"/><text x="${s === 'l' ? tx - 3 : tx + 3}" y="${o.ly + 2.8}" text-anchor="${s === 'l' ? 'end' : 'start'}">${ORGANS[o.k].short}</text></g>`;
      });
    });
    return out;
  }

  // ── Rendering: holo ─────────────────────────────────────
  function buildHolo() {
    const stage = $('#holoStage');
    stage.innerHTML = holoSVG() + '<div class="tip" hidden></div>';
    const tip = $('.tip', stage);
    const showTip = (k, x, y) => {
      const s = organState(rx.meds)[k];
      const a = s ? s.acts.map((m) => m.name) : [];
      const w = s ? s.watch.map((m) => m.name) : [];
      tip.innerHTML = `<b>${ORGANS[k].label}</b>${a.length ? `<div>Target: ${esc(a.join(', '))}</div>` : ''}${w.length ? `<div class="amber">Monitor: ${esc(w.join(', '))}</div>` : ''}${!a.length && !w.length ? `<span>${ui.tagging ? 'Tap to tag' : 'No medicines here'}</span>` : ''}`;
      tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.hidden = false;
    };
    stage.addEventListener('mousemove', (e) => {
      const g = e.target.closest('.organ');
      if (!g) { tip.hidden = true; return; }
      const r = stage.getBoundingClientRect();
      showTip(g.dataset.o, e.clientX - r.left, e.clientY - r.top);
    });
    stage.addEventListener('mouseleave', () => { tip.hidden = true; });
    stage.addEventListener('click', (e) => {
      const g = e.target.closest('.organ');
      if (!g) return;
      const k = g.dataset.o;
      if (ui.tagging) { cycleOrganTag(k); return; }
      ui.focusOrgan = ui.focusOrgan === k ? null : k;
      const r = stage.getBoundingClientRect();
      showTip(k, e.clientX - r.left, e.clientY - r.top);
      clearTimeout(showTip.t); showTip.t = setTimeout(() => { tip.hidden = true; }, 2600);
      renderMeds(); renderHolo();
    });
  }

  function renderHolo() {
    const hoverMed = ui.hover && rx.meds.find((m) => m.id === ui.hover);
    const tagMed = ui.tagging && rx.meds.find((m) => m.id === ui.tagging);
    const focusMed = tagMed || hoverMed;
    const full = organState(rx.meds);
    const view = focusMed ? organState([focusMed]) : full;
    const svg = $('#holoStage svg');
    if (!svg) return;
    svg.classList.toggle('tagging', !!tagMed);
    ORDER.forEach((k) => {
      const g = $(`#org-${k}`, svg); if (!g) return;
      const s = view[k];
      g.classList.toggle('acts', !!(s && s.acts.length));
      g.classList.toggle('watch', !!(s && s.watch.length));
      g.classList.toggle('dim', !!focusMed && !s && !tagMed);
      g.classList.toggle('focus', ui.focusOrgan === k && !focusMed);
    });
    const list = ORDER.filter((k) => view[k]).map((k) => ({ k, type: view[k].acts.length ? 'a' : 'w' }));
    $('#callouts', svg).innerHTML = callouts(list);
    const sys = ORDER.filter((k) => full[k] && full[k].acts.length).length;
    const watch = ORDER.filter((k) => full[k] && full[k].watch.length).length;
    $('#hudRight', svg).textContent = `${sys} SYS · ${rx.meds.length} RX`;
    $('#hudRx', svg).textContent = rx.rxId;
    $('#statSys').textContent = sys;
    $('#statWatch').textContent = watch;
    $('#tabBadge').textContent = sys || '';

    // organ list
    const rows = ORDER.filter((k) => full[k]).sort((a, b) => (full[b].acts.length - full[a].acts.length) || (full[b].watch.length - full[a].watch.length));
    $('#organList').innerHTML = rows.length ? rows.map((k) => {
      const s = full[k];
      const a = s.acts.map((m) => esc(m.name)).join(', ');
      const w = s.watch.map((m) => esc(m.name)).join(', ');
      return `<li class="${s.acts.length ? '' : 'w'}" data-o="${k}"><i></i><b>${ORGANS[k].label}</b><span>${a ? a : ''}${a && w ? ' · ' : ''}${w ? `<em class="amber" style="font-style:normal">monitor: ${w}</em>` : ''}</span></li>`;
    }).join('') : '<li class="empty">Add medicines to light up the organs they act on.</li>';

    // tag bar
    const tb = $('#tagbar');
    if (tagMed) {
      tb.hidden = false;
      tb.innerHTML = `${ic('target')}<div>Tagging <b>${esc(tagMed.name)}</b><br><small>tap organ: 1× target · 2× monitor · 3× clear</small></div><button class="btn sm primary" data-act="tagdone">Done</button>`;
    } else tb.hidden = true;
  }

  function cycleOrganTag(k) {
    const m = rx.meds.find((x) => x.id === ui.tagging);
    if (!m) return;
    const inA = m.acts.includes(k), inW = m.watch.includes(k);
    if (!inA && !inW) m.acts.push(k);
    else if (inA) { m.acts = m.acts.filter((x) => x !== k); m.watch.push(k); }
    else m.watch = m.watch.filter((x) => x !== k);
    changed();
  }
  function startTagging(id) {
    ui.tagging = id;
    if (window.matchMedia('(max-width: 900px)').matches) setView('organs');
    renderMeds(); renderHolo();
  }
  function stopTagging() {
    ui.tagging = null;
    if (window.matchMedia('(max-width: 900px)').matches && document.body.dataset.view === 'organs') setView('compose');
    renderMeds(); renderHolo();
  }

  // ── Rendering: compose ──────────────────────────────────
  function organTags(m) {
    const sp = splitOrgans(m);
    const a = sp.acts.map((o) => `<span class="otag ${sp.both.has(o) ? 'aw' : ''}" ${sp.both.has(o) ? 'title="Target · also monitor"' : ''}>${ORGANS[o] ? ORGANS[o].short : o}</span>`).join('');
    const w = sp.watch.map((o) => `<span class="otag w" title="Monitor">${ORGANS[o] ? ORGANS[o].short : o}</span>`).join('');
    if (!a && !w) return `<span class="otag sys">Systemic</span><button type="button" class="tag-hint" data-mact="tag">+ tag site on organ map</button>`;
    return a + (w ? `<span class="muted" style="font-size:10.5px;margin-left:2px">monitor</span>${w}` : '');
  }

  function renderMeds() {
    const list = $('#medList');
    if (!rx.meds.length) {
      list.innerHTML = '<li class="med-empty">No medicines yet — search above, pick one and press <kbd>Enter</kbd>.</li>';
      return;
    }
    const flagged = new Set(alerts.filter((a) => a.sev === 'danger').flatMap((a) => a.meds || []));
    const focusSet = ui.focusOrgan ? new Set(rx.meds.filter((m) => m.acts.includes(ui.focusOrgan) || m.watch.includes(ui.focusOrgan)).map((m) => m.id)) : null;
    list.innerHTML = rx.meds.map((m, i) => {
      const q = qty(m);
      const cls = ['med', ui.editing === m.id ? 'editing' : '', flagged.has(m.id) ? 'flagged' : '', focusSet && focusSet.has(m.id) ? 'hl' : ''].join(' ');
      return `<li class="${cls}" data-id="${m.id}">
        <span class="med-n">${i + 1}</span>
        <div class="med-top"><b>${esc(m.name)}</b>${m.strength ? `<span class="str">${esc(m.strength)}</span>` : ''}<span class="form">${esc(String(m.form).toUpperCase())}</span></div>
        <div class="med-cls">${esc(m.cls)}</div>
        <div class="med-sched"><span class="pat">${fmtPat(m.pattern)}</span>${m.sos ? '<span class="sos">SOS</span>' : ''}${m.dose ? `<span>${esc(m.dose)}</span>` : ''}<span class="dot">•</span><span>${esc(m.timing)}</span>${fmtDur(m) ? `<span class="dot">•</span><span>${esc(fmtDur(m))}</span>` : ''}${q ? `<span class="dot">•</span><span class="mono" style="font-size:11.5px;color:var(--muted)">qty ${q}</span>` : ''}</div>
        <div class="med-org">${organTags(m)}</div>
        ${m.notes ? `<div class="med-note">${esc(m.notes)}</div>` : ''}
        <div class="med-tools">
          <button type="button" class="icon-btn ${ui.tagging === m.id ? 'on' : ''}" data-mact="tag" title="Tag organs on map" aria-label="Tag organs">${ic('target')}</button>
          ${i > 0 ? `<button type="button" class="icon-btn" data-mact="up" title="Move up" aria-label="Move up">${ic('up')}</button>` : ''}
          <button type="button" class="icon-btn" data-mact="edit" title="Edit" aria-label="Edit">${ic('edit')}</button>
          <button type="button" class="icon-btn" data-mact="del" title="Remove" aria-label="Remove">${ic('trash')}</button>
        </div>
      </li>`;
    }).join('');
  }

  function renderAlerts() {
    $('#alerts').innerHTML = alerts.map((a) => `<div class="alert ${a.sev}">${ic(a.sev === 'info' ? 'info' : 'alert')}<b>${esc(a.title)}</b><span>${esc(a.text)}</span></div>`).join('');
  }

  function renderChips() {
    $$('[data-chips]').forEach((box) => {
      const field = box.dataset.chips;
      const list = field === 'complaints' ? COMPLAINT_CHIPS : ADVICE_CHIPS;
      const parts = splitField(field).map((s) => s.toLowerCase());
      box.innerHTML = list.map((t) => `<button type="button" class="${parts.includes(t.toLowerCase()) ? 'on' : ''}" data-chip="${esc(t)}">${esc(t)}</button>`).join('');
    });
  }
  function splitField(field) {
    const v = rx[field] || '';
    return (field === 'advice' ? v.split(/\n/) : v.split(/,\s*/)).map((s) => s.trim()).filter(Boolean);
  }
  function toggleChip(field, text) {
    const parts = splitField(field);
    const i = parts.findIndex((x) => x.toLowerCase() === text.toLowerCase());
    if (i >= 0) parts.splice(i, 1); else parts.push(text);
    rx[field] = parts.join(field === 'advice' ? '\n' : ', ');
    syncInputs(); renderChips(); changed({ light: true });
  }

  function vitalFlags() {
    const v = rx.vitals, f = {};
    const bp = (v.bp || '').match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (bp) f.bp = +bp[1] >= 140 || +bp[2] >= 90 || +bp[1] < 90;
    const pu = parseFloat(v.pulse); if (pu) f.pulse = pu > 100 || pu < 60;
    const t = parseFloat(v.temp); if (t) f.temp = t < 45 ? t >= 38 : t >= 100.4;
    const s = parseFloat(v.spo2); if (s) f.spo2 = s < 95;
    $$('[data-vital]').forEach((el) => el.closest('.vital').classList.toggle('flag', !!f[el.dataset.vital]));
  }

  // ── Rendering: paper ────────────────────────────────────
  function qrText() {
    const p = rx.patient;
    const head = [`${rx.rxId} | ${fmtDate(rx.created)}`, `${clinic.doctor}${clinic.reg ? ' (' + clinic.reg + ')' : ''} - ${clinic.name}`, `Pt: ${p.name || '-'}${p.age || p.sex ? ', ' + [fmtAge(p), p.sex].filter(Boolean).join('/') : ''}`];
    if (rx.diagnosis) head.push(`Dx: ${rx.diagnosis}`);
    const lines = rx.meds.map((m, i) => `${i + 1}. ${m.name} ${m.strength} ${fmtPat(m.pattern)}${m.sos ? ' SOS' : ''} ${fmtDur(m)}`.replace(/\s+/g, ' ').trim());
    let txt = head.join('\n');
    for (let i = 0; i < lines.length; i++) {
      if ((txt + '\n' + lines[i]).length > 420) { txt += `\n+${lines.length - i} more`; break; }
      txt += '\n' + lines[i];
    }
    return txt;
  }
  function qrSVG(text) {
    if (!window.qrcode) return '';
    try {
      window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs['UTF-8'];
      const q = window.qrcode(0, 'L');
      q.addData(text, 'Byte'); q.make();
      return q.createSvgTag({ cellSize: 2, margin: 0 }).replace(/\swidth="[^"]*"/, '').replace(/\sheight="[^"]*"/, '');
    } catch (e) { return ''; }
  }

  function paperHTML() {
    const c = clinic, p = rx.patient, v = rx.vitals;
    const acc = ACCENTS[c.accent] || ACCENTS.cyan;
    const st = organState(rx.meds);
    const initials = (c.name || 'Rx').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    const logo = c.logo ? `<img class="pp-logo" src="${esc(c.logo)}" alt="">` : `<div class="pp-mono">${esc(initials)}</div>`;
    const contact = [c.phone && `Ph: ${c.phone}`, c.email, c.timings].filter(Boolean).map(esc).join('&nbsp;&nbsp;·&nbsp;&nbsp;');
    const ageSex = [fmtAge(p), p.sex].filter(Boolean).join(' / ');
    const cell = (label, val, cls = '') => `<div class="${cls} ${val ? '' : 'empty'}"><small>${label}</small><b>${val ? esc(val) : '—'}</b></div>`;
    const vit = [['BP', v.bp, 'mmHg'], ['Pulse', v.pulse, 'bpm'], ['Temp', v.temp, tempUnit(v.temp)], ['SpO₂', v.spo2, '%']].filter((x) => String(x[1]).trim());
    const chipFor = (m) => { const sp = splitOrgans(m); return sp.acts.map((o) => `<span class="pp-chip ${sp.both.has(o) ? 'aw' : ''}"><i></i>${ORGANS[o] ? ORGANS[o].short : o}${sp.both.has(o) ? ' · monitor' : ''}</span>`).join('') + sp.watch.map((o) => `<span class="pp-chip w"><i></i>Monitor ${ORGANS[o] ? ORGANS[o].short.toLowerCase() : o}</span>`).join(''); };
    const rows = rx.meds.map((m, i) => {
      const q = qty(m);
      const dur = fmtDur(m);
      return `<div class="pp-med">
        <div class="pp-idx">${pad2(i + 1)}</div>
        <div class="pp-mname"><b>${esc(m.name)}</b>${m.strength ? `<span class="str">${esc(m.strength)}</span>` : ''}<span class="form">${esc(m.form)}</span>
          <div class="pp-cls">${esc(m.cls)}</div>
          ${m.notes ? `<div class="pp-note">${esc(m.notes)}</div>` : ''}
          <div class="pp-chips">${chipFor(m)}</div>
        </div>
        <div class="pp-dose"><div class="pp-pat">${m.pattern.map((x) => `<span class="${x > 0 ? 'on' : ''}">${x === 0.5 ? '½' : x}</span>`).join('')}</div><div class="pp-patlbl"><span>MOR</span><span>AFT</span><span>NGT</span></div>${m.dose ? `<div class="pp-dosetxt">${esc(m.dose)}${/^\d/.test(m.dose) ? ' each' : ''}</div>` : ''}${m.sos ? '<div class="pp-sos">SOS · IF NEEDED</div>' : ''}</div>
        <div class="pp-when">${esc(m.timing)}${dur ? `<span>${dur === 'Continue' ? 'Continue' : '× ' + esc(dur)}</span>` : ''}${q ? `<span class="qty">Qty: ${q}</span>` : ''}</div>
      </div>`;
    }).join('');
    const organKeys = ORDER.filter((k) => st[k]);
    const olist = organKeys.map((k) => `<span class="pp-chip ${st[k].acts.length ? '' : 'w'}"><i></i>${ORGANS[k].short}</span>`).join('');
    const sec = (title, val, extra = '') => (String(val || '').trim() ? `<div class="pp-sec ${extra}"><h4>${title}</h4><p>${esc(val)}</p></div>` : '');
    const advice = splitField('advice');
    const fu = fmtFollow(rx.followup);
    const qr = qrSVG(qrText());

    return `<div class="paper acc-${esc(c.accent || 'cyan')}">
      <div class="pp-bar"></div>
      <div class="pp-water">R<small style="font-size:.55em">x</small></div>
      <header class="pp-head">
        <div class="pp-brand">${logo}<div>
          <div class="pp-clinic">${esc(c.name)}</div>
          ${c.since ? `<div class="pp-since">Caring since ${esc(c.since)}</div>` : ''}
          ${c.address ? `<div class="pp-addr">${esc(c.address)}</div>` : ''}
          ${contact ? `<div class="pp-contact">${contact}</div>` : ''}
        </div></div>
        <div class="pp-doc">
          <div class="pp-docname">${esc(c.doctor)}</div>
          ${c.quals ? `<div class="pp-quals">${esc(c.quals)}</div>` : ''}
          ${c.specialty ? `<div class="pp-spec">${esc(c.specialty)}</div>` : ''}
          ${c.reg ? `<div class="pp-reg">${esc(c.reg)}</div>` : ''}
        </div>
      </header>
      <div class="pp-meta">
        ${cell('Patient', p.name + (p.pid ? `  ·  ${p.pid}` : ''))}
        ${cell('Age / Sex', ageSex)}
        ${cell('Weight', p.weight ? `${p.weight} kg` : '')}
        ${cell('Date', fmtDate(rx.created, true))}
        ${cell('Rx ID', rx.rxId, 'pp-rxid')}
      </div>
      ${vit.length ? `<div class="pp-vitals">${vit.map((x) => `<span><em>${x[0]}</em>${esc(x[1])} ${x[2]}</span>`).join('')}</div>` : ''}
      <div class="pp-body">
        <aside class="pp-side">
          ${sec('Chief complaints', rx.complaints)}
          ${sec('Diagnosis', rx.diagnosis)}
          ${sec('Allergies', rx.allergies, 'pp-allergy')}
          ${sec('Investigations', rx.tests)}
          <div class="pp-organ">
            <h4>ORGAN FOCUS</h4>
            ${paperSVG(st, acc)}
            <div class="pp-olegend"><span><i style="background:${acc}"></i>Target</span><span><i style="border:1.4px dashed #f59e0b"></i>Monitor</span></div>
            ${olist ? `<div class="pp-olist">${olist}</div>` : '<div style="font-size:9.5px;color:#94a3b8;margin-top:4px">No organs tagged</div>'}
          </div>
        </aside>
        <main class="pp-main">
          <div class="pp-rx"><span class="glyph">R<sub>x</sub></span><span class="count">${rx.meds.length} medicine${rx.meds.length === 1 ? '' : 's'} prescribed</span></div>
          <div class="pp-th"><span>#</span><span>Medicine</span><span style="text-align:center">Dose</span><span>When · Duration</span></div>
          ${rows || '<div class="pp-empty">Medicines you add will appear here</div>'}
          ${advice.length || fu ? `<div class="pp-advice">
            ${advice.length ? `<div class="pp-sec"><h4>Advice</h4><p>${advice.map((l) => '•  ' + esc(l)).join('\n')}</p></div>` : '<div></div>'}
            ${fu ? `<div class="pp-follow"><small>Follow-up</small><b>${esc(fu.date)}</b><span>${esc(fu.rel)}</span></div>` : ''}
          </div>` : ''}
        </main>
      </div>
      <footer class="pp-foot">
        <div class="pp-qr">${qr ? `<div class="qr">${qr}</div>` : ''}<div><small>Digital Rx</small><span>Scan to read this prescription. Verify Rx ID with the clinic.</span></div></div>
        <div class="pp-sign">${c.signature ? `<img src="${esc(c.signature)}" alt="Signature">` : '<div class="nosig"></div>'}<div class="line"><b>${esc(c.doctor)}</b><span>${esc([c.quals, c.reg].filter(Boolean).join(' · '))}</span></div></div>
      </footer>
      <div class="pp-fine"><span>EASYPRESCRIBE RX OS · ${esc(rx.rxId)}</span><span>VALID ONLY WITH DOCTOR'S SIGNATURE</span></div>
    </div>`;
  }

  let paperTimer = 0;
  let paperRev = 0;
  function renderPaper() {
    paperRev++;
    $('#paperScale').innerHTML = paperHTML();
    fitPaper();
    renderSwatches();
  }
  function fitPaper() {
    const wrap = $('#paperWrap'), sizer = $('#paperSizer'), sc = $('#paperScale');
    const paper = sc.firstElementChild;
    if (!paper || !wrap.clientWidth) return;
    const s = Math.min(1, (wrap.clientWidth - 2) / 794);
    sc.style.transform = `scale(${s})`;
    sizer.style.width = `${794 * s}px`;
    sizer.style.height = `${paper.offsetHeight * s}px`;
  }
  function renderSwatches() {
    $('#accentSwatches').innerHTML = Object.entries(ACCENTS).map(([k, col]) => `<button type="button" data-accent="${k}" class="${clinic.accent === k ? 'on' : ''}" style="background:${col}" title="${k}" aria-label="Accent ${k}"></button>`).join('');
  }

  // ── Change pipeline ─────────────────────────────────────
  function changed(opts = {}) {
    ui.saved = false;
    paperRev++; // invalidates any cached PDF immediately
    LS.set('ep_draft', rx);
    $('#saveState').textContent = 'Draft autosaved';
    alerts = computeAlerts();
    if (!opts.light) renderMeds();
    renderAlerts();
    if (!opts.light) renderHolo();
    vitalFlags();
    $('#pidLabel').textContent = rx.rxId;
    clearTimeout(paperTimer);
    paperTimer = setTimeout(renderPaper, opts.now ? 0 : 90);
  }
  function renderAll() {
    syncInputs(); renderChips(); alerts = computeAlerts();
    renderMeds(); renderAlerts(); renderHolo(); vitalFlags(); renderRecent();
    $('#pidLabel').textContent = rx.rxId;
    renderPaper();
  }

  // ── Binding ─────────────────────────────────────────────
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); let t = o; for (let i = 0; i < ks.length - 1; i++) t = t[ks[i]]; t[ks[ks.length - 1]] = v; };
  function syncInputs() {
    $$('[data-bind]').forEach((el) => { const v = getPath(rx, el.dataset.bind) ?? ''; if (el.value !== v) el.value = v; });
    $$('#sexSeg button').forEach((b) => { const on = rx.patient.sex === b.dataset.sex; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  }
  $$('[data-bind]').forEach((el) => {
    el.addEventListener('input', () => {
      setPath(rx, el.dataset.bind, el.value);
      if (el.closest('[data-chips]') || ['complaints', 'advice'].includes(el.dataset.bind)) renderChips();
      changed({ light: true });
    });
  });
  $('#sexSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    rx.patient.sex = rx.patient.sex === b.dataset.sex ? '' : b.dataset.sex;
    syncInputs(); changed({ light: true });
  });
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-chip]');
    if (c) toggleChip(c.parentElement.dataset.chips, c.dataset.chip);
  });
  $('#followChips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const f = +b.dataset.f;
    rx.followup = f ? isoDate(f) : '';
    syncInputs(); changed({ light: true });
  });

  // ── Medicine form ───────────────────────────────────────
  const medName = $('#medName'), acEl = $('#acList');

  function searchDrugs(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    const scored = [];
    for (const d of DRUGS) {
      const n = d.name.toLowerCase(), a = d.aka.toLowerCase(), c = d.cls.toLowerCase();
      let s = -1, via = '';
      if (n.startsWith(q)) s = 100 - n.length / 100;
      else if (n.split(/[\s+()/-]+/).some((w) => w.startsWith(q))) s = 80;
      else if (a.split(/,\s*/).some((w) => w.startsWith(q))) { s = 75; via = d.aka.split(/,\s*/).find((w) => w.toLowerCase().startsWith(q)); }
      else if (n.includes(q)) s = 60;
      else if (a.includes(q)) { s = 50; via = d.aka.split(/,\s*/).find((w) => w.toLowerCase().includes(q)); }
      else if (q.length >= 3 && c.includes(q)) s = 30;
      if (s >= 0) scored.push({ s, d, via });
    }
    return scored.sort((x, y) => y.s - x.s).slice(0, 8);
  }
  function hl(text, q) {
    const i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0 || !q) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function renderAC() {
    const q = medName.value.trim();
    if (!q) { hideAC(); return; }
    const res = searchDrugs(q);
    ui.ac = res.map((r) => ({ type: 'drug', d: r.d, via: r.via }));
    if (!res.some((r) => r.d.name.toLowerCase() === q.toLowerCase())) ui.ac.push({ type: 'custom', name: q });
    ui.acIdx = 0;
    acEl.innerHTML = ui.ac.map((it, i) => {
      if (it.type === 'custom') return `<div class="ac-item" role="option" data-i="${i}"><div class="ac-custom">Use <b>“${esc(it.name)}”</b> as a custom medicine</div><div class="ac-cls">You can tag its organs on the map</div></div>`;
      const d = it.d;
      const sp = splitOrgans(d);
      const org = sp.acts.map((o) => `<span class="otag ${sp.both.has(o) ? 'aw' : ''}">${ORGANS[o].short}</span>`).join('') + sp.watch.slice(0, 2).map((o) => `<span class="otag w">${ORGANS[o].short}</span>`).join('') || '<span class="otag sys">Systemic</span>';
      return `<div class="ac-item" role="option" data-i="${i}"><div class="ac-name">${hl(d.name, q)}</div><div class="ac-org">${org}</div><div class="ac-cls">${it.via ? `<span class="aka">${esc(it.via)} → </span>` : ''}${esc(d.cls)} · ${esc(d.form)}</div></div>`;
    }).join('');
    acEl.hidden = false;
    paintAC();
  }
  function paintAC() {
    $$('.ac-item', acEl).forEach((el, i) => { el.classList.toggle('on', i === ui.acIdx); if (i === ui.acIdx) el.scrollIntoView({ block: 'nearest' }); });
  }
  function hideAC() { acEl.hidden = true; ui.ac = []; ui.acIdx = -1; }
  function chooseAC(it) {
    if (!it) return;
    if (it.type === 'drug') selectDrug(it.d);
    else { ui.sel = null; medName.value = it.name; hideAC(); renderOrganPreview(); $('#medStrength').focus(); }
  }
  function selectDrug(d) {
    ui.sel = d;
    medName.value = d.name;
    $('#medForm').value = d.form;
    $('#strengthList').innerHTML = d.strengths.map((s) => `<option value="${esc(s)}">`).join('');
    $('#medStrength').value = d.strengths[0] || '';
    $('#medDose').placeholder = DOSE_HINT[d.form] || '';
    if (TOPICAL.has(d.form)) setTiming('Local application');
    else if (ui.timing === 'Local application') setTiming('After food');
    hideAC(); renderOrganPreview();
    const s = $('#medStrength'); s.focus(); s.select();
  }
  function renderOrganPreview() {
    const box = $('#organPreview');
    const d = ui.sel;
    if (!d) {
      const n = medName.value.trim();
      if (n && !byName.get(n.toLowerCase())) { box.hidden = false; box.innerHTML = '<span class="otag sys">Custom</span> Not in library — after adding, tap organs on the map to tag it.'; }
      else box.hidden = true;
      return;
    }
    box.hidden = false;
    const sp = splitOrgans(d);
    const a = sp.acts.map((o) => `<span class="otag ${sp.both.has(o) ? 'aw' : ''}">${ORGANS[o].label}${sp.both.has(o) ? ' (+ monitor)' : ''}</span>`).join('');
    const w = sp.watch.map((o) => `<span class="otag w">${ORGANS[o].label}</span>`).join('');
    box.innerHTML = a || w ? `${a ? 'Targets ' + a : '<span class="otag sys">Systemic</span>'}${w ? ' &nbsp;Monitor ' + w : ''}` : '<span class="otag sys">Systemic</span> Tag the infection / target site on the organ map after adding.';
  }

  medName.addEventListener('input', () => { ui.sel = null; renderAC(); renderOrganPreview(); });
  medName.addEventListener('focus', () => { if (medName.value.trim() && !ui.sel) renderAC(); });
  medName.addEventListener('blur', () => setTimeout(hideAC, 160));
  medName.addEventListener('keydown', (e) => {
    if (acEl.hidden) { if (e.key === 'Enter') { e.preventDefault(); addMed(); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); ui.acIdx = Math.min(ui.acIdx + 1, ui.ac.length - 1); paintAC(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ui.acIdx = Math.max(ui.acIdx - 1, 0); paintAC(); }
    else if (e.key === 'Enter' || e.key === 'Tab') { if (ui.ac.length) { e.preventDefault(); chooseAC(ui.ac[Math.max(ui.acIdx, 0)]); } }
    else if (e.key === 'Escape') { hideAC(); }
  });
  acEl.addEventListener('mousedown', (e) => {
    const it = e.target.closest('.ac-item'); if (!it) return;
    e.preventDefault(); chooseAC(ui.ac[+it.dataset.i]);
  });
  ['#medStrength', '#medDose', '#durN', '#medNotes'].forEach((s) => $(s).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addMed(); } }));
  $('#medForm').addEventListener('change', () => {
    const f = $('#medForm').value;
    $('#medDose').placeholder = DOSE_HINT[f] || '';
    if (TOPICAL.has(f)) setTiming('Local application');
  });

  function syncPatternUI() {
    $$('#pattern button').forEach((b, i) => { const v = ui.pattern[i]; $('b', b).textContent = v === 0.5 ? '½' : v; b.classList.toggle('on', v > 0); });
    const key = ui.pattern.join(',');
    $$('#presets button').forEach((b) => b.classList.toggle('on', b.dataset.p === 'sos' ? ui.sos : b.dataset.p === key));
  }
  $('#pattern').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i;
    ui.pattern[i] = CYCLE[(CYCLE.indexOf(ui.pattern[i]) + 1) % CYCLE.length];
    syncPatternUI();
  });
  $('#presets').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p === 'sos') ui.sos = !ui.sos; else ui.pattern = b.dataset.p.split(',').map(Number);
    syncPatternUI();
  });
  function setTiming(t) { ui.timing = t; $$('#timing button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); }
  $('#timing').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTiming(b.dataset.t); });
  $('#durChips').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = +b.dataset.d;
    if (d === 30) { $('#durN').value = '1'; $('#durU').value = 'months'; } else { $('#durN').value = d; $('#durU').value = 'days'; }
  });

  function medFromDrug(d) {
    return { id: uid(), name: d.name, cls: d.cls, form: d.form, strength: d.strengths[0] || '', dose: '', pattern: [1, 0, 1], sos: false, timing: TOPICAL.has(d.form) ? 'Local application' : 'After food', durN: '5', durU: 'days', notes: '', acts: [...d.acts], watch: [...d.watch], dup: [...d.dup], tags: [...d.tags], weekly: d.weekly };
  }

  function addMed() {
    const name = medName.value.trim();
    if (!name) { medName.classList.remove('flash'); void medName.offsetWidth; medName.classList.add('flash'); medName.focus(); return; }
    const d = (ui.sel && ui.sel.name === name) ? ui.sel : byName.get(name.toLowerCase());
    const prev = ui.editing && rx.meds.find((m) => m.id === ui.editing);
    const keepTags = prev && prev.name === (d ? d.name : name);
    const med = {
      id: prev ? prev.id : uid(),
      name: d ? d.name : name,
      cls: d ? d.cls : (prev && keepTags ? prev.cls : 'Custom medicine'),
      form: $('#medForm').value,
      strength: $('#medStrength').value.trim(),
      dose: $('#medDose').value.trim(),
      pattern: [...ui.pattern], sos: ui.sos, timing: ui.timing,
      durN: $('#durN').value.trim(), durU: $('#durU').value,
      notes: $('#medNotes').value.trim(),
      acts: keepTags ? [...prev.acts] : d ? [...d.acts] : [],
      watch: keepTags ? [...prev.watch] : d ? [...d.watch] : [],
      dup: d ? [...d.dup] : [], tags: d ? [...d.tags] : [], weekly: d ? d.weekly : false,
    };
    if (prev) rx.meds[rx.meds.indexOf(prev)] = med; else rx.meds.push(med);
    rememberRecent(med.name);
    const wasEditing = !!prev;
    resetMedForm();
    changed();
    toast(`${wasEditing ? 'Updated' : 'Added'} ${med.name}`);
    if (!med.acts.length && !med.watch.length && !d) startTagging(med.id);
    medName.focus();
  }
  function resetMedForm() {
    ui.editing = null; ui.sel = null;
    medName.value = ''; $('#medStrength').value = ''; $('#medDose').value = ''; $('#medNotes').value = '';
    $('#strengthList').innerHTML = '';
    $('#organPreview').hidden = true;
    $('#addMed span').textContent = 'Add medicine';
    $('#cancelEdit').hidden = true;
    ui.sos = false;
    syncPatternUI();
  }
  function editMed(m) {
    ui.editing = m.id;
    ui.sel = byName.get(m.name.toLowerCase()) || null;
    medName.value = m.name;
    $('#medForm').value = m.form;
    $('#medStrength').value = m.strength;
    $('#strengthList').innerHTML = ui.sel ? ui.sel.strengths.map((s) => `<option value="${esc(s)}">`).join('') : '';
    $('#medDose').value = m.dose; $('#medNotes').value = m.notes;
    $('#durN').value = m.durN; $('#durU').value = m.durU;
    ui.pattern = [...m.pattern]; ui.sos = m.sos; setTiming(m.timing); syncPatternUI();
    $('#addMed span').textContent = 'Update medicine';
    $('#cancelEdit').hidden = false;
    renderOrganPreview(); renderMeds();
    $('#medCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    medName.focus();
  }
  $('#addMed').addEventListener('click', addMed);
  $('#cancelEdit').addEventListener('click', () => { resetMedForm(); renderMeds(); });

  $('#medList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mact]'); if (!b) return;
    const li = b.closest('.med'); const m = rx.meds.find((x) => x.id === li.dataset.id); if (!m) return;
    const act = b.dataset.mact;
    if (act === 'del') {
      const i = rx.meds.indexOf(m); rx.meds.splice(i, 1);
      if (ui.tagging === m.id) ui.tagging = null;
      if (ui.editing === m.id) resetMedForm();
      changed();
      toast(`Removed ${m.name}`, 'Undo', () => { rx.meds.splice(i, 0, m); changed(); });
    } else if (act === 'edit') editMed(m);
    else if (act === 'up') { const i = rx.meds.indexOf(m); if (i > 0) { [rx.meds[i - 1], rx.meds[i]] = [rx.meds[i], rx.meds[i - 1]]; changed(); } }
    else if (act === 'tag') { if (ui.tagging === m.id) stopTagging(); else startTagging(m.id); }
  });
  $('#medList').addEventListener('mouseover', (e) => {
    const li = e.target.closest('.med'); const id = li ? li.dataset.id : null;
    if (id !== ui.hover) { ui.hover = id; renderHolo(); }
  });
  $('#medList').addEventListener('mouseleave', () => { if (ui.hover) { ui.hover = null; renderHolo(); } });
  $('#organList').addEventListener('mouseover', (e) => {
    const li = e.target.closest('li[data-o]'); const k = li ? li.dataset.o : null;
    if (k !== ui.focusOrgan) { ui.focusOrgan = k; renderHolo(); }
  });
  $('#organList').addEventListener('mouseleave', () => { ui.focusOrgan = null; renderHolo(); });

  function rememberRecent(name) {
    const r = LS.get('ep_recent', []).filter((x) => x !== name);
    r.unshift(name); LS.set('ep_recent', r.slice(0, 10)); renderRecent();
  }
  function renderRecent() {
    const r = LS.get('ep_recent', []);
    $('#recent').innerHTML = r.length ? r.map((n) => `<button type="button" data-recent="${esc(n)}">${esc(n)}</button>`).join('') : '';
  }
  $('#recent').addEventListener('click', (e) => {
    const b = e.target.closest('[data-recent]'); if (!b) return;
    const d = byName.get(b.dataset.recent.toLowerCase());
    if (d) selectDrug(d); else { medName.value = b.dataset.recent; ui.sel = null; renderOrganPreview(); medName.focus(); }
  });

  // ── History & templates ─────────────────────────────────
  function hasContent() { return rx.meds.length || rx.patient.name.trim(); }
  function saveHistory(silent) {
    if (!hasContent()) { if (!silent) toast('Nothing to save yet — add a patient or medicine'); return false; }
    const h = LS.get('ep_history', []);
    const rec = clone(rx); rec.savedAt = Date.now();
    const i = h.findIndex((x) => x.rxId === rx.rxId);
    if (i >= 0) h[i] = rec; else h.unshift(rec);
    if (!LS.set('ep_history', h.slice(0, 300))) { toast('Storage full — export a backup and clear old records'); return false; }
    ui.saved = true; $('#saveState').textContent = 'Saved to history';
    if (!silent) toast('Saved to patient history');
    return true;
  }
  function newRx(skipSave) {
    if (!skipSave && hasContent() && !ui.saved) { saveHistory(true); toast('Previous prescription saved to history'); }
    rx = blankRx(); ui.tagging = null; ui.hover = null; ui.focusOrgan = null;
    resetMedForm(); LS.set('ep_draft', rx); ui.saved = true;
    renderAll();
    $('#pName').focus();
  }

  function openHistory() {
    const draw = (q = '') => {
      const h = LS.get('ep_history', []);
      const ql = q.toLowerCase();
      const items = h.filter((r) => !ql || `${r.patient.name} ${r.patient.phone} ${r.patient.pid} ${r.diagnosis} ${r.rxId}`.toLowerCase().includes(ql));
      $('#histList').innerHTML = items.length ? items.map((r) => `<div class="li" data-rx="${esc(r.rxId)}">
          <div class="li-top"><b>${esc(r.patient.name || 'Unnamed patient')}</b><small>${fmtDate(r.savedAt || r.created, true)}</small></div>
          <p>${esc([[fmtAge(r.patient), r.patient.sex].filter(Boolean).join(' / '), r.diagnosis].filter(Boolean).join(' · ') || '—')}<br><span class="mono" style="font-size:11px">${esc(r.rxId)}</span> · ${r.meds.length} med${r.meds.length === 1 ? '' : 's'}: ${esc(r.meds.map((m) => m.name).slice(0, 4).join(', '))}${r.meds.length > 4 ? '…' : ''}</p>
          <div class="row"><button class="btn sm" data-h="open">${ic('file')}Open</button><button class="btn sm" data-h="repeat">${ic('repeat')}Repeat Rx</button><button class="btn sm ghost danger" data-h="del">${ic('trash')}</button></div>
        </div>`).join('') : `<div class="empty-state">${h.length ? 'No matches.' : 'Saved prescriptions appear here. They save automatically when you print, download or send.'}</div>`;
    };
    openDrawer('Patient history', `
      <input id="histSearch" placeholder="Search name, phone, UHID, diagnosis, Rx ID…" autocomplete="off">
      <div class="list" id="histList"></div>
      <div class="section-label">Backup</div>
      <div class="row" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="expBtn">${ic('download')}Export backup</button><label class="btn sm" style="cursor:pointer">${ic('upload')}Import backup<input type="file" id="impFile" accept="application/json" hidden></label></div>
      <p class="fineprint" style="padding:8px 0 0">Data lives only in this browser. Export a backup regularly or before switching devices.</p>`);
    draw();
    $('#histSearch').addEventListener('input', (e) => draw(e.target.value));
    $('#histList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-h]'); if (!b) return;
      const id = b.closest('[data-rx]').dataset.rx;
      const h = LS.get('ep_history', []);
      const r = h.find((x) => x.rxId === id); if (!r) return;
      if (b.dataset.h === 'open') { if (hasContent() && !ui.saved) saveHistory(true); rx = normalizeRx(clone(r)); ui.saved = true; resetMedForm(); LS.set('ep_draft', rx); renderAll(); closeAll(); toast(`Opened ${r.patient.name || r.rxId}`); }
      else if (b.dataset.h === 'repeat') {
        if (hasContent() && !ui.saved) saveHistory(true);
        const n = blankRx(); n.patient = clone(r.patient); n.allergies = r.allergies; n.diagnosis = r.diagnosis;
        n.meds = r.meds.map((m) => Object.assign(clone(m), { id: uid() }));
        rx = normalizeRx(n); ui.saved = false; resetMedForm(); LS.set('ep_draft', rx); renderAll(); closeAll(); toast('Repeat prescription created — review and print');
      } else if (b.dataset.h === 'del') { LS.set('ep_history', h.filter((x) => x.rxId !== id)); draw($('#histSearch').value); toast('Record deleted'); }
    });
    $('#expBtn').addEventListener('click', () => {
      const data = { app: 'EasyPrescribe', version: 2, exported: new Date().toISOString(), clinic, history: LS.get('ep_history', []), templates: LS.get('ep_templates', []) };
      downloadBlob(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), `EasyPrescribe-backup-${isoDate()}.json`);
    });
    $('#impFile').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (data.app !== 'EasyPrescribe') throw new Error('bad');
        const h = LS.get('ep_history', []); const ids = new Set(h.map((x) => x.rxId));
        (data.history || []).forEach((r) => { if (!ids.has(r.rxId)) h.push(r); });
        h.sort((a, b) => (b.savedAt || b.created) - (a.savedAt || a.created));
        LS.set('ep_history', h);
        const t = LS.get('ep_templates', []); const tn = new Set(t.map((x) => x.id));
        (data.templates || []).forEach((x) => { if (!tn.has(x.id)) t.push(x); });
        LS.set('ep_templates', t);
        draw(); toast(`Imported ${(data.history || []).length} records`);
      } catch (err) { toast('That file is not an EasyPrescribe backup'); }
    });
    setTimeout(() => $('#histSearch').focus(), 50);
  }

  function openTemplates() {
    const draw = () => {
      const t = LS.get('ep_templates', []);
      $('#tplList').innerHTML = t.length ? t.map((x) => `<div class="li" data-tpl="${x.id}">
        <div class="li-top"><b>${esc(x.name)}</b><small>${x.meds.length} meds</small></div>
        <p>${esc(x.meds.map((m) => `${m.name} ${m.strength}`.trim()).join(' · '))}</p>
        <div class="row"><button class="btn sm primary" data-t="apply">${ic('plus')}Add to Rx</button><button class="btn sm ghost danger" data-t="del">${ic('trash')}</button></div>
      </div>`).join('') : '<div class="empty-state">No templates yet.<br>Build a prescription once (e.g. “Viral fever – adult”), then save it here to reuse in one tap.</div>';
    };
    openDrawer('Templates', `<button class="btn primary" id="tplNew" style="width:100%" ${rx.meds.length ? '' : 'disabled'}>${ic('plus')}Save current medicines as template</button><div class="list" id="tplList"></div>`);
    draw();
    $('#tplNew').addEventListener('click', () => {
      openModal('Save template', `<label class="fld"><span>Template name</span><input id="tplName" placeholder="e.g. Viral fever — adult" autocomplete="off"></label><label class="fld"><span>Includes</span><p class="muted" style="margin:0">${esc(rx.meds.map((m) => m.name).join(', '))}</p></label><div class="modal-foot"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="tplSave">${ic('check')}Save template</button></div>`);
      const save = () => {
        const name = $('#tplName').value.trim() || rx.diagnosis || 'Untitled template';
        const t = LS.get('ep_templates', []);
        t.unshift({ id: uid(), name, meds: rx.meds.map((m) => { const c = clone(m); delete c.id; return c; }), created: Date.now() });
        LS.set('ep_templates', t); closeModal(); draw(); toast(`Template “${name}” saved`);
      };
      $('#tplSave').addEventListener('click', save);
      $('#tplName').addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
      setTimeout(() => $('#tplName').focus(), 50);
    });
    $('#tplList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      const id = b.closest('[data-tpl]').dataset.tpl;
      const t = LS.get('ep_templates', []); const x = t.find((y) => y.id === id); if (!x) return;
      if (b.dataset.t === 'apply') { x.meds.forEach((m) => rx.meds.push(Object.assign(clone(m), { id: uid() }))); changed(); closeAll(); toast(`Added ${x.meds.length} medicines from “${x.name}”`); }
      else { LS.set('ep_templates', t.filter((y) => y.id !== id)); draw(); }
    });
  }

  // ── Settings ────────────────────────────────────────────
  function shrinkImage(file, max = 320) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/png'));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function sigPad(canvas, initial) {
    const ctx = canvas.getContext('2d');
    const r = canvas.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    canvas.width = r.width * dpr; canvas.height = r.height * dpr; ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1d4a';
    let drawing = false, last = null, empty = !initial, touched = false;
    if (initial) { const img = new Image(); img.onload = () => { const s = Math.min(r.width / img.width, r.height / img.height); ctx.drawImage(img, (r.width - img.width * s) / 2, (r.height - img.height * s) / 2, img.width * s, img.height * s); }; img.src = initial; }
    const pos = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    canvas.addEventListener('pointerdown', (e) => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drawing) return; const p = pos(e); ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); last = p; empty = false; touched = true; });
    const up = () => { drawing = false; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    return {
      clear() { ctx.clearRect(0, 0, r.width, r.height); empty = true; touched = true; },
      load(src) { this.clear(); const img = new Image(); img.onload = () => { const s = Math.min(r.width / img.width, r.height / img.height); ctx.drawImage(img, (r.width - img.width * s) / 2, (r.height - img.height * s) / 2, img.width * s, img.height * s); empty = false; }; img.src = src; },
      value() { return touched ? (empty ? '' : canvas.toDataURL('image/png')) : initial || ''; },
    };
  }
  function openSettings() {
    const c = clinic;
    const f = (k, label, ph = '', cls = '') => `<label class="fld ${cls}"><span>${label}</span><input data-c="${k}" value="${esc(c[k] || '')}" placeholder="${esc(ph)}"></label>`;
    openModal('Clinic & doctor profile', `
      <div class="section-label" style="margin-top:0">DOCTOR</div>
      <div class="settings-grid">${f('doctor', 'Doctor name', 'Dr. A. Sharma')}${f('quals', 'Qualifications', 'MBBS, MD')}${f('specialty', 'Specialty', 'Consultant Physician')}${f('reg', 'Registration no.', 'Reg. No. …')}</div>
      <div class="section-label">CLINIC</div>
      <div class="settings-grid">${f('name', 'Clinic / hospital name', 'O Hospitals')}${f('since', 'Established (year)', '2000')}${f('address', 'Address', '', 'full')}${f('phone', 'Phone', '')}${f('email', 'Email', '')}${f('timings', 'Timings', 'Mon–Sat · 10 AM – 8 PM')}${f('cc', 'WhatsApp country code', '91')}</div>
      <div class="section-label">BRANDING</div>
      <div class="uploader" id="logoBox">${c.logo ? `<img src="${esc(c.logo)}" alt="">` : '<div class="ph">LOGO</div>'}<div style="flex:1"><b style="font-size:13px">Clinic logo</b><div class="muted" style="font-size:11.5px">PNG / JPG — shown on every prescription</div></div><label class="btn sm">${ic('upload')}Upload<input type="file" id="logoFile" accept="image/*" hidden></label><button class="btn sm ghost" id="logoClear">Remove</button></div>
      <div class="fld" style="margin-top:12px"><span>Signature — draw below or upload <span style="margin-left:auto;display:flex;gap:6px"><label class="btn sm">${ic('upload')}Upload<input type="file" id="sigFile" accept="image/*" hidden></label><button class="btn sm ghost" id="sigClear">Clear</button></span></span><canvas class="sigpad" id="sigPad"></canvas></div>
      <div class="modal-foot"><button class="btn ghost danger" id="wipe" style="margin-right:auto">Reset all data</button><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="setSave">${ic('check')}Save profile</button></div>`);
    let logo = c.logo;
    const pad = sigPad($('#sigPad'), c.signature);
    $('#logoFile').addEventListener('change', async (e) => { const fl = e.target.files[0]; if (!fl) return; logo = await shrinkImage(fl, 320); $('#logoBox').firstElementChild.outerHTML = `<img src="${logo}" alt="">`; });
    $('#logoClear').addEventListener('click', () => { logo = ''; $('#logoBox').firstElementChild.outerHTML = '<div class="ph">LOGO</div>'; });
    $('#sigFile').addEventListener('change', async (e) => { const fl = e.target.files[0]; if (!fl) return; pad.load(await shrinkImage(fl, 600)); });
    $('#sigClear').addEventListener('click', () => pad.clear());
    $('#setSave').addEventListener('click', () => {
      $$('[data-c]').forEach((el) => { clinic[el.dataset.c] = el.value.trim(); });
      clinic.logo = logo; clinic.signature = pad.value();
      clinic.cc = (clinic.cc || '91').replace(/\D/g, '') || '91';
      if (!LS.set('ep_clinic', clinic)) toast('Could not save — images too large');
      closeModal(); renderPaper(); toast('Profile saved');
    });
    $('#wipe').addEventListener('click', () => {
      if (!confirm('Delete ALL prescriptions, templates and the clinic profile from this browser? This cannot be undone.')) return;
      ['ep_draft', 'ep_history', 'ep_templates', 'ep_clinic', 'ep_recent'].forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } });
      clinic = defaultClinic(); closeModal(); newRx(true); toast('All local data cleared');
    });
  }

  // ── Output: print, PDF, WhatsApp ────────────────────────
  function fileName() {
    const n = (rx.patient.name || 'patient').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '');
    return `Rx_${n}_${isoDate()}.pdf`;
  }
  function preparePrint() { $('#printRoot').innerHTML = paperHTML(); }
  window.addEventListener('beforeprint', preparePrint);
  function doPrint() {
    if (!rx.meds.length && !confirm('No medicines added yet. Print anyway?')) return;
    saveHistory(true); preparePrint();
    setTimeout(() => window.print(), 60);
  }
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.html2pdf) return res();
      const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  function downloadBlob(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // Builds the prescription PDF once per revision of the Rx (cached until something changes).
  let pdfCache = null;
  let pdfJob = null;
  async function buildPdf() {
    if (pdfCache && pdfCache.rev === paperRev) return pdfCache;
    if (pdfJob) return pdfJob;
    const rev = paperRev;
    pdfJob = (async () => {
      let holder;
      try {
        await loadScript('vendor/html2pdf.bundle.min.js');
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        holder = document.createElement('div');
        holder.style.cssText = 'position:fixed;left:-12000px;top:0;width:794px;background:#fff';
        holder.innerHTML = paperHTML();
        document.body.appendChild(holder);
        const el = holder.firstElementChild;
        // A single-page Rx is pinned just under A4 height so rounding never spills a blank 2nd page.
        if (el.scrollHeight <= 1123) { el.style.minHeight = '0'; el.style.height = '1120px'; }
        const name = fileName();
        const opt = { margin: 0, filename: name, image: { type: 'jpeg', quality: 0.95 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true }, pagebreak: { mode: ['css', 'legacy'], avoid: '.pp-med' } };
        const blob = await window.html2pdf().set(opt).from(el).outputPdf('blob');
        const pdf = { rev, blob, name, file: new File([blob], name, { type: 'application/pdf' }) };
        pdfCache = pdf;
        return pdf;
      } finally { if (holder) holder.remove(); pdfJob = null; }
    })();
    return pdfJob;
  }
  const canShareFile = (file) => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] })); } catch (e) { return false; } };

  async function doPDF() {
    if (pdfJob) return;
    toast('Building PDF…');
    try {
      const pdf = await buildPdf();
      saveHistory(true);
      const touch = window.matchMedia('(pointer: coarse)').matches;
      if (touch && canShareFile(pdf.file)) {
        try { await navigator.share({ files: [pdf.file] }); }
        catch (e) { if (e.name !== 'AbortError') downloadBlob(pdf.blob, pdf.name); }
      } else { downloadBlob(pdf.blob, pdf.name); toast('PDF downloaded'); }
    } catch (e) {
      console.error(e);
      toast('PDF failed — use Print → “Save as PDF” instead');
    }
  }

  function waText() {
    const p = rx.patient, c = clinic;
    const L = [`*${c.name}*`, `${c.doctor}${c.quals ? ', ' + c.quals : ''}`, '', `Prescription for *${p.name || 'Patient'}*${p.age || p.sex ? ' (' + [fmtAge(p), p.sex].filter(Boolean).join('/') + ')' : ''}`, `${fmtDate(rx.created)} · ${rx.rxId}`];
    if (rx.diagnosis) L.push(`Diagnosis: ${rx.diagnosis}`);
    L.push('');
    rx.meds.forEach((m, i) => {
      L.push(`${i + 1}. *${m.name}* ${m.strength} (${m.form})`.replace(/\s+/g, ' ').trim());
      L.push(`    ${fmtPat(m.pattern)}${m.sos ? ' (only if needed)' : ''}${m.dose ? ' · ' + m.dose : ''} · ${m.timing}${fmtDur(m) ? ' · ' + fmtDur(m) : ''}`);
      if (m.notes) L.push(`    _${m.notes}_`);
    });
    const adv = splitField('advice');
    if (adv.length) { L.push('', '*Advice*'); adv.forEach((a) => L.push(`• ${a}`)); }
    const fu = fmtFollow(rx.followup);
    if (fu) L.push('', `*Follow-up:* ${fu.date}`);
    L.push('', '(1-0-1 = morning-afternoon-night)', c.phone ? `Clinic: ${c.phone}` : '');
    return L.join('\n').trim();
  }
  function waPhone() {
    let ph = (rx.patient.phone || '').replace(/\D/g, '');
    if (ph.length === 10) ph = (clinic.cc || '91') + ph;
    return ph.length >= 8 ? ph : '';
  }
  function waNote() {
    const p = rx.patient;
    return `Hello${p.name ? ' ' + p.name.split(/\s+/)[0] : ''}, your prescription from ${clinic.name} (${clinic.doctor}) is attached as a PDF. Rx ID: ${rx.rxId}.`;
  }

  // WhatsApp: sends the prescription as a PDF document.
  // wa.me links can only carry text, so the PDF goes through the phone's share sheet,
  // or (desktop / patient not in contacts) it is downloaded and the patient's chat is opened.
  async function doWhatsApp() {
    if (!rx.meds.length) { toast('Add at least one medicine first'); return; }
    saveHistory(true);
    const ph = waPhone();
    const p = rx.patient;
    openModal('Send prescription on WhatsApp', `
      <div class="wa-card">
        <div class="wa-file">
          <div class="wa-ico">PDF</div>
          <div class="wa-fmeta"><b id="waName">${esc(fileName())}</b><span id="waMeta"><i class="spin"></i>Creating PDF…</span></div>
        </div>
        <div class="wa-to">${ic('message')}<span>To <b>${esc(p.name || 'Patient')}</b>${ph ? ` · +${esc(ph)}` : ' · <em class="amber">no phone number — add one in Patient for a direct chat</em>'}</span></div>
      </div>
      <div class="wa-actions">
        <button class="btn wa big" id="waShare" disabled hidden>${ic('share')}<span>Share PDF to WhatsApp</span></button>
        <button class="btn big" id="waOpen" disabled>${ic('download')}<span>Download PDF &amp; open ${ph ? 'patient’s chat' : 'WhatsApp'}</span></button>
      </div>
      <ol class="wa-steps" id="waSteps"></ol>
      <button type="button" class="linkish" id="waText">Send as a text message instead</button>`);
    const setSteps = (share) => {
      const el = $('#waSteps'); if (!el) return;
      el.innerHTML = share
        ? `<li>Tap <b>Share PDF to WhatsApp</b>, choose <b>WhatsApp</b>, then pick ${p.name ? esc(p.name) : 'the patient'} → <b>Send</b>.</li>
           <li>Patient not saved in your contacts? Use the second button — the PDF downloads and their chat opens; tap 📎 → <b>Document</b> → pick the PDF.</li>`
        : `<li>Click the button — the PDF downloads and ${ph ? 'the patient’s WhatsApp chat opens' : 'WhatsApp opens'}.</li>
           <li>In the chat, click 📎 (Attach) → <b>Document</b> → choose <b>${esc(fileName())}</b> from Downloads → <b>Send</b>.</li>`;
    };
    setSteps(false);
    $('#waText').addEventListener('click', () => { window.open(`https://wa.me/${ph}?text=${encodeURIComponent(waText())}`, '_blank', 'noopener'); });

    let pdf;
    try { pdf = await buildPdf(); }
    catch (e) {
      console.error(e);
      const m = $('#waMeta'); if (m) m.innerHTML = '<em class="amber">Could not create the PDF — use Print → Save as PDF, then attach it.</em>';
      return;
    }
    if (!$('#waShare')) return; // modal closed while building
    const share = canShareFile(pdf.file);
    $('#waMeta').innerHTML = `${ic('check')}Ready · A4 · ${Math.max(1, Math.round(pdf.blob.size / 1024))} KB`;
    $('#waName').textContent = pdf.name;
    const btnShare = $('#waShare'), btnOpen = $('#waOpen');
    btnShare.hidden = !share; btnShare.disabled = false; btnOpen.disabled = false;
    if (share) btnOpen.classList.add('ghost-line'); else btnOpen.classList.add('wa');
    setSteps(share);
    btnShare.addEventListener('click', async () => {
      try { await navigator.share({ files: [pdf.file] }); toast('Prescription shared'); }
      catch (e) { if (e.name !== 'AbortError') { toast('Sharing failed — use “Download PDF & open chat”'); console.error(e); } }
    });
    btnOpen.addEventListener('click', () => {
      downloadBlob(pdf.blob, pdf.name);
      window.open(`https://wa.me/${ph}?text=${encodeURIComponent(waNote())}`, '_blank', 'noopener');
      toast('PDF downloaded — attach it in the chat with 📎');
    });
  }

  // ── Demo ────────────────────────────────────────────────
  function loadDemo(silent) {
    rx = blankRx();
    Object.assign(rx.patient, { name: 'Ananya Reddy', age: '34', ageUnit: 'Y', sex: 'F', weight: '58', phone: '', pid: 'UHID-20481' });
    Object.assign(rx.vitals, { bp: '118/76', pulse: '96', temp: '101.2', spo2: '97' });
    rx.complaints = 'Fever, Cough, Sore throat';
    rx.diagnosis = 'Acute upper respiratory tract infection';
    rx.allergies = 'Sulfa';
    rx.tests = 'CBC, CRP';
    rx.advice = 'Drink plenty of fluids\nWarm saline gargles\nReturn immediately if symptoms worsen';
    rx.followup = isoDate(5);
    const mk = (name, o) => Object.assign(medFromDrug(byName.get(name.toLowerCase())), o);
    rx.meds = [
      mk('Paracetamol', { strength: '650 mg', pattern: [1, 1, 1], sos: true, durN: '3', notes: 'If temperature above 100 °F · max 3 tablets a day' }),
      mk('Azithromycin', { strength: '500 mg', pattern: [1, 0, 0], durN: '3', acts: ['lungs', 'ent'] }),
      mk('Levocetirizine', { strength: '5 mg', pattern: [0, 0, 1], timing: 'At bedtime', durN: '5' }),
      mk('Pantoprazole', { strength: '40 mg', pattern: [1, 0, 0], timing: 'Empty stomach', durN: '5', notes: '30 minutes before breakfast' }),
      mk('Ondansetron', { strength: '4 mg', pattern: [1, 0, 1], sos: true, timing: 'Before food', durN: '3', notes: 'Only if vomiting' }),
    ];
    resetMedForm(); ui.saved = true; LS.set('ep_draft', rx);
    renderAll();
    if (!silent) toast('Demo patient loaded');
  }

  // ── Drawer / modal / toast ──────────────────────────────
  function openDrawer(title, html) { $('#drawerTitle').textContent = title; $('#drawerBody').innerHTML = html; $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false'); }
  function openModal(title, html) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html; $('#modal').classList.add('open'); $('#modal').setAttribute('aria-hidden', 'false'); }
  function closeModal() { $('#modal').classList.remove('open'); $('#modal').setAttribute('aria-hidden', 'true'); }
  function closeAll() { closeModal(); $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); }
  ['#drawer', '#modal'].forEach((s) => {
    const root = $(s);
    let downOnBackdrop = false; // only a press that starts AND ends on the backdrop closes (protects signature drawing)
    root.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === root; });
    root.addEventListener('click', (e) => {
      const viaBackdrop = e.target === root && downOnBackdrop;
      downOnBackdrop = false;
      if (viaBackdrop || e.target.closest('[data-close]')) { if (s === '#modal') closeModal(); else closeAll(); }
    });
  });
  function toast(msg, action, fn) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
    if (action) $('button', t).addEventListener('click', () => { fn(); t.remove(); });
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), action ? 5000 : 2600);
  }

  // ── Top-level actions ───────────────────────────────────
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'new') newRx();
    else if (a === 'history') openHistory();
    else if (a === 'templates') openTemplates();
    else if (a === 'settings') openSettings();
    else if (a === 'demo') loadDemo();
    else if (a === 'print') doPrint();
    else if (a === 'pdf') doPDF();
    else if (a === 'whatsapp') doWhatsApp();
    else if (a === 'tagdone') stopTagging();
  });
  $('#accentSwatches').addEventListener('click', (e) => {
    const b = e.target.closest('[data-accent]'); if (!b) return;
    clinic.accent = b.dataset.accent; LS.set('ep_clinic', clinic); renderPaper();
  });

  function setView(v) {
    document.body.dataset.view = v;
    $$('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
    window.scrollTo({ top: 0 });
    if (v === 'rx') requestAnimationFrame(fitPaper);
  }
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === 'p') { e.preventDefault(); doPrint(); }
    else if (mod && k === 's') { e.preventDefault(); saveHistory(); }
    else if (mod && e.key === 'Enter') { if ($('#medCard').contains(document.activeElement)) { e.preventDefault(); addMed(); } }
    else if (e.altKey && k === 'n') { e.preventDefault(); newRx(); }
    else if (e.key === '/' && !isTyping(e.target)) { e.preventDefault(); if (window.matchMedia('(max-width: 900px)').matches) setView('compose'); medName.focus(); }
    else if (e.key === 'Escape') { if ($('#modal').classList.contains('open') || $('#drawer').classList.contains('open')) closeAll(); else if (ui.tagging) stopTagging(); else if (ui.editing) { resetMedForm(); renderMeds(); } }
  });

  // ── Voice dictation ─────────────────────────────────────
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  if (!SR) document.body.classList.add('no-speech');
  $$('[data-mic]').forEach((btn) => btn.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    const field = btn.dataset.mic;
    try {
      rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false; rec.continuous = true;
    } catch (e) { toast('Voice input is not available in this browser'); return; }
    btn.classList.add('listening');
    rec.onresult = (ev) => {
      let t = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript;
      t = t.trim(); if (!t) return;
      t = t.charAt(0).toUpperCase() + t.slice(1);
      const cur = (rx[field] || '').trim();
      rx[field] = cur ? cur + (field === 'advice' ? '\n' : field === 'complaints' ? ', ' : ' ') + t : t;
      syncInputs(); renderChips(); changed({ light: true });
    };
    rec.onerror = (ev) => { if (ev.error !== 'no-speech' && ev.error !== 'aborted') toast(`Mic: ${ev.error}`); };
    rec.onend = () => { btn.classList.remove('listening'); rec = null; };
    try { rec.start(); toast('Listening… tap the mic again to stop'); } catch (e) { btn.classList.remove('listening'); rec = null; }
  }));

  // ── Clock & layout ──────────────────────────────────────
  const tick = () => { const d = new Date(); $('#clock').textContent = `${d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })} · ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`; };
  tick(); setInterval(tick, 20000);
  if ('ResizeObserver' in window) new ResizeObserver(() => fitPaper()).observe($('#paperWrap'));
  window.addEventListener('resize', fitPaper);

  // ── Boot ────────────────────────────────────────────────
  hydrateIcons();
  buildHolo();
  setTiming(ui.timing);
  syncPatternUI();
  if (firstVisit) { loadDemo(true); setTimeout(() => toast('Demo patient loaded — press New to start fresh'), 600); }
  else renderAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitPaper);

  // expose a tiny API for testing / power users
  window.EasyPrescribe = { get rx() { return rx; }, get clinic() { return clinic; }, loadDemo, newRx, computeAlerts: () => computeAlerts() };
})();
