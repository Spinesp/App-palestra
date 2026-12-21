/* App Palestra – moduli Palestra e Corsa (dalla 2.2; 2.2.1 inserimento corsa rivisto; 2.2.2 scelta del giorno; 2.2.3 sedute col numero su 40; 2.2.4 niente camminata dopo l'ultima serie; 2.2.5 nome AS GYM e icona nuova; 2.3.0 Corpo: peso, foto e visite del nutrizionista; 2.3.1 tecniche più evidenti; 2.3.2 media della settimana lun-dom) */
(function () {
  'use strict';
  const SEED = window.SEED || null;   // presente solo nell'anteprima privata; su GitHub i dati si caricano da file
  let P = null, CAT = null;
  const KEY = 'apppalestra.v1';
  const VERSION = '2.3.3';

  // ---------- stato ----------
  const QUALITY_PLATES = [20, 15, 10, 5, 2.5];   // indicati da Andreas il 07/12 (forse anche più piccoli: da verificare)
  // 2.0 stile "Strumento": colori dei giorni opachi (acciaio, salvia, ruggine, prugna, ocra)
  const DAYCOL = { '#2F6BFF': '#4F7CAC', '#1F9D55': '#5E9C76', '#E0451F': '#C4683A', '#8B3FD9': '#8A5A9E', '#D9A400': '#C99A2E' };
  const DAYNAME = { upper: '#4F7CAC', lower: '#5E9C76', push: '#C4683A', pull: '#8A5A9E', arms: '#C99A2E' };
  let S = load();
  bindData();
  function bindData() { ensureGyms(S); dayColors(S); ensureRun(S); ensureBody(S); P = S ? S.program : null; CAT = S ? S.catalog : null; }
  function dayColors(st) {
    if (!st || !st.program) return;
    for (const wk of st.program.weeks || []) for (const d of wk.days || []) {
      const c = String(d.color || '').toUpperCase();
      if (DAYCOL[c]) d.color = DAYCOL[c];
      else if (!Object.values(DAYCOL).includes(c)) { const n = DAYNAME[String(d.name || '').toLowerCase()]; if (n) d.color = n; }
    }
  }
  // palestre (1.7): lo storico fatto finora è della Green Theory; Andreas da dicembre 2026 va alla Quality
  function ensureGyms(st) {
    // 1.7.1: la Quality era stata creata con i dischi della Green Theory; se non sono stati cambiati, metti quelli veri
    if (st && st.gyms && !st.fix171) {
      const q = st.gyms.find(g => g.id === 'g2'), gt = st.gyms.find(g => g.id === 'g1');
      if (q && gt && JSON.stringify(q.plates) === JSON.stringify(gt.plates)) q.plates = [...QUALITY_PLATES];
      st.fix171 = true;
    }
    if (!st || st.gyms) return;
    const pl = (st.settings && st.settings.plates) || [15, 5, 2.5];
    st.gyms = [{ id: 'g1', name: 'Green Theory', plates: [...pl] }, { id: 'g2', name: 'Quality', plates: [...QUALITY_PLATES] }];
    st.gymCur = 'g2'; st.fix171 = true;
    for (const s of st.sessions || []) if (s.status === 'active' && !s.gym) s.gym = 'g2';
  }
  function freshState(seed) {
    return {
      v: 2,
      program: seed.program,
      catalog: seed.catalog,
      sessions: seed.history.map(h => JSON.parse(JSON.stringify(h))),
      meta: {},              // per esercizio: {alias, myNote, ladder:[], unilateral, assisted}
      settings: { sound: true, flash: true, autoAdvance: true, bw: 77.5, plates: [15, 5, 2.5] },
      ui: { tab: 'oggi', progWeek: null },
      orderSeq: seed.history.length,
    };
  }
  function load() {
    let st = null;
    try { const raw = localStorage.getItem(KEY); if (raw) st = JSON.parse(raw); } catch (e) { st = null; }
    if (st && !st.program && SEED) { st.program = SEED.program; st.catalog = SEED.catalog; }
    if (st && st.program) { if (st.settings.bw == null) st.settings.bw = 77.5; if (!st.settings.plates) st.settings.plates = [15, 5, 2.5]; return st; }
    return SEED ? freshState(SEED) : null;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Spazio pieno: esporta un backup dalle Impostazioni'); }
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------- utilità ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => (n == null || n === '') ? '–' : (Math.round(n * 100) / 100).toString().replace('.', ',');
  const e1 = (w, r) => r == null ? 0 : (w > 0 ? w * (1 + r / 30) : r);
  const wtxt = w => (w == null || w === 0) ? 'PC' : fmt(w);
  const meta = ex => (S.meta[ex] = S.meta[ex] || {});
  const isAssisted = ex => { const m = S.meta[ex]; return (m && m.assisted != null) ? m.assisted : !!(CAT[ex] && CAT[ex].assisted); };
  // carico effettivo: con l'assistenza della macchina conta il peso corporeo meno l'assistenza
  const loadOf = (ex, w) => isAssisted(ex) ? Math.max(1, (S.settings.bw || 77.5) - (w || 0)) : w;
  const e1x = (ex, w, r) => e1(loadOf(ex, w), r);
  const wtx = (ex, w) => isAssisted(ex) ? (w ? '−' + fmt(w) : 'PC') : wtxt(w);   // 2.1: l'aiuto della macchina col segno meno
  const exName = ex => (S.meta[ex] && S.meta[ex].alias) || ex;
  // palestre: le macchine hanno storico, scala dei pesi e dischi per palestra; i pesi liberi valgono ovunque
  const gymById = id => S.gyms.find(g => g.id === id) || S.gyms[0];
  const gymOf = s => (s && s.gym) || S.gyms[0].id;
  const curGymId = () => { const a = activeSession(); return a ? gymOf(a) : (S.gymCur || S.gyms[0].id); };
  const curGym = () => gymById(curGymId());
  // 1.7.2 (scelta di Andreas): in ogni palestra si riparte da zero per tutti gli esercizi, anche i pesi
  // liberi (profili di resistenza diversi); dall'altra palestra viene solo il peso di partenza suggerito
  const gymScoped = () => true;
  function addLadder(ex, w) {
    const m = meta(ex); const g = curGymId();
    if (gymScoped(ex) && g !== S.gyms[0].id) { m.ladderG = m.ladderG || {}; m.ladderG[g] = [...new Set([...(m.ladderG[g] || []), w])]; }
    else m.ladder = [...new Set([...(m.ladder || []), w])];
  }
  const dayOf = (w, d) => P.weeks[w - 1].days[d];
  const keyOf = (slot, sub) => (sub || slot.ex) + '|' + slot.range;
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const clockTxt = ms => { const t = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0'); };
  const TINT = { '#4F7CAC': '#9DBBDB', '#5E9C76': '#9FCFB0', '#C4683A': '#E5A27F', '#8A5A9E': '#C9A3DA', '#C99A2E': '#E3C46F' };
  const DEEP = { '#4F7CAC': '#3E6690', '#5E9C76': '#457A59', '#C4683A': '#A8552C', '#8A5A9E': '#74488A', '#C99A2E': '#8A6A1C' };
  const deepOf = c => DEEP[String(c || '').toUpperCase()] || '#3A3F45';
  const tintOf = c => TINT[String(c || '').toUpperCase()] || '#C9CCD0';
  const onDay = c => String(c || '').toUpperCase() === '#C99A2E' ? '#111214' : '#FFFFFF';
  const restTxt = s => s >= 60 ? (s % 60 ? (s / 60).toString().replace('.', ',') : s / 60) + ' min' : s + ' s';
  const TECH = { drop: 'Due drop set (~25% ciascuno)', myo: 'Myo-reps', hold: 'Tenuta statica con carico (30 s)' };
  const ICON = {
    check: '<svg class="check" viewBox="0 0 24 24" fill="none" stroke="#4CAF7A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3.5v17l15-8.5z"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="#8FB8CC" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="#E8C76A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5M9 3h6l-1 7 4 3H6l4-3z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="#9BA1A6" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    stopwatch: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4M12 2v3"/></svg>',
    list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  };

  // ---------- storico e record ----------
  function doneSessions() {
    return S.sessions.filter(s => s.status === 'done').sort((a, b) => a.order - b.order);
  }
  // prestazioni passate per una chiave esercizio|range (escluse quelle della sessione attiva)
  // per le macchine solo le sessioni della palestra attuale (other = true: solo quelle delle altre palestre)
  function perfs(key, other) {
    const out = [];
    const since = (S.since || {})[key] || 0;
    const g = curGymId();
    for (const s of doneSessions()) {
      if (s.order < since) continue;
      const day = dayOf(s.week, s.day);
      for (const [si, en] of Object.entries(s.entries)) {
        const slot = day.slots[+si];
        if (!slot || keyOf(slot, en.sub) !== key) continue;
        const scoped = gymScoped(en.sub || slot.ex);
        if (other ? (!scoped || gymOf(s) === g) : (scoped && gymOf(s) !== g)) continue;
        const sets = (en.sets || []).filter(x => x.done && x.r != null);
        if (sets.length) out.push({ s, si: +si, sets, ex: en.sub || slot.ex, note: en.note || en.sessNote || null });
      }
    }
    return out;
  }
  function bestAt(list, i) {
    let best = null;
    for (const p of list) { const x = p.sets[i] || p.sets[p.sets.length - 1]; if (x && x.r != null && (!best || e1x(p.ex, x.w, x.r) > e1x(p.ex, best.w, best.r))) best = x; }
    return best;
  }
  function bestOf(list) {
    let best = null;
    for (const p of list) for (const x of p.sets) if (!best || e1x(p.ex, x.w, x.r) > e1x(p.ex, best.w, best.r)) best = x;
    return best;
  }
  // ---------- DISCHI: bilancieri e macchine a dischi ----------
  const EQUIP = { bar: 'Bilanciere', m2: 'Macchina a dischi, 2 lati', m1: 'Macchina a dischi, 1 lato', none: 'Nessun disegno' };
  function plateCfg(ex, perArm) {
    const q = meta(ex).equip; if (!q || isAssisted(ex)) return null;
    if (perArm && (q.type === 'm2' || q.type === 'm1')) return { mult: 1, base: 0, arm: true };
    if (q.type === 'bar') return { mult: 2, base: q.bar || 0 };
    if (q.type === 'm2') return { mult: 2, base: 0 };
    if (q.type === 'm1') return { mult: 1, base: 0 };
    return null;
  }
  const platesList = () => [...(curGym().plates || S.settings.plates || [15, 5, 2.5])].filter(x => x > 0).sort((a, b) => b - a);
  // pesi per lato ottenibili con i dischi (somme possibili, fino a 200 kg per lato)
  function sideSums() {
    const ps = platesList(); const q = 0.25; const max = Math.round(200 / q);
    const ok = new Uint8Array(max + 1); ok[0] = 1;
    for (let v = 0; v <= max; v++) if (ok[v]) for (const p of ps) { const n = v + Math.round(p / q); if (n <= max) ok[n] = 1; }
    const out = []; for (let v = 0; v <= max; v++) if (ok[v]) out.push(v * q); return out;
  }
  function platesFor(ex, total, perArm) {
    const c = plateCfg(ex, perArm); if (!c || total == null) return null;
    const side = +((total - c.base) / c.mult).toFixed(3);
    if (side < 0) return { side, list: [], rest: side, c };
    const list = []; let r = side;
    for (const p of platesList()) while (r >= p - 0.001) { list.push(p); r = +(r - p).toFixed(3); }
    return { side, list, rest: r, c };
  }
  // converte i pesi già registrati di un esercizio da una configurazione all'altra (es. da "un lato" a totale)
  function convertHist(ex, from, to, skip) {
    const f = w => w == null ? w : +((((w - from.base) / from.mult) * to.mult) + to.base).toFixed(2);
    for (const ss of S.sessions) { const d = dayOf(ss.week, ss.day); if (!d) continue;
      for (const [k, e] of Object.entries(ss.entries || {})) { const sl = d.slots[k]; if (!sl || (e.sub || sl.ex) !== ex) continue;
        for (const x of e.sets || []) { if (skip && skip(x)) continue; x.w = f(x.w); if (x.wL != null) x.wL = f(x.wL); if (x.wR != null) x.wR = f(x.wR); }
        if (e.tech && e.tech.steps) e.tech.steps.forEach(t => { t.w = f(t.w); });
        if (e.recordNew && e.recordNew.w != null) e.recordNew.w = f(e.recordNew.w); } }
    const m = meta(ex); if (m.ladder) m.ladder = m.ladder.map(f);
  }
  function setEquip(ex, q) {
    const m = meta(ex); const old = m.equip; const oldC = plateCfg(ex);
    const raw = { mult: 1, base: 0 };
    m.equip = { type: q.type, bar: q.type === 'bar' ? q.bar : undefined, conv: !!(old && old.conv) };
    const newC = plateCfg(ex);
    if (old && old.convAt) m.equip.convAt = old.convAt;
    if (old && old.convCfg) m.equip.convCfg = old.convCfg;
    if (!m.equip.conv && q.conv && newC) { convertHist(ex, raw, newC); m.equip.conv = true; m.equip.convAt = Date.now(); m.equip.convCfg = newC; }
    else if (m.equip.conv) {
      const from = (old && old.convCfg) || oldC;
      if (from && newC && (from.mult !== newC.mult || from.base !== newC.base)) { convertHist(ex, from, newC); m.equip.convCfg = newC; }
      else if (from && !m.equip.convCfg) m.equip.convCfg = from;   // passando a "nessun disegno" si ricorda com'era convertito
    }
  }
  // annulla la conversione "un lato → totale" fatta per sbaglio (le serie registrate dopo restano come sono)
  function keyOfEx(ex) {
    const s = activeSession(); if (!s) return ex + '|';
    const d = dayOf(s.week, s.day); const k = Object.keys(s.entries).find(k => d.slots[k] && (s.entries[k].sub || d.slots[k].ex) === ex);
    return k != null ? keyOf(d.slots[k], s.entries[k].sub) : ex + '|';
  }
  const cfgOf = q => q.type === 'bar' ? { mult: 2, base: q.bar || 0 } : q.type === 'm2' ? { mult: 2, base: 0 } : q.type === 'm1' ? { mult: 1, base: 0 } : null;
  function unconvert(ex, c) {
    const m = meta(ex); if (!m.equip || !m.equip.conv || !c) return false;
    const at = m.equip.convAt;
    convertHist(ex, c, { mult: 1, base: 0 }, x => x.done && x.ts && at && x.ts > at);
    m.equip.conv = false; delete m.equip.convAt; delete m.equip.convCfg;
    const s = activeSession();
    if (s) { const d = dayOf(s.week, s.day); for (const [k, e] of Object.entries(s.entries)) { const sl = d.slots[k]; if (sl && (e.sub || sl.ex) === ex) e.sets.forEach((x, i) => { if (!x.done) { const g = suggest(sl, i, e.sub); x.w = g.w; x.r = g.r; } }); } }
    return true;
  }
  // disegno del lato da caricare
  const PLATE = { 25: ['#E5484D', 84, 15], 20: ['#3B82F6', 84, 14], 15: ['#F5C542', 76, 13], 10: ['#22A55B', 66, 12], 5: ['#E8EDF5', 50, 10], 2.5: ['#E5484D', 38, 9], 1.25: ['#B9C2D0', 30, 8] };
  function plateSvg(pl) {
    let x = 34; const H = 92, mid = H / 2; let parts = '';
    for (const p of pl.list) {
      const [col, h, w] = PLATE[p] || ['#8995AB', Math.max(26, Math.min(84, 26 + p * 3)), Math.max(8, Math.min(15, 6 + p / 2))];
      parts += `<rect x="${x}" y="${mid - h / 2}" width="${w}" height="${h}" rx="3" fill="${col}" stroke="#121314" stroke-width="1.5"/>`;
      x += w + 2;
    }
    const end = Math.max(x + 22, 150);
    const sleeve = `<rect x="22" y="${mid - 6}" width="${end - 22}" height="12" rx="3" fill="#56647D"/>`;
    const stop = pl.c.mult === 2 && pl.c.base ? `<rect x="6" y="${mid - 4}" width="18" height="8" fill="#56647D"/><rect x="20" y="${mid - 16}" width="10" height="32" rx="2" fill="#8995AB"/>` : `<rect x="16" y="${mid - 20}" width="14" height="40" rx="3" fill="#8995AB"/>`;
    return `<svg class="plate-svg" viewBox="0 0 ${end + 4} ${H}" aria-hidden="true">${sleeve}${stop}${parts}</svg>`;
  }
  function renderPlates(ex, x, prev, side) {
    const m = meta(ex);
    if (isAssisted(ex) || (m.equip && m.equip.type === 'none')) return '';
    if (!m.equip) return side === 'R' ? '' : `<button class="plate-set" data-act="equip">🏋 Disegno dischi · imposta</button>`;
    const val = o => o && (side ? (o['w' + side] ?? o.w) : o.w);
    const pl = platesFor(ex, val(x), !!side);
    if (!pl) return `<button class="plate-set" data-act="equip">🏋 Scrivi il peso per vedere come caricare</button>`;
    const one = pl.c.mult === 1;
    const lbl = side ? (side === 'L' ? 'BRACCIO SINISTRO' : 'BRACCIO DESTRO') : one ? 'SUL LATO' : 'PER LATO';
    const txt = pl.list.length ? pl.list.map(fmt).join(' + ') : 'nessun disco';
    let delta = '';
    if (prev && val(prev) != null) {
      const pp = platesFor(ex, val(prev), !!side); const d = +(pl.side - pp.side).toFixed(2);
      delta = d > 0 ? `Rispetto alla serie prima: aggiungi ${fmt(d)}${one ? '' : ' per lato'}` : d < 0 ? `Rispetto alla serie prima: togli ${fmt(-d)}${one ? '' : ' per lato'}` : 'Stesso carico della serie prima';
    }
    const warn = pl.side < 0 ? `<div class="plate-warn">Il peso è inferiore alla barra (${fmt(pl.c.base)} kg)</div>` : pl.rest > 0.001 ? `<div class="plate-warn">Con i tuoi dischi non si arriva esatti: mancano ${fmt(pl.rest)}${one ? '' : ' per lato'}</div>` : '';
    return `<button class="plates" data-act="equip" aria-label="Come caricare: ${lbl.toLowerCase()} ${txt}">
      ${plateSvg(pl)}<div class="plate-txt"><span class="t">${lbl}${pl.c.base ? ' · barra ' + fmt(pl.c.base) : ''}</span><span class="num">${esc(txt)}</span>${delta ? `<span class="d">${delta}</span>` : ''}${warn}</div></button>`;
  }
  let eqDraft = null;
  function equipSheet(ex) {
    const m = meta(ex);
    if (!eqDraft) eqDraft = { ex, type: (m.equip && m.equip.type) || 'bar', bar: (m.equip && m.equip.bar) || (/EZ/i.test(ex) ? 10 : 20), conv: false };
    const q = eqDraft; const done = m.equip && m.equip.conv;
    const opt = (t, d) => `<button class="opt" data-act="eqtype" data-v="${t}" aria-pressed="${q.type === t}"><span style="width:18px">${q.type === t ? '●' : '○'}</span><div><div style="font-weight:600">${EQUIP[t]}</div><div class="xs sub">${d}</div></div></button>`;
    let h = `<h3>Attrezzo · ${esc(exName(ex))}</h3><div class="small sub" style="margin:-6px 0 12px">Da ora i kg di questo esercizio sono il <b>peso totale</b>; il disegno ti dice come caricarlo.</div>`;
    h += opt('bar', 'Il totale comprende la barra');
    if (q.type === 'bar') h += `<div class="row" style="gap:8px;margin:-2px 0 10px 28px;flex-wrap:wrap"><span class="xs sub">Peso barra</span>${[20, 15, 10].map(b => `<button class="chipbtn ${q.bar === b ? 'on' : ''}" data-act="eqbar" data-v="${b}">${b} kg${b === 10 ? ' (EZ)' : ''}</button>`).join('')}<button class="chipbtn ${[20, 15, 10].includes(q.bar) ? '' : 'on'}" data-act="eqbar" data-v="custom">${[20, 15, 10].includes(q.bar) ? 'Altro…' : fmt(q.bar) + ' kg'}</button></div>`;
    h += opt('m2', 'Chest press, hack squat, leg press… dischi su entrambi i lati');
    h += opt('m1', 'T-bar row e macchine caricate da una parte sola');
    h += `<div class="xs sub" style="margin:-2px 0 10px 28px">Macchine con i bracci indipendenti usate un braccio alla volta: scegli "2 lati" e nel menu ⋯ attiva "Separa lato sinistro e destro": il disegno mostra cosa caricare su ogni braccio.</div>`;
    h += opt('none', 'Pacco pesi a perno, cavi, manubri');
    if (!done && q.type !== 'none') h += `<button class="opt" data-act="eqconv" style="margin-top:6px"><span style="width:18px;font-size:18px">${q.conv ? '☑' : '☐'}</span><div><div style="font-weight:600">Finora ho segnato il peso di un lato</div><div class="xs sub">Converte una volta lo storico in totali (es. 27,5 → ${q.type === 'm1' ? '27,5' : fmt(27.5 * 2 + (q.type === 'bar' ? q.bar : 0))}), così record e suggerimenti restano giusti</div></div></button>`;
    if (done) h += `<div class="xs sub" style="margin:4px 0 6px">Lo storico è già stato convertito in totali.</div><button class="opt" data-act="equndo"><span style="width:18px">↩</span><div><div style="font-weight:600">Ho sbagliato: annulla la conversione</div><div class="xs sub">Riporta lo storico ai pesi di prima (non erano di un lato solo)</div></div></button>`;
    h += `<button class="btn" data-act="eqsave" style="margin-top:6px">Salva</button>`;
    sheet(h);
  }
  function ladderFor(ex) {
    const pc = plateCfg(ex, meta(ex).unilateral);
    if (pc) return sideSums().map(v => +(pc.base + v * pc.mult).toFixed(2));
    const m = meta(ex); const g = curGymId(); const scoped = gymScoped(ex); const first = g === S.gyms[0].id;
    const set = new Set(scoped && !first ? ((m.ladderG || {})[g] || []) : (m.ladder || []));
    for (const s of S.sessions) {
      if (scoped && gymOf(s) !== g) continue;
      const day = dayOf(s.week, s.day);
      for (const [si, en] of Object.entries(s.entries)) {
        const slot = day.slots[+si];
        if (!slot) continue;
        if ((en.sub || slot.ex) !== ex) continue;
        for (const x of en.sets || []) if (x.done && x.w != null) set.add(x.w);
      }
    }
    // palestra nuova senza pesi ancora visti: come riferimento i pesi usati nelle altre palestre
    if (!set.size && !first) { (m.ladder || []).forEach(w => set.add(w)); Object.values(m.ladderG || {}).forEach(l => l.forEach(w => set.add(w)));
      for (const s of S.sessions) { const day = dayOf(s.week, s.day); if (!day) continue;
        for (const [si, en] of Object.entries(s.entries)) { const slot = day.slots[+si]; if (slot && (en.sub || slot.ex) === ex) for (const x of en.sets || []) if (x.done && x.w != null) set.add(x.w); } } }
    return [...set].sort((a, b) => a - b);
  }
  function stepOf(lad) {
    const d = [];
    for (let i = 1; i < lad.length; i++) { const v = +(lad[i] - lad[i - 1]).toFixed(2); if (v > 0) d.push(v); }
    if (!d.length) return 2.5;
    d.sort((a, b) => a - b);
    return d[0];
  }
  function weightUp(ex, w) {
    const lad = ladderFor(ex);
    const st = stepOf(lad);
    const higher = lad.find(x => x > w + 0.001);
    if (higher != null && higher - w <= st * 1.5 + 0.001) return higher;
    return +(w + st).toFixed(2);
  }
  function weightDown(ex, w) {
    const lad = ladderFor(ex);
    const st = stepOf(lad);
    const lower = [...lad].reverse().find(x => x < w - 0.001);
    if (lower != null && w - lower <= st * 1.5 + 0.001) return lower;
    return Math.max(0, +(w - st).toFixed(2));
  }
  function roundToLadder(ex, w) {
    const lad = ladderFor(ex);
    if (!lad.length) return Math.round(w * 2) / 2;
    let best = lad[0];
    for (const x of lad) if (Math.abs(x - w) < Math.abs(best - w)) best = x;
    return best;
  }

  // suggerimento per la serie i: {w, r, rir, why, up}
  function suggest(slot, i, sub) {
    const ex = sub || slot.ex;
    const key = keyOf(slot, sub);
    const list = perfs(key);
    const rir = slot.rir[i] ?? null;
    if (!list.length) return fromOtherGym(slot, i, sub) || { w: null, r: slot.lo, rir, calib: true, why: 'Prima volta: scegli un carico con cui arrivi a ' + slot.range + ' rip. Dopo la prima serie l\'app adegua le altre.' };
    const lastP = list[list.length - 1];
    const last = lastP.sets[i] || lastP.sets[lastP.sets.length - 1];
    const best = bestAt(list, i);   // record della stessa serie (la 2ª si confronta con le 2ª serie)
    const lo = slot.lo, hi = slot.hi;
    if (last.w == null) return { w: null, r: Math.min(hi, (last.r || lo) + 1), rir, why: 'Aggiungi una ripetizione rispetto all\'ultima volta.' };
    if (last.next === 'back' && last.prevW != null) {
      const r = (last.prevR || lo) + 1;
      return { w: last.prevW, r, rir, why: 'L\'ultima volta hai provato ' + fmt(last.w) + ' kg × ' + last.r + ' e hai scelto di tornare a ' + fmt(last.prevW) + ' kg: una ripetizione in più rispetto a prima.', alt: { w: last.w, r: last.r + 1, lbl: 'Resta a ' + fmt(last.w) } };
    }
    if (isAssisted(ex)) return suggestAssisted(ex, list, last, best, lo, hi, rir);
    if (last.r >= hi) {
      if (last.w === 0) return { w: 0, r: last.r + 1, rir, why: 'A corpo libero: una ripetizione in più.' };
      // range chiuso: due strade (salire di peso o aggiungere una ripetizione). Consiglia quella giusta
      // in base alle ripetizioni previste al peso nuovo con la forza dell'ultima volta; l'altra resta sceglibile.
      const next = weightUp(ex, last.w);
      const repsAt = (E, w) => Math.max(1, Math.round(30 * (E / w - 1)));
      // forza di riferimento: l'ultima volta o il migliore di tutte le serie, se più alto
      const top = bestOf(list);
      const Eref = Math.max(e1(last.w, last.r), top && top.w ? e1(top.w, top.r) : 0);
      const pr = repsAt(Eref, next);
      const pct = Math.round((next - last.w) / last.w * 100);
      if (pr >= lo || last.r >= hi + 6) {
        const g = { w: next, r: Math.max(lo, Math.min(pr, hi)), rir, up: true };
        g.why = 'Hai chiuso il range (' + last.r + ' rip). A ' + fmt(next) + ' kg (+' + pct + '%) dovresti fare circa ' + pr + ' rip, dentro il range: consiglio di salire.';
        g.alt = { w: last.w, r: last.r + 1, lbl: 'Resta a ' + fmt(last.w) };
        return g;
      }
      const g = { w: last.w, r: last.r + 1, rir };
      g.why = 'Hai chiuso il range (' + last.r + ' rip), ma a ' + fmt(next) + ' kg (+' + pct + '%) faresti circa ' + pr + ' rip, sotto ' + lo + ': consiglio di restare e aggiungere una ripetizione.';
      g.alt = { w: next, r: repsAt(e1(g.w, g.r), next), lbl: 'Sali a ' + fmt(next) };
      return g;
    }
    if (!last.w) {
      // corpo libero: si confronta solo con le serie a corpo libero
      const bw = Math.max(0, ...list.flatMap(p => p.sets.filter(x => !x.w).map(x => x.r || 0)));
      return { w: last.w, r: Math.max(last.r + 1, bw > last.r ? bw : 0), rir, why: bw > last.r ? 'A corpo libero: obiettivo superare il tuo massimo (' + bw + ' rip).' : 'A corpo libero: una ripetizione in più.' };
    }
    const lastE = e1(last.w, last.r);
    if (best && best.w && e1(best.w, best.r) > lastE + 0.01) {
      const need = Math.floor(30 * (e1(best.w, best.r) / last.w - 1)) + 1;
      const r = Math.min(hi + 2, Math.max(last.r + 1, need));
      return { w: last.w, r, rir, why: 'L\'ultima volta sei calato: stesso peso, obiettivo battere il record (' + wtxt(best.w) + ' × ' + best.r + ').' };
    }
    return { w: last.w, r: Math.min(hi, last.r + 1), rir, why: 'Stesso peso, una ripetizione in più verso ' + hi + '.' };
  }
  // macchina fatta per la prima volta in questa palestra: si parte da quello che si faceva nell'ultima
  // palestra, circa il 10% più leggero e con 1 RIR in più; dopo la prima serie si tara (calibrate)
  const START_CUT = 0.10;
  function fromOtherGym(slot, i, sub) {
    const ex = sub || slot.ex;
    const list = perfs(keyOf(slot, sub), true);
    const lastP = list[list.length - 1]; if (!lastP) return null;
    const last = lastP.sets[i] || lastP.sets[lastP.sets.length - 1];
    const rirP = slot.rir[i] ?? null;
    const rir = rirP != null ? Math.min(3, rirP + 1) : null;
    const where = 'alla ' + gymById(gymOf(lastP.s)).name;
    const was = wtx(ex, last.w) + (isAssisted(ex) || !last.w ? '' : ' kg') + ' × ' + last.r + (last.rir != null ? ' · RIR ' + last.rir : '');
    if (last.w == null || (!last.w && !isAssisted(ex))) return { w: last.w, r: last.r, rir, calib: true, why: 'Prima volta alla ' + curGym().name + '. Ultima volta ' + where + ': ' + was + '.' };
    const L = loadOf(ex, last.w) * (1 - START_CUT);
    const w = isAssisted(ex) ? roundStart(ex, Math.max(0, (S.settings.bw || 77.5) - L), false) : roundStart(ex, L, true);
    const r = Math.max(slot.lo, Math.min(slot.hi, last.r));
    return { w, r, rir, calib: true, other: true, why: 'Prima volta alla ' + curGym().name + '. Ultima volta ' + where + ': ' + was + '. Qui parti ' + (isAssisted(ex) ? 'con più assistenza' : 'più leggero') + ' (−' + Math.round(START_CUT * 100) + '%) e con 1 RIR in più; dopo la prima serie l\'app adegua le altre.' };
  }
  // arrotonda il peso di partenza ai pesi della palestra (in basso; in alto per l'assistenza)
  function roundStart(ex, w, down) {
    const lad = ladderFor(ex);
    if (lad.length) { const c = down ? [...lad].reverse().find(x => x <= w + 0.001) : lad.find(x => x >= w - 0.001); if (c != null) return c; }
    const st = w >= 10 ? 2.5 : 1;
    return Math.max(0, (down ? Math.floor(w / st + 1e-9) : Math.ceil(w / st - 1e-9)) * st);
  }
  // taratura: dopo una serie fatta in una palestra nuova (o la prima volta in assoluto) le serie dopo si
  // ricalcolano da peso, ripetizioni e RIR davvero fatti, verso il centro del range con il RIR del programma
  function calibrate(slot, i, en) {
    const ex = en.sub || slot.ex;
    let x = null, j = i - 1;
    for (; j >= 0; j--) { const y = en.sets[j]; if (y && y.done && y.r != null && y.w != null) { x = y; break; } }
    if (!x || (!x.w && !isAssisted(ex))) return null;
    const tr = slot.rir[i] ?? 1;
    const E = e1x(ex, x.w, x.r + (x.rir ?? tr));
    const repsAt = w => Math.round(30 * (E / loadOf(ex, w) - 1)) - tr;
    let w = x.w, r = repsAt(w);
    if (r > slot.hi || r < slot.lo) {
      const mid = Math.round((slot.lo + slot.hi) / 2);
      const heavier = (r > slot.hi) !== isAssisted(ex);
      let best = w, bestD = Math.abs(r - mid), cur = w;
      for (let k = 0; k < 15; k++) {
        const nx = heavier ? weightUp(ex, cur) : weightDown(ex, cur);
        if (nx === cur || loadOf(ex, nx) <= 0) break;
        cur = nx; const d = Math.abs(repsAt(cur) - mid);
        if (d < bestD) { best = cur; bestD = d; }
      }
      w = best; r = repsAt(w);
    }
    r = Math.max(1, Math.min(slot.hi + 2, r));
    const changed = w !== x.w;
    const why = 'Taratura dalla serie ' + (j + 1) + ' (' + wtx(ex, x.w) + ' × ' + x.r + (x.rir != null ? ' · RIR ' + x.rir : '') + '): ' +
      (changed ? (loadOf(ex, w) > loadOf(ex, x.w) ? 'era leggera, sali a ' : 'era pesante, scendi a ') + wtx(ex, w) + (isAssisted(ex) ? '' : ' kg') + ' per stare in ' + slot.range + ' rip.' : 'peso giusto, punta a ' + r + ' rip con RIR ' + tr + '.');
    return { w, r, rir: tr, up: loadOf(ex, w) > loadOf(ex, x.w), why, calib: true };
  }
  function suggestAssisted(ex, list, last, best, lo, hi, rir) {
    if (last.r >= hi) {
      if (!last.w) return { w: 0, r: last.r + 1, rir, up: true, why: 'Già senza assistenza: una ripetizione in più.' };
      const next = weightDown(ex, last.w);
      const jump = (loadOf(ex, next) - loadOf(ex, last.w)) / loadOf(ex, last.w);
      if (jump <= 0.12 || last.r >= hi + 3) return { w: next, r: lo, rir, up: true, why: 'Hai chiuso il range: togli assistenza (' + (next ? fmt(next) + ' kg' : 'nessuna') + ') e riparti da ' + lo + '.' };
      return { w: last.w, r: last.r + 1, rir, why: 'Togliere assistenza ora è un salto grande: prima aggiungi una ripetizione.' };
    }
    const bE = best ? e1x(ex, best.w, best.r) : 0, lE = e1x(ex, last.w, last.r);
    if (bE > lE + 0.01) {
      const need = Math.floor(30 * (bE / loadOf(ex, last.w) - 1)) + 1;
      return { w: last.w, r: Math.min(hi + 2, Math.max(last.r + 1, need)), rir, why: 'L\'ultima volta sei calato: stessa assistenza, obiettivo battere il record (' + wtx(ex, best.w) + ' × ' + best.r + ').' };
    }
    return { w: last.w, r: Math.min(hi, last.r + 1), rir, why: 'Stessa assistenza, una ripetizione in più verso ' + hi + '.' };
  }
  // obiettivo per la serie i con il peso scelto ora: stesso "sforzo" del suggerimento, ripetizioni ricalcolate
  // obiettivo della serie i tenendo conto delle serie già fatte oggi: se una serie precedente è andata
  // sotto l'obiettivo, quello della serie i si abbassa nella stessa proporzione (mai alzato)
  function suggestToday(slot, i, en) {
    const g = suggest(slot, i, en && en.sub);
    if (g.calib && en && i > 0) { const c = calibrate(slot, i, en); if (c) return c; }
    if (!en || i === 0 || g.w == null || g.r == null) return g;
    const ex = en.sub || slot.ex;
    if (!g.w && !isAssisted(ex)) return g;
    for (let j = i - 1; j >= 0; j--) {
      const x = en.sets[j]; if (!x || !x.done || x.r == null) continue;
      const plan = suggest(slot, j, en.sub); if (plan.w == null || plan.r == null || (!plan.w && !isAssisted(ex))) return g;
      const ratio = e1x(ex, x.w, x.r) / e1x(ex, plan.w, plan.r);
      if (!(ratio < 0.995)) return g;
      let w = g.w, up = g.up;
      const repsAt = ww => Math.max(1, Math.round(30 * (e1x(ex, g.w, g.r) * ratio / loadOf(ex, ww) - 1)));
      let r = repsAt(w);
      if (up && r < slot.lo) { const prevW = isAssisted(ex) ? weightUp(ex, w) : weightDown(ex, w); if (prevW !== w && loadOf(ex, prevW) > 0) { w = prevW; r = repsAt(w); up = false; } }
      if (r >= g.r && w === g.w) return g;
      return { w, r, rir: g.rir, up: false, why: 'La serie ' + (j + 1) + ' di oggi è andata sotto l\'obiettivo (' + wtx(ex, x.w) + ' × ' + x.r + ' invece di ' + wtx(ex, plan.w) + ' × ' + plan.r + '): obiettivo abbassato in proporzione.' };
    }
    return g;
  }
  function targetFor(slot, i, sub, w, en) {
    const ex = sub || slot.ex;
    const g = en ? suggestToday(slot, i, en) : suggest(slot, i, sub);
    if (g.w == null || g.r == null || w == null) return null;
    if (w === g.w) return { w, r: g.r, rir: g.rir, same: true };
    if (g.alt && w === g.alt.w) return { w, r: g.alt.r, rir: g.rir, same: false, alt: true };
    const L = loadOf(ex, w), E = e1x(ex, g.w, g.r);
    if (!(L > 0) || (!g.w && !isAssisted(ex))) return null;
    const r = Math.max(1, Math.min(slot.hi + 4, Math.round(30 * (E / L - 1))));
    return { w, r, rir: g.rir, same: false };
  }
  function retarget(slot, en, i) {
    const x = en.sets[i]; const t = targetFor(slot, i, en.sub, x.w, en);
    if (t) x.r = t.r;
  }
  function fatigue(key) {
    const list = perfs(key);
    if (list.length < 3) return false;
    const v = list.slice(-3).map(p => e1x(p.ex, p.sets[0].w, p.sets[0].r));
    if (list.slice(-3).some(p => !p.sets[0].w && !isAssisted(p.ex))) return false;
    return v[2] < v[1] - 0.01 && v[1] < v[0] - 0.01;
  }
  function warmups(slot, workW) {
    if (isAssisted(slot.ex)) return [];
    const n = parseInt(String(slot.warmup).split('-').pop(), 10) || 0;
    if (!n || !workW) return [];
    // percentuali del programma (PDF, "Workout Breakdown")
    const plan = { 1: [[0.6, 8]], 2: [[0.5, 8], [0.7, 5]], 3: [[0.45, 8], [0.65, 5], [0.85, 3]], 4: [[0.45, 8], [0.6, 5], [0.75, 4], [0.85, 3]] }[Math.min(n, 4)];
    // se la scala dei pesi non ha niente di vicino (es. mai usati pesi leggeri), arrotonda a 2,5 kg
    const lad = ladderFor(slot.ex), st = Math.max(stepOf(lad) * 1.5, 2.5);
    const rw = w => { const x = roundToLadder(slot.ex, w); return Math.abs(x - w) <= st ? x : Math.max(2.5, Math.round(w / 2.5) * 2.5); };
    return plan.map(([p, r]) => ({ w: rw(workW * p), r, p }));
  }

  // ---------- programma: prossimo allenamento ----------
  function sessionFor(w, d) { return S.sessions.find(s => s.week === w && s.day === d && s.status === 'done'); }
  function activeSession() { return S.sessions.find(s => s.status === 'active'); }
  function nextWorkout() {
    // il primo giorno dopo l'ultimo giorno completato, nell'ordine del programma
    let lastIdx = -1, idx = 0;
    const seq = [];
    P.weeks.forEach(wk => wk.days.forEach((d, di) => { if (!d.rest) seq.push({ w: wk.week, d: di }); }));
    seq.forEach((x, i) => { if (sessionFor(x.w, x.d)) lastIdx = i; });
    idx = lastIdx + 1;
    return seq[idx] || null;
  }
  function weekStats(w) {
    const days = P.weeks[w - 1].days.map((d, di) => ({ d, di })).filter(x => !x.d.rest);
    const done = days.filter(x => sessionFor(w, x.di)).length;
    let sets = 0, records = 0;
    for (const s of S.sessions) if (s.week === w && s.status === 'done') {
      for (const en of Object.values(s.entries)) sets += (en.sets || []).filter(x => x.done).length;
      records += s.records || 0;
    }
    return { done, total: days.length, sets, records };
  }

  // ---------- sessione attiva ----------
  function startSession(w, d) {
    const cur = activeSession();
    if (cur) { openWorkout(); return; }
    const day = dayOf(w, d);
    const s = { id: 's' + Date.now(), week: w, day: d, status: 'active', startedAt: Date.now(), entries: {}, seq: day.slots.map((_, i) => i), cur: 0, rest: null, gym: S.gymCur || S.gyms[0].id };
    S.sessions.push(s);
    ensureEntry(s, 0);
    save(); openWorkout();
  }
  function ensureEntry(s, si) {
    if (s.entries[si]) return s.entries[si];
    const slot = dayOf(s.week, s.day).slots[si];
    const en = { sets: [], sub: subFor(s, si), warmDone: false, sessNote: '', tech: null, complete: false };
    fillSets(s, si, en);
    s.entries[si] = en;
    return en;
  }
  // variante da proporre: quella scelta oggi su un altro esercizio uguale, altrimenti quella dell'ultima volta
  function subFor(s, si) {
    const day = dayOf(s.week, s.day); const slot = day.slots[si];
    for (const k of Object.keys(s.entries)) { if (day.slots[k] && day.slots[k].ex === slot.ex) return s.entries[k].sub || null; }
    // prima le sessioni della stessa palestra (le varianti spesso dipendono dalle macchine che ci sono)
    const all = doneSessions(); const g = gymOf(s);
    const list = [...all.filter(x => gymOf(x) !== g), ...all.filter(x => gymOf(x) === g)];
    let any;
    for (let j = list.length - 1; j >= 0; j--) {
      const ss = list[j]; const d = dayOf(ss.week, ss.day); if (!d) continue;
      for (const [k, e] of Object.entries(ss.entries || {})) {
        const sl = d.slots[k]; if (!sl || sl.ex !== slot.ex || !(e.sets || []).some(x => x.done)) continue;
        if (sl.range === slot.range) return e.sub || null;
        if (any === undefined) any = e.sub || null;
      }
      if (any !== undefined) return any;
    }
    return null;
  }
  // varianti scritte a mano già usate per questo esercizio
  function customSubs(ex) {
    const known = new Set(((CAT[ex] || {}).subs || []).map(x => x.name));
    const out = [];
    for (const ss of S.sessions) { const d = dayOf(ss.week, ss.day); if (!d) continue;
      for (const [k, e] of Object.entries(ss.entries || {})) { const sl = d.slots[k];
        if (sl && sl.ex === ex && e.sub && !known.has(e.sub) && !out.includes(e.sub)) out.push(e.sub); } }
    return out;
  }
  // applica la variante anche agli altri esercizi uguali di oggi non ancora iniziati
  function applySub(s, si, sub) {
    const day = dayOf(s.week, s.day); const ex = day.slots[si].ex; let n = 0;
    const en = ensureEntry(s, si); en.sub = sub; fillSets(s, si, en); en.tech = null;
    for (const k of s.seq) { if (k === si || day.slots[k].ex !== ex) continue;
      const e = s.entries[k]; if (e && e.sets.some(x => x.done)) continue;
      if (e) { e.sub = sub; fillSets(s, k, e); e.tech = null; } n++; }
    if (n) toast('Applicata anche a ' + n + (n > 1 ? ' altri esercizi uguali' : ' altro esercizio uguale') + ' di oggi');
  }
  function fillSets(s, si, en) {
    const slot = dayOf(s.week, s.day).slots[si];
    en.sets = [];
    for (let i = 0; i < slot.sets; i++) {
      const g = suggest(slot, i, en.sub);
      en.sets.push({ w: g.w, r: g.r, rir: null, done: false });
    }
  }
  function slotDoneCount(en) { return (en.sets || []).filter(x => x.done).length; }
  function slotComplete(s, si) {
    const en = s.entries[si];
    if (!en) return false;
    const slot = dayOf(s.week, s.day).slots[si];
    const setsDone = slotDoneCount(en) >= slot.sets;
    const tech = techFor(s, si);
    return setsDone && (!tech || (en.tech && en.tech.done));
  }
  function techFor(s, si) { return dayOf(s.week, s.day).slots[si].tech; }
  function nextIncomplete(s, from) {
    const ord = s.seq;
    const pos = ord.indexOf(from);
    for (let k = 1; k <= ord.length; k++) {
      const si = ord[(pos + k) % ord.length];
      if (!slotComplete(s, si)) return si;
    }
    return null;
  }
  function goSlot(si) {
    const s = activeSession(); if (!s) return;
    s.cur = si; ensureEntry(s, si); save(); render();
    window.scrollTo({ top: 0 });
  }
  function completeSet(si, i) {
    const s = activeSession();
    const day = dayOf(s.week, s.day);
    const slot = day.slots[si];
    const en = ensureEntry(s, si);
    const set = en.sets[i];
    if (set.r == null) { toast('Inserisci le ripetizioni'); return; }
    if (set.rir == null) { const g0 = suggestToday(slot, i, en); set.rir = g0.rir ?? slot.rir[i]; }
    set.done = true; set.ts = Date.now();
    if (set.w != null) addLadder(en.sub || slot.ex, set.w);
    unlockAudio();
    delete set.askNext; delete set.next; delete set.prevW; delete set.prevR;
    if (!isAssisted(en.sub || slot.ex) && set.w) {
      const lp = perfs(keyOf(slot, en.sub)).slice(-1)[0];
      const ls = lp && (lp.sets[i] || lp.sets[lp.sets.length - 1]);
      if (ls && ls.w != null && set.w > ls.w && set.r >= slot.lo) { set.askNext = true; set.next = 'keep'; set.prevW = ls.w; set.prevR = ls.r; }
    }
    // le serie successive ancora come da suggerimento si adeguano a com'è andata questa
    for (let k = i + 1; k < en.sets.length; k++) {
      const y = en.sets[k]; if (y.done) continue;
      const base = suggest(slot, k, en.sub); if (y.w !== base.w || y.r !== base.r) continue;
      const adj = suggestToday(slot, k, en); y.w = adj.w; y.r = adj.r;
    }
    // superserie: passa al compagno senza recupero
    if (slot.group) {
      const mates = s.seq.filter(x => day.slots[x].group === slot.group);
      const myDone = slotDoneCount(en);
      const after = mates.slice(mates.indexOf(si) + 1);
      const partner = after.find(m => { const e = ensureEntry(s, m); return slotDoneCount(e) < myDone && slotDoneCount(e) < day.slots[m].sets; });
      if (partner != null) { save(); toast('Superserie → ' + exName(day.slots[partner].ex)); goSlot(partner); return; }
      const restSec = Math.max(...mates.map(m => day.slots[m].rest));
      const back = mates.find(m => slotDoneCount(ensureEntry(s, m)) < day.slots[m].sets);
      startRest(restSec, si);
      if (back != null) { s.cur = back; ensureEntry(s, back); }
      save(); render(); return;
    }
    const allDone = slotDoneCount(en) >= slot.sets;
    if (allDone && slot.tech && !en.tech) { en.tech = newTech(slot, en); s.rest = null; save(); render(); return; }
    startRest(slot.rest, si);
    save(); render();
  }
  function newTech(slot, en) {
    const last = [...en.sets].reverse().find(x => x.done) || {};
    const ex = en.sub || slot.ex;
    if (slot.tech === 'drop') {
      const d1 = last.w ? roundDown(ex, last.w * 0.75) : null;
      const d2 = d1 ? roundDown(ex, d1 * 0.75) : null;
      return { type: 'drop', steps: [{ w: d1, r: Math.max(4, (last.r || 8) - 2), done: false }, { w: d2, r: Math.max(4, (last.r || 8) - 3), done: false }], done: false };
    }
    // myo-reps (programma): 5 s di pausa, poi 2 ripetizioni; si ripete finché non se ne completano più 2
    if (slot.tech === 'myo') return { type: 'myo', v: 2, w: last.w ?? null, r: 2, mini: [], endAt: Date.now() + 5000, done: false };
    // tenuta statica (programma): 30 s nella posizione più bassa, polpacci in allungamento sotto carico
    return { type: 'hold', w: last.w ?? null, sec: 30, endAt: null, held: null, done: false };
  }
  function finishTech(s, si, skipped) {
    const en = ensureEntry(s, si); const slot = dayOf(s.week, s.day).slots[si];
    en.tech.done = true; en.tech.endAt = null; if (skipped) en.tech.skipped = true;
    startRest(slot.rest, si); unlockAudio();
  }
  // conto alla rovescia delle tecniche (pausa dei myo-reps, tenuta statica)
  let techIv = null;
  function ensureTechTick() {
    if (techIv) return;
    techIv = setInterval(() => {
      const s = activeSession(); const t = s && s.entries[s.cur] && s.entries[s.cur].tech;
      if (!t || t.done || !t.endAt) { clearInterval(techIv); techIv = null; return; }
      const left = (t.endAt - Date.now()) / 1000;
      const el = $('#tech-time'); if (el) el.textContent = Math.max(0, Math.ceil(left));
      const rg = $('#tech-ring'); if (rg) rg.setAttribute('stroke-dasharray', `${Math.max(0, 302 * left / (t.type === 'myo' ? 5 : (t.sec || 30)))} 302`);
      if (t.type === 'hold' && left <= 10 && left > 9.7) alertWarn();
      if (left <= 0) {
        clearInterval(techIv); techIv = null;
        if (t.type === 'myo') { t.endAt = null; alertWarn(); }
        else { t.held = t.sec; alertEnd(); }
        save(); render();
      }
    }, 200);
  }
  function roundDown(ex, w) {
    const lad = ladderFor(ex).filter(x => x <= w + 0.001);
    return lad.length ? lad[lad.length - 1] : Math.floor(w * 2) / 2;
  }

  // ---------- recupero ----------
  let tick = null, warned = false;
  function startRest(sec, si) {
    const s = activeSession();
    if (!sec) { s.rest = null; return; }
    s.rest = { endAt: Date.now() + sec * 1000, total: sec, slot: si };
    warned = false;
    ensureTick();
  }
  function ensureTick() {
    if (tick) return;
    tick = setInterval(onTick, 250);
  }
  function onTick() {
    const s = activeSession();
    if (!s || !s.rest) { clearInterval(tick); tick = null; return; }
    const left = (s.rest.endAt - Date.now()) / 1000;
    const t = $('#rest-time'); const f = $('#rest-fill');
    if (t) t.textContent = mmss(left);
    if (f) f.style.width = Math.max(0, Math.min(100, 100 * left / s.rest.total)) + '%';
    const lr = $('#live-rest'); if (lr) lr.textContent = mmss(left);
    const rb = $('#rest-big'); if (rb) rb.textContent = mmss(left);
    const rd = $('#rest-dock'); if (rd) rd.textContent = mmss(left);
    const nc = $('#next-cd'); if (nc) nc.textContent = mmss(left);
    const rr = $('#rest-ring'); if (rr) rr.setAttribute('stroke-dasharray', `${Math.max(0, 339 * left / s.rest.total)} 339`);
    if (left <= 10 && left > 0 && !warned) { warned = true; alertWarn(); }
    if (left <= 0) endRest(true);
  }
  function endRest(natural) {
    const s = activeSession(); if (!s || !s.rest) return;
    s.rest = null;
    if (natural) {
      alertEnd();
      if (S.settings.autoAdvance && slotComplete(s, s.cur)) {
        const n = nextIncomplete(s, s.cur);
        if (n != null) { s.cur = n; ensureEntry(s, n); toast('Avanti: ' + exName(dayOf(s.week, s.day).slots[n].ex)); }
      }
    }
    save(); render();
  }
  // ---------- avvisi: suono, lampeggio, vibrazione ----------
  // Il suono passa da un elemento <audio> (non dalla Web Audio), così su iPhone si sente anche con il silenzioso.
  function wavBeeps(list) {
    const rate = 22050; let total = 0; list.forEach(b => { total += b.d + (b.gap || 0); });
    const n = Math.ceil(total * rate), buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    let t0 = 0;
    for (const b of list) {
      const len = Math.floor(b.d * rate), start = Math.floor(t0 * rate);
      for (let i = 0; i < len && start + i < n; i++) {
        const env = Math.min(1, i / 200, (len - i) / 400);
        v.setInt16(44 + (start + i) * 2, Math.sin(2 * Math.PI * b.f * i / rate) * 0.8 * env * 32767, true);
      }
      t0 += b.d + (b.gap || 0);
    }
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  const SND = {};
  let audioReady = false;
  function unlockAudio() {
    if (audioReady) return;
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      SND.warn = new Audio(wavBeeps([{ f: 880, d: 0.15 }]));
      SND.end = new Audio(wavBeeps([{ f: 880, d: 0.18, gap: 0.08 }, { f: 880, d: 0.18, gap: 0.08 }, { f: 1175, d: 0.35 }]));
      for (const a of Object.values(SND)) { a.preload = 'auto'; a.volume = 0; a.play().then(() => { a.pause(); a.currentTime = 0; a.volume = 1; }).catch(() => { a.volume = 1; }); }
      audioReady = true;
    } catch (e) { audioReady = false; }
  }
  function play(name) {
    const a = SND[name]; if (!a) return;
    try { a.currentTime = 0; a.volume = 1; a.play().catch(() => {}); } catch (e) { /* niente suono */ }
  }
  // vibrazione: su iPhone il web non può vibrare davvero; si usa il "tocco" dell'interruttore di sistema dove iOS lo permette
  let hapticEl = null;
  function haptic() {
    try {
      if (navigator.vibrate) { navigator.vibrate(120); return; }
      if (!hapticEl) {
        hapticEl = document.createElement('label'); hapticEl.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
        hapticEl.innerHTML = '<input type="checkbox" switch>'; document.body.appendChild(hapticEl);
      }
      hapticEl.click();
    } catch (e) { /* non supportato */ }
  }
  function flash(times, ms) {
    const d = document.createElement('div'); d.className = 'flash';
    d.style.animation = `flash ${ms}ms ease-out ${times}`; document.body.appendChild(d);
    setTimeout(() => d.remove(), times * ms + 100);
  }
  function alertWarn() {
    if (S.settings.sound) play('warn');
    if (S.settings.flash) flash(3, 180);
    if (S.settings.vibe !== false) haptic();
  }
  function alertEnd() {
    if (S.settings.sound) play('end');
    if (S.settings.flash) flash(5, 180);
    if (S.settings.vibe !== false) haptic();
  }
  function beep() { play('warn'); }

  // schermo sempre acceso durante l'allenamento
  let wake = null;
  async function keepAwake(on) {
    try {
      if (on && !wake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!on && wake) { await wake.release(); wake = null; }
    } catch (e) { wake = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S) { if (activeSession()) keepAwake(true); onTick(); render(); }
  });

  // ---------- UI di base ----------
  let view = 'tabs'; // 'tabs' | 'workout' | 'summary'
  let summary = null;
  function openWorkout() { view = 'workout'; render(); window.scrollTo({ top: 0 }); }
  function toast(msg, actLabel, fn) {
    const old = $('.toast'); if (old) old.remove();
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    if (actLabel) {
      const b = document.createElement('button'); b.textContent = actLabel;
      b.style.cssText = 'margin-left:12px;font-weight:800;color:#4F7CAC;text-decoration:underline;min-height:32px';
      b.addEventListener('click', ev => { ev.stopPropagation(); t.remove(); fn(); });
      t.appendChild(b); t.style.pointerEvents = 'auto';
    }
    document.body.appendChild(t);
    setTimeout(() => t.remove(), actLabel ? 6000 : 2200);
  }
  function sheet(html, onMount, top) {
    closeSheet();
    const sc = document.createElement('div'); sc.className = 'scrim' + (top ? ' top' : ''); sc.id = 'scrim';
    sc.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div>';
    sc.addEventListener('click', e => { if (e.target === sc) closeSheet(); });
    document.body.appendChild(sc);
    if (onMount) onMount(sc);
  }
  let pending = null;
  function closeSheet() { const s = $('#scrim'); if (s) s.remove(); if (pending) { const p = pending; pending = null; p(null); } }
  // dialoghi dentro l'app (al posto di confirm/prompt del browser)
  function ask(title, msg, ok, danger) {
    return new Promise(res => {
      sheet(`<h3>${esc(title)}</h3>${msg ? `<div class="small sub" style="margin:-6px 0 14px;line-height:1.4">${esc(msg)}</div>` : ''}
        <button class="btn ${danger ? 'danger' : ''}" data-act="ask-ok" style="${danger ? '' : ''}">${esc(ok || 'Sì')}</button><div style="height:8px"></div><button class="btn ghost" data-act="ask-no">Annulla</button>`);
      pending = v => res(!!v);
    });
  }
  function askInput(title, value, numeric) {
    return new Promise(res => {
      sheet(`<h3>${esc(title)}</h3><input id="ask-in" class="${numeric ? 'bignum' : ''}" type="text" ${numeric ? 'inputmode="decimal"' : ''} value="${esc(value ?? '')}" autocomplete="off"><div style="height:10px"></div><button class="btn" data-act="input-ok">Conferma</button>`,
        sc => { const i = $('#ask-in', sc); i.focus(); i.select(); i.addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-act=input-ok]', sc).click(); }); }, true);
      pending = v => res(v);
    });
  }
  function resolvePending(v) { const p = pending; pending = null; const sc = $('#scrim'); if (sc) sc.remove(); if (p) p(v); }

  function render() {
    const app = $('#app');
    if (!S) { app.innerHTML = renderWelcome(); return; }
    const s = activeSession();
    if (view === 'workout' && s) { app.innerHTML = renderWorkout(s); placeDock(); keepAwake(true); if (s.rest) ensureTick(); scrollChip(); return; }
    keepAwake(false);
    if (view === 'summary' && summary) { app.innerHTML = renderSummary(); requestAnimationFrame(animateSummary); return; }
    if (view === 'edit' && draft) { app.innerHTML = renderEdit(); return; }
    if (view === 'run' && rd) { app.innerHTML = renderRunForm(); return; }
    if (view !== 'foto') stopCam();
    if (view === 'peso' && bp) { app.innerHTML = renderPeso(); return; }
    if (view === 'foto' && bf) { app.innerHTML = renderFoto(); startCam(); return; }
    if (view === 'report' && br) { app.innerHTML = renderReport(); return; }
    view = 'tabs';
    const tab = S.ui.tab;
    const body = tab === 'oggi' ? renderOggi() : tab === 'programmi' ? renderProgrammi() : tab === 'progressi' ? renderProgressi() : renderImpostazioni();
    app.innerHTML = (s ? renderLiveBar(s) : '') + body + renderTabbar(tab);
    if (s && s.rest) ensureTick();
  }
  // pannello fisso: su iPhone (app dalla Home) va ancorato all'altezza dello schermo, come le altre barre (vedi §9 della documentazione)
  function placeDock() {
    const d = $('#dock'); const root = document.documentElement;
    if (!d) { root.style.removeProperty('--dock-h'); return; }
    const hgt = d.offsetHeight; root.style.setProperty('--dock-h', hgt + 'px');
    if (root.classList.contains('standalone')) { d.style.bottom = 'auto'; d.style.top = `calc(var(--app-h) - ${hgt}px)`; }
  }
  function renderLiveBar(s) {
    const day = dayOf(s.week, s.day);
    const left = s.rest ? (s.rest.endAt - Date.now()) / 1000 : null;
    return `<button class="livebar" data-act="resume" style="--c:${day.color}" aria-label="Torna all'allenamento in corso">
      <span class="dot" style="background:${day.color}"></span><span class="grow" style="text-align:left"><b>${esc(day.name)}</b> in corso · <span id="live-clock" class="num">${clockTxt(Date.now() - s.startedAt)}</span></span>
      ${s.rest ? `<span class="pill" style="background:#2F3337">Recupero <span id="live-rest" class="num" style="font-size:17px">${mmss(left)}</span></span>` : ''}<span style="font-size:20px">›</span></button>`;
  }
  function scrollChip() {
    const c = $('.chip.now'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function renderTabbar(tab) {
    const items = [
      ['oggi', 'Oggi', '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>'],
      ['programmi', 'Programmi', '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'],
      ['progressi', 'Progressi', '<path d="M3 20h18M6 16l4-5 3 3 5-7"/>'],
      ['impostazioni', 'Impostazioni', '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'],
    ];
    return '<nav class="tabbar" aria-label="Sezioni">' + items.map(([k, l, p]) =>
      `<button data-act="tab" data-v="${k}" ${tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>${l}</button>`).join('') + '</nav>';
  }

  function renderWelcome() {
    return `<div class="page" style="display:flex;flex-direction:column;gap:16px;padding-top:calc(var(--safe-top) + 60px)">
      <img src="icons/icon-192.png" alt="" width="84" height="84" style="border-radius:20px">
      <h1 class="cond" style="font-size:44px">AS GYM</h1>
      <div class="sub" style="line-height:1.5">Per iniziare carica il file con il tuo programma e il tuo storico (<b style="color:#fff">app-palestra-dati.json</b>). Va fatto solo la prima volta: poi i dati restano su questo iPhone.</div>
      <label class="btn" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Carica il file dei dati<input type="file" accept="application/json,.json" data-act="import" hidden></label>
      <div class="xs sub" style="line-height:1.5">Hai un backup fatto dall'app? Puoi caricare anche quello da qui.</div></div>`;
  }

  // ---------- OGGI ----------
  function renderOggi() {
    const nw = nextWorkout();
    const act = activeSession();
    const wk = act ? act.week : nw ? nw.w : P.weeks.length;
    const st = weekStats(wk);
    let today = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }); today = today.charAt(0).toUpperCase() + today.slice(1);
    let h = `<div class="page"><div class="sub small" style="font-weight:600;padding-left:4px">${esc(today)}</div><h1 class="cond page-title" style="margin-top:2px">Oggi</h1>`;
    // 2.1: una scheda grande col giorno da fare
    const target = act ? { w: act.week, d: act.day } : nw;
    if (target) {
      const day = dayOf(target.w, target.d);
      document.documentElement.style.setProperty('--day', day.color);
      document.documentElement.style.setProperty('--dayDeep', deepOf(day.color));
      document.documentElement.style.setProperty('--dayOn', onDay(day.color));
      document.documentElement.style.setProperty('--dayHero', onDay(day.color) === '#FFFFFF' ? day.color : deepOf(day.color));
      const exs = [...new Set(day.slots.map(x => exName(x.ex)))];
      const nSets = day.slots.reduce((t, x) => t + x.sets, 0);
      const nth = P.weeks[target.w - 1].days.slice(0, target.d + 1).filter(d => !d.rest).length;
      const sl0 = day.slots[act ? act.seq.find(k => !slotComplete(act, k)) ?? act.cur : 0];
      let first = '';
      if (act) first = `Allenamento in corso da <b><span id="oggi-clock">${clockTxt(Date.now() - act.startedAt)}</span></b>${sl0 ? ' · ora ' + esc(exName((act.entries[day.slots.indexOf(sl0)] || {}).sub || sl0.ex)) : ''}`;
      else if (sl0) { const g = suggest(sl0, 0, null); const ex0 = sl0.ex;
        first = `Si parte con <b>${esc(exName(ex0))}</b>${g.r != null ? ` · <span class="num" style="font-size:20px">${g.w != null ? wtx(ex0, g.w) + ' × ' : ''}${g.r}${g.rir != null ? ' · RIR ' + g.rir : ''}</span>` : ''}`; }
      h += `<div class="hero"><div class="hero-band"></div><div class="hero-in">
        <div class="row hero-top"><span>SETTIMANA ${target.w} · ${nth}° ALLENAMENTO${P.weeks[target.w - 1].deload ? ' · SCARICO' : ''}</span><span>~${estMinutes(day)} MIN</span></div>
        <div class="hero-day">${esc(day.name.toUpperCase())}</div>
        <div class="hero-stats"><div><span class="num">${exs.length}</span><span>esercizi</span></div><div><span class="num">${nSets}</span><span>serie</span></div><div><span class="num">${day.slots.filter(x => x.tech).length || '–'}</span><span>tecniche</span></div></div>
        <div class="hero-first">${first}</div>
        <div class="hero-list">${exs.map(esc).join(' · ')}</div>
        ${gymBtn(act).replace('class="gymbtn"', 'class="gymbtn light"')}
        <button class="hero-go" data-act="${act ? 'resume' : 'start'}" data-w="${target.w}" data-d="${target.d}">${act ? 'Riprendi' : 'Inizia'}</button></div></div>`;
    } else {
      h += `<div class="card">Programma completato. Complimenti!</div>`;
    }
    // la settimana a colori: fatto / oggi / da fare
    const tday = target ? target.d : -1;
    h += `<div class="section"><div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px"><span class="label">Settimana ${wk} · palestra ${st.done}/${st.total}</span><span class="xs sub">${st.sets} serie · <span style="color:var(--gold)">${st.records} record</span></span></div>
      <div class="weekstrip">${P.weeks[wk - 1].days.map((d, di) => d.rest ? '' : (() => { const done = !!sessionFor(wk, di); const now = target && target.w === wk && di === tday;
        return `<div class="${done ? 'done' : now ? 'now' : 'todo'}"><span class="bar" style="${done || now ? 'background:' + d.color : ''}"></span><span class="nm">${done ? '✓ ' : ''}${esc(d.name)}</span></div>`; })()).join('')}</div></div></div>`;
    h += `<div class="section"><span class="label">Corsa</span>${renderRunCard()}</div>`;
    h += `<div class="section"><span class="label">Corpo</span>${renderBodyCard()}</div>`;
    const nDone = doneSessions().filter(s => s.src !== 'excel').length;
    const days = S.lastBackup ? Math.floor((Date.now() - S.lastBackup) / 86400000) : null;
    if (nDone && (days == null || days >= 7)) {
      h += `<div class="section"><div class="card" style="display:flex;align-items:center;gap:12px;border:1.5px solid #6B5A1E"><div class="grow"><div style="font-weight:700">Fai un backup</div><div class="xs sub">${days == null ? 'Non hai ancora salvato i tuoi dati fuori dal telefono.' : 'Ultimo backup ' + days + ' giorni fa.'}</div></div><button class="btn" style="width:auto;height:44px;padding:0 16px;font-size:15px" data-act="export">Esporta</button></div></div>`;
    }
    const last = doneSessions().filter(s => s.src !== 'excel').slice(-1)[0];
    if (last) {
      const day = dayOf(last.week, last.day);
      h += `<div class="section"><span class="label">Ultimo allenamento</span><button class="state done" data-act="editsess" data-v="${esc(last.id)}" style="width:100%;text-align:left"><span class="dot" style="background:${day.color}"></span><span class="grow">${esc(day.name)} · sett. ${last.week}</span><span class="xs">${new Date(last.endedAt).toLocaleDateString('it-IT')} · modifica</span>${ICON.check}</button></div>`;
    }
    return h + '</div>';
  }
  // palestra dell'allenamento: un tocco per cambiarla prima di iniziare
  function gymBtn(act) {
    return `<button class="gymbtn" data-act="gympick" aria-label="Cambia palestra"><span style="font-size:18px">📍</span><span class="grow" style="text-align:left"><b>${esc(curGym().name)}</b><br><span class="xs sub">${act ? 'palestra di questo allenamento · tocca per cambiare' : 'tocca per cambiare palestra'}</span></span><span style="font-size:18px">▾</span></button>`;
  }
  function estMinutes(day) {
    let sec = 0;
    for (const s of day.slots) sec += s.sets * (s.rest + 50) + 60;
    return Math.round(sec / 60 / 5) * 5;
  }

  // ---------- CORSA (2.2) ----------
  // Programma 8 settimane (foglio di Andreas): [ripetizioni, minuti di corsa, minuti di camminata]; 5 sedute a settimana.
  const RUN_PLAN = [
    [3, 1, 1], [4, 1, 1], [5, 1, 1], [6, 1, 1], [7, 1, 1],
    [8, 1, 1], [9, 1, 1], [10, 1, 1], [11, 1, 1], [12, 1, 1],
    [13, 1, 1], [14, 1, 1], [15, 1, 1], [3, 2, 1], [4, 2, 1],
    [5, 2, 1], [6, 2, 1], [7, 2, 1], [8, 2, 1], [9, 2, 1],
    [10, 2, 1], [3, 3, 1], [4, 3, 1], [5, 3, 1], [6, 3, 1],
    [7, 3, 1], [8, 3, 1], [2, 4, 1], [3, 4, 1], [4, 4, 1],
    [5, 4, 1], [6, 4, 1], [1, 9, 0], [2, 9, 1], [3, 9, 1],
    [1, 14, 0], [2, 14, 1], [1, 20, 0], [1, 25, 0], [1, 30, 0],
  ].map(([reps, run, walk], k) => ({ id: (Math.floor(k / 5) + 1) + '.' + (k % 5 + 1), w: Math.floor(k / 5) + 1, n: k % 5 + 1, idx: k + 1, reps, run, walk }));
  const RUN_COL = '#2E7F8C', RUN_TINT = '#8CC3CB', RUN_DEEP = '#22646E';
  const ANKLE = { ok: ['Ok', '#3FA66A', 0], fa: ['Fastidio', '#D9A520', 1], do: ['Dolore', '#D2553F', 2] };
  const RUN_START = 30, RUN_STEP = 5, RUN_EVERY = 3;   // D30: dopo le 8 settimane 30' continui, +5' dopo 3 uscite completate
  function ensureRun(st) { if (st && !st.run) st.run = { log: [] }; }
  const ymd = d => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dOf = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = dOf(s); d.setDate(d.getDate() + n); return ymd(d); };
  const dayTxt = s => { const d = dOf(s); return d.toLocaleDateString('it-IT', { weekday: 'short' }).replace('.', '') + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };
  const planById = id => RUN_PLAN.find(p => p.id === id);
  const runLog = () => [...S.run.log].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));
  const planDone = id => S.run.log.some(e => e.sess === id && e.status === 'done');
  const schemaTxt = p => p.walk ? `${p.reps} × (${p.run}' + ${p.walk}')` : `${p.run}' continui`;
  const bigTxt = p => p.walk ? `${p.reps} × ${p.run}'` : `${p.run}'`;
  // 2.2.4: niente camminata dopo l'ultima serie (subito dopo ci sono i 5' di defaticamento); le sedute da 1 serie sono corsa e basta
  const walksIn = p => p.walk ? p.reps - 1 : 0;
  const planMin = p => p.reps * p.run + walksIn(p) * p.walk;
  // 2.2.3: le sedute si chiamano col numero su 40 (non "7.3") e col nome completo, uguale agli allenamenti dell'orologio
  const numTxt = id => { const p = planById(id); return p ? `${p.idx}/${RUN_PLAN.length}` : String(id); };
  const fullName = p => p.walk ? `Corsa-camminata ${p.reps} × (${p.run} min/${p.walk} min)` : `Corsa ${p.run} min`;
  const paceTxt = (sec, km) => { if (!(sec > 0 && km > 0)) return '–'; const t = Math.round(sec / km); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const kmTxt = km => km > 0 ? (Math.round(km * 100) / 100).toFixed(2).replace('.', ',') : '–';
  // stato del percorso: seduta del programma, poi minuti continui (+5' ogni 3 uscite completate)
  function runState() {
    const next = RUN_PLAN.find(p => !planDone(p.id));
    const log = runLog();
    const contDone = log.filter(e => e.cont && e.status === 'done');
    let target = RUN_START, count = 0;
    for (const e of contDone) { if ((e.cont || 0) >= target) { count++; if (count >= RUN_EVERY) { target += RUN_STEP; count = 0; } } }
    const longDone = log.filter(e => e.status === 'done' && (e.cont || (planById(e.sess) && !planById(e.sess).walk)));
    const r5 = longDone.find(e => (e.dist || 0) >= 5), r10 = longDone.find(e => (e.dist || 0) >= 10);
    const phase = next ? 'plan' : !r5 ? '5k' : !r10 ? '10k' : 'ritmo';
    const lastTry = next ? log.filter(e => e.sess === next.id).slice(-1)[0] : log.filter(e => e.cont).slice(-1)[0];
    const retry = lastTry && lastTry.status === 'stopped' ? lastTry : null;
    return { next, target, count, phase, r5, r10, retry, nDone: RUN_PLAN.filter(p => planDone(p.id)).length };
  }
  function nextRunItem(st) {
    st = st || runState();
    if (st.next) return { sess: st.next.id, p: st.next };
    return { cont: st.target, p: { reps: 1, run: st.target, walk: 0 } };
  }
  // consigli per oggi: caviglia (D30), 3° giorno di fila e giorno dopo le gambe (D9). Solo consigli: non bloccano niente.
  function runAdvice() {
    const out = []; const today = ymd(); const log = runLog();
    if (log.some(e => e.date === today)) return out;
    const lastA = [...log].reverse().find(e => e.ankleEnd || e.ankleMorning);
    if (lastA) {
      const worst = [lastA.ankleEnd, lastA.ankleMorning].filter(Boolean).sort((a, b) => ANKLE[b][2] - ANKLE[a][2])[0];
      const from = addDays(lastA.date, 1 + ANKLE[worst][2]);
      if (worst !== 'ok' && today < from) out.push({ c: ANKLE[worst][1], t: `Caviglia: ${worst === 'fa' ? 'fastidio' : 'dolore'} dopo la corsa di ${dayTxt(lastA.date)}. ${worst === 'fa' ? 'Consigliato 1 giorno' : 'Consigliati almeno 2 giorni'} di pausa: puoi ripartire da ${dayTxt(from)}. Decidi tu.` });
      else if (worst === 'ok' && lastA.date >= addDays(today, -2)) out.push({ c: ANKLE.ok[1], t: 'Caviglia ok dopo l\'ultima corsa: puoi correre.' });
      else if (worst !== 'ok') out.push({ c: ANKLE.ok[1], t: `Pausa consigliata finita (caviglia: ${worst === 'fa' ? 'fastidio' : 'dolore'} il ${dayTxt(lastA.date)}).` });
    }
    const dates = new Set(log.map(e => e.date));
    if (dates.has(addDays(today, -1)) && dates.has(addDays(today, -2))) out.push({ c: '#E0B04A', t: 'Sarebbe il 3° giorno di corsa di fila: di solito la caviglia non regge. Meglio un giorno di pausa.' });
    const legs = doneSessions().find(s => s.endedAt && ymd(new Date(s.endedAt)) === addDays(today, -1) && /lower|gambe|legs/i.test(dayOf(s.week, s.day).name));
    if (legs) out.push({ c: '#E0B04A', t: 'Ieri hai fatto gambe (' + esc(dayOf(legs.week, legs.day).name) + '): se puoi, sposta la corsa a domani.' });
    return out;
  }
  function blocksBar(p, done) {
    const parts = ['<i style="flex:5;background:#C9C6BE"></i>'];
    for (let k = 0; k < p.reps; k++) { parts.push(`<i style="flex:${p.run};background:${done != null && k >= done ? '#E7E4DD' : RUN_COL}"></i>`); if (p.walk && k < p.reps - 1) parts.push(`<i style="flex:${p.walk};background:#C9C6BE"></i>`); }
    parts.push('<i style="flex:5;background:#C9C6BE"></i>');
    return `<div class="rbar">${parts.join('')}</div><div class="rbar-lg"><span>5' camminata</span><span>${p.walk ? `${p.reps} × ${p.run}' corsa, ${p.walk}' in mezzo` : `${p.run}' di corsa continua`}</span><span>5' camminata</span></div>`;
  }
  const ankleDot = (k, size) => `<span class="adot" style="${k ? 'background:' + ANKLE[k][1] : 'border:1.5px solid #5B6066'};${size ? 'width:' + size + 'px;height:' + size + 'px' : ''}" aria-hidden="true"></span>`;
  function renderRunCard() {
    const st = runState(); const it = nextRunItem(st); const p = it.p; const log = runLog(); const today = ymd();
    let h = '';
    // domanda della mattina dopo (o prima della corsa successiva) sull'ultima corsa
    const last = log[log.length - 1];
    if (last && !last.src && last.date < today && !last.ankleMorning) {
      h += `<div class="card runq"><div class="label" style="color:var(--sub)">Caviglia · dopo la corsa di ${esc(dayTxt(last.date))}</div><div style="font-size:17px;font-weight:700;margin:6px 0 10px">Come sta stamattina?</div>
        <div class="aseg">${Object.entries(ANKLE).map(([k, a]) => `<button data-act="runam" data-v="${k}">${ankleDot(k, 12)}${a[0]}</button>`).join('')}</div>
        <div class="xs sub" style="margin-top:8px">Serve solo a suggerirti quanto recuperare. Il resto lo decidi tu.</div></div>`;
    }
    const doneToday = log.filter(e => e.date === today && !e.src);
    const total = planMin(p) + 10;
    let top, facts, info = '';
    if (it.sess) {
      top = `<span>CORSA · SEDUTA ${st.next.idx}/${RUN_PLAN.length} · SETTIMANA ${st.next.w}</span><span>${total} MIN</span>`;
      facts = `<div><span class="num">${p.reps * p.run}'</span><span>di corsa</span></div><div><span class="num">${p.run}'</span><span>blocco più lungo</span></div><div><span class="num">${st.next.idx}/${RUN_PLAN.length}</span><span>seduta</span></div>`;
      const prev = log.filter(e => e.status === 'done' && e.sess).slice(-1)[0];
      info = st.retry ? `Da rifare: il ${esc(dayTxt(st.retry.date))} ti eri fermato a <b>${st.retry.doneReps ?? '?'} su ${p.reps}</b>.` : prev ? `Ultima: <b>seduta ${esc(numTxt(prev.sess))} · ${esc(bigTxt(planById(prev.sess)))}</b>, ${esc(dayTxt(prev.date))}. Ritmo comodo, da riuscire a parlare.` : 'Ritmo comodo, da riuscire a parlare.';
    } else {
      const ph = st.phase === '5k' ? 'VERSO I 5 KM' : st.phase === '10k' ? 'VERSO I 10 KM' : 'TAPPA 3 · RITMO';
      top = `<span>CORSA · ${ph}</span><span>${total} MIN</span>`;
      facts = `<div><span class="num">${p.run}'</span><span>di corsa continua</span></div><div><span class="num">${st.count}/${RUN_EVERY}</span><span>uscite a ${p.run}'</span></div><div><span class="num">${st.phase === '5k' ? '5' : '10'}</span><span>km da raggiungere</span></div>`;
      info = st.phase === 'ritmo' ? 'Hai corso 10 km: la fase di ritmo (6:00 al km) la definiamo insieme.' : `Dopo ${RUN_EVERY} uscite completate a ${p.run}' si sale a ${p.run + RUN_STEP}'. Ritmo comodo.`;
      if (st.retry) info = `L'ultima volta ti eri fermato a <b>${st.retry.doneMin ?? '?'}'</b>: si riprova ${p.run}'. ` + info;
    }
    const adv = runAdvice();
    h += `<div class="hero runhero"><div class="hero-band" style="background:${RUN_COL}"></div><div class="hero-in">
      <div class="row hero-top">${top}</div>
      <div class="row" style="align-items:baseline;gap:10px"><div class="hero-day" style="color:${RUN_COL};font-size:clamp(64px,20vw,84px)">${esc(bigTxt(p))}</div><div style="font-size:14px;font-weight:600;line-height:1.25;color:#3D4247">${p.walk ? `corsa, ${p.walk}' di<br>camminata in mezzo` : 'di corsa<br>continua'}</div></div>
      ${it.sess ? `<div style="font-size:14px;font-weight:700;color:#3D4247;margin-top:-4px">${esc(fullName(p))}</div>` : ''}
      <div>${blocksBar(p)}</div>
      <div class="hero-stats">${facts}</div>
      <div class="hero-first" style="font-size:14px">${info}</div>
      ${adv.map(a => `<div class="radv"><span class="dot" style="background:${a.c}"></span><span>${a.t}</span></div>`).join('')}
      ${doneToday.length ? `<div class="radv"><span class="dot" style="background:var(--green)"></span><span>Oggi hai già segnato: ${doneToday.map(e => esc(e.sess ? 'seduta ' + numTxt(e.sess) : e.cont + "'")).join(', ')}.</span></div>` : ''}
      <button class="hero-go" style="background:${RUN_COL};color:#fff" data-act="runlog">Segna la corsa fatta</button></div></div>
      <button class="card row runlink" data-act="runplan"><div class="grow" style="text-align:left"><div class="label">Il tuo percorso</div><div style="font-size:14px;font-weight:700;margin-top:4px">8 settimane → 5 km → 10 km in 1 ora</div></div><span style="font-size:22px;color:var(--sub)">›</span></button>`;
    return h;
  }

  // "Com'è andata": modulo a schermo intero (dati copiati dal riepilogo dell'Apple Watch, D9)
  let rd = null;
  function openRunForm(id) {
    const e = id ? S.run.log.find(x => x.id === id) : null;
    if (e) rd = JSON.parse(JSON.stringify(e));
    else {
      const it = nextRunItem(); const p = it.p;
      const lastTread = runLog().filter(x => x.where === 'tread').slice(-1)[0];
      const lastWhere = runLog().filter(x => x.where).slice(-1)[0];
      const min = planMin(p);
      rd = { sess: it.sess || null, cont: it.cont || null, date: ymd(), status: 'done', doneReps: Math.max(0, p.reps - 1), doneMin: Math.max(1, p.run - 5), where: lastWhere ? lastWhere.where : 'out',
        tmin: null, tsec: null, dist: null, vRun: lastTread ? lastTread.vRun : 8.5, vWalk: lastTread ? lastTread.vWalk : 5.5, incl: lastTread ? lastTread.incl : 1, blk: null, hr: null, ankleEnd: null, note: '' };
    }
    view = 'run'; render(); window.scrollTo({ top: 0 });
  }
  function rdPlan() { return rd.sess ? planById(rd.sess) : { reps: 1, run: rd.cont || RUN_START, walk: 0 }; }
  // Tapis (2.2.1): tempo e distanza delle sole ripetute, calcolati dallo schema e dalle velocità del tapis
  // (l'orologio sul tapis sovrastima la distanza). All'aperto: durata e distanza dal riepilogo dell'orologio.
  function rdBlocks() { const p = rdPlan(); return rd.status === 'stopped' ? (p.walk ? (+rd.doneReps || 0) : 1) : p.reps; }
  function rdCalc() {
    const p = rdPlan(); let sec = (+rd.tmin || 0) * 60 + (+rd.tsec || 0);
    let km = rd.dist;
    if (rd.where === 'tread') {
      const n = rdBlocks();
      const runMin = p.walk ? p.run : (rd.status === 'stopped' ? (+rd.doneMin || 0) : p.run);
      const walks = p.walk ? (rd.status === 'stopped' ? n : n - 1) : 0;   // completata: niente camminata dopo l'ultima serie
      km = walks * p.walk * (+rd.vWalk || 0) / 60; for (let k = 0; k < n; k++) km += runMin * ((rd.blk && rd.blk[k]) || +rd.vRun || 0) / 60;
      sec = (n * runMin + walks * p.walk) * 60;
    }
    return { sec, km, pace: paceTxt(sec, km) };
  }
  function renderRunForm() {
    const p = rdPlan(); const c = rdCalc(); const editing = !!rd.id;
    const seg = (k, opts) => `<div class="seg" style="grid-template-columns:repeat(${opts.length},minmax(0,1fr))">${opts.map(([v, l]) => `<button aria-selected="${rd[k] === v}" data-act="rf" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const inp = (k, label, val, mode) => `<label class="rf"><span>${label}</span><input data-rf="${k}" inputmode="${mode || 'decimal'}" value="${val == null ? '' : String(val).replace('.', ',')}" autocomplete="off"></label>`;
    let h = `<div class="page runform"><div class="row" style="justify-content:space-between;height:40px"><button class="small sub" data-act="runcancel" style="font-weight:600;min-height:44px">‹ Annulla</button><span class="xs sub">${editing ? 'Modifica corsa' : ''}</span></div>
      <div class="label" style="color:var(--sub)">${rd.sess ? `Seduta ${esc(numTxt(rd.sess))} · ${esc(fullName(p))}` : `Corsa continua · ${p.run}'`}</div>
      <h1 class="cond" style="font-size:38px;margin:6px 0 16px">Com'è andata?</h1>
      <div class="rsec"><span class="label">Quando l'hai fatta?</span>${(() => {
        const days = [0, 1, 2, 3].map(n => addDays(ymd(), -n)); const other = !days.includes(rd.date);
        return `<div class="seg rdays">${days.map((d, n) => `<button aria-selected="${rd.date === d}" data-act="rf" data-k="date" data-v="${d}">${n === 0 ? 'Oggi' : n === 1 ? 'Ieri' : esc(dayTxt(d))}</button>`).join('')}</div>
        <label class="rdother${other ? ' on' : ''}"><span>${other ? 'Giorno scelto' : 'Un altro giorno'}</span><input type="date" class="rdate" data-rf="date" value="${esc(rd.date)}" max="${ymd()}"></label>
        <div class="xs sub" style="margin-top:6px">Segnata il <b style="color:var(--text)">${esc(dayTxt(rd.date))}</b>${rd.date !== ymd() ? ': puoi registrarla anche giorni dopo.' : '.'}</div>`;
      })()}</div>
      <div class="rsec"><span class="label">L'hai completata?</span>${seg('status', [['done', p.walk ? 'Sì, tutta' : `Sì, tutti i ${p.run}'`], ['stopped', 'Mi sono fermato']])}
      ${rd.status === 'stopped' ? `<div class="card row" style="margin-top:8px"><div class="grow"><div style="font-weight:700">${p.walk ? 'Intervalli fatti' : 'Minuti corsi'}</div><div class="xs sub">${rd.sess ? `La seduta ${esc(numTxt(rd.sess))} resta da rifare` : 'Si riprova la stessa durata'}</div></div>
        <button class="rstep" data-act="rfstep" data-v="-1" aria-label="Uno in meno">−</button><span class="num" style="font-size:28px;min-width:64px;text-align:center">${p.walk ? `${rd.doneReps} di ${p.reps}` : `${rd.doneMin}'`}</span><button class="rstep" data-act="rfstep" data-v="1" aria-label="Uno in più">+</button></div>` : ''}</div>
      <div class="rsec"><span class="label">Dove</span>${seg('where', [['out', 'All\'aperto'], ['tread', 'Tapis roulant']])}</div>
      <div class="rpaper"><div class="hero-band" style="background:${RUN_COL}"></div><div class="rpaper-in">
        <div class="xs" style="font-weight:700;letter-spacing:.06em;color:var(--paperMuted)">${rd.where === 'tread' ? 'LE VELOCITÀ DEL TAPIS' : 'DAL RIEPILOGO DELL\'APPLE WATCH'}</div>
        ${rd.where === 'tread' ? `<div class="rgrid">${inp('vRun', 'Corsa (km/h)', rd.vRun)}${p.walk ? inp('vWalk', 'Camminata (km/h)', rd.vWalk) : inp('incl', 'Inclinazione (%)', rd.incl)}</div>${p.walk ? `<div class="rgrid">${inp('incl', 'Inclinazione (%)', rd.incl)}<div></div></div>` : ''}
          <div class="rcalc"><span>Tempo${p.walk ? ` · ${rdBlocks()} × ${p.run}' + ${rd.status === 'stopped' ? rdBlocks() : Math.max(0, rdBlocks() - 1)} × ${p.walk}'` : ''}</span><b class="num" id="rf-time">${Math.floor(c.sec / 60)}:${String(c.sec % 60).padStart(2, '0')}</b></div>
          <div class="rcalc"><span>Distanza calcolata</span><b class="num" id="rf-km">${kmTxt(c.km)} km</b></div>
          ${p.walk && p.reps > 1 ? `<button class="xs" data-act="rfblk" style="color:var(--paperMuted);text-align:left;min-height:32px;text-decoration:underline">${rd.blk ? 'Stessa velocità in tutti i blocchi' : 'Hai cambiato velocità a metà? Correggi solo quel blocco ›'}</button>` : ''}
          ${rd.blk ? `<div class="rgrid">${rd.blk.slice(0, rdBlocks()).map((v, k) => inp('blk' + k, `Blocco ${k + 1} (km/h)`, v)).join('')}</div>` : ''}`
        : `<div class="rgrid">${inp('tmin', 'Durata · minuti', rd.tmin, 'numeric')}${inp('tsec', 'secondi', rd.tsec, 'numeric')}</div><div class="rgrid">${inp('dist', 'Distanza (km)', rd.dist)}<div></div></div>`}
        <div class="rgrid">${inp('hr', 'Battiti medi (facoltativo)', rd.hr, 'numeric')}<div></div></div>
        <div class="rcalc big"><span>Ritmo medio, calcolato</span><b class="num" id="rf-pace" style="color:${RUN_COL}">${c.pace} /km</b></div>
        <div class="xs" style="color:var(--paperMuted);line-height:1.35">${rd.where === 'tread' ? `Solo le ripetute${p.walk ? ', con la camminata tra un blocco e l\'altro' : ''}: riscaldamento e defaticamento non contano. Sul tapis la distanza dell'orologio non è affidabile.` : 'Copia "Durata allenamento" e "Distanza" così come sono: comprendono riscaldamento e defaticamento.'}</div>
      </div></div>
      <div class="rsec"><span class="label">Caviglia a fine corsa</span><div class="aseg">${Object.entries(ANKLE).map(([k, a]) => `<button data-act="rf" data-k="ankleEnd" data-v="${k}" aria-pressed="${rd.ankleEnd === k}" style="${rd.ankleEnd === k ? 'border-color:' + a[1] : ''}">${ankleDot(k, 12)}${a[0]}</button>`).join('')}</div>
        <div class="xs sub" style="margin-top:6px">Domani mattina te lo richiedo con un tocco.</div></div>
      <div class="rsec"><span class="label">Nota</span><textarea data-rf="note" class="rnote" placeholder="Es. ritmo comodo, terreno duro…">${esc(rd.note || '')}</textarea></div>
      <button class="hero-go" style="background:${RUN_COL};color:#fff;margin-top:20px" data-act="runsave">${editing ? 'Salva le modifiche' : 'Salva la corsa'}</button>
      ${editing ? `<div style="height:10px"></div><button class="btn danger" data-act="rundel">Elimina questa corsa</button>` : `<div class="small sub" style="text-align:center;margin-top:12px">${rd.status === 'stopped' ? (rd.sess ? `Prossima volta: di nuovo la seduta ${esc(numTxt(rd.sess))} (${esc(bigTxt(p))}).` : `Prossima volta: di nuovo ${p.run}'.`) : nextAfterTxt()}</div>`}
    </div>`;
    return h;
  }
  function nextAfterTxt() {
    if (!rd.sess) return '';
    const k = RUN_PLAN.findIndex(p => p.id === rd.sess); const n = RUN_PLAN.slice(k + 1).find(p => !planDone(p.id));
    return n ? `Prossima seduta: ${numTxt(n.id)} · ${bigTxt(n)}${n.run > (RUN_PLAN[k] || {}).run ? ` (primo blocco da ${n.run}')` : ''}.` : 'Ultima seduta del programma: poi si passa ai 5 km!';
  }
  function rdUpdateCalc() { const c = rdCalc(); const a = $('#rf-km'), b = $('#rf-pace'), t = $('#rf-time'); if (a) a.textContent = kmTxt(c.km) + ' km'; if (b) b.textContent = c.pace + ' /km'; if (t) t.textContent = Math.floor(c.sec / 60) + ':' + String(c.sec % 60).padStart(2, '0'); }
  function saveRun() {
    const p = rdPlan(); const c = rdCalc();
    if (!rd.date) { toast('Manca il giorno'); return; }
    const e = { id: rd.id || ('r' + Date.now().toString(36)), ts: rd.ts || Date.now(), date: rd.date, sess: rd.sess, cont: rd.cont, status: rd.status, where: rd.where,
      time: c.sec || null, dist: c.km > 0 ? Math.round(c.km * 100) / 100 : null, hr: rd.hr || null, ankleEnd: rd.ankleEnd, ankleMorning: rd.ankleMorning || null, note: (rd.note || '').trim() };
    if (rd.status === 'stopped') { if (p.walk) e.doneReps = +rd.doneReps; else e.doneMin = +rd.doneMin; }
    if (rd.where === 'tread') { e.vRun = rd.vRun; e.vWalk = p.walk ? rd.vWalk : null; e.incl = rd.incl; if (rd.blk) e.blk = rd.blk.slice(0, rdBlocks()); }
    if (rd.src) e.src = rd.src;
    const i = S.run.log.findIndex(x => x.id === e.id);
    if (i >= 0) S.run.log[i] = e; else S.run.log.push(e);
    const wasEdit = !!rd.id; rd = null; view = 'tabs'; S.ui.tab = 'oggi'; save(); render(); window.scrollTo({ top: 0 });
    if (wasEdit) { toast('Corsa aggiornata'); return; }
    const it = nextRunItem();
    toast(e.status === 'done' ? `Corsa salvata · prossima: ${it.sess ? 'seduta ' + numTxt(it.sess) + ' · ' + bigTxt(it.p) : it.cont + "' continui"}` : 'Corsa salvata · la rifai la prossima volta');
  }

  // "Il tuo percorso" (Programmi → Corsa)
  function renderRunPlan() {
    const st = runState(); const log = runLog();
    const curW = st.next ? st.next.w : 9;
    const sel = S.ui.runWeek || curW;
    const pct = Math.round(st.nDone / RUN_PLAN.length * 100);
    const stage = (n, title, state, body, right) => `<div class="${state === 'now' ? 'rstage now' : state === 'done' ? 'rstage done' : 'rstage todo'}"><div class="row" style="justify-content:space-between"><span class="label" style="color:${state === 'now' ? 'var(--paperMuted)' : 'var(--sub)'}">Tappa ${n} · ${state === 'done' ? 'fatta ✓' : state === 'now' ? 'in corso' : n === 3 ? 'obiettivo lontano' : 'da fare'}</span>${right || ''}</div><div style="font-size:18px;font-weight:800;margin-top:4px">${title}</div>${body || ''}</div>`;
    let h = `<div class="rstages">`;
    h += stage(1, 'Programma 8 settimane', st.phase === 'plan' ? 'now' : 'done', st.phase === 'plan' ? `<div class="rprog"><i style="width:${pct}%"></i></div><div class="xs" style="margin-top:6px;color:var(--paperMuted)">Settimana ${curW > 8 ? 8 : curW} di 8 · fino a 30' di corsa continua</div>` : '', `<span class="num" style="font-size:24px;color:${st.phase === 'plan' ? RUN_COL : 'var(--sub)'}">${st.nDone}/${RUN_PLAN.length}</span>`);
    h += stage(2, '5 km, un passo alla volta', st.phase === '5k' ? 'now' : st.r5 ? 'done' : 'todo', `<div class="small" style="margin-top:4px;line-height:1.35;opacity:.85">Obiettivo in minuti a ritmo comodo: <span class="num" style="font-size:17px">30' → 35' → 40'</span>… +5' dopo ${RUN_EVERY} uscite completate. Fatta quando un'uscita arriva a 5 km.${st.phase === '5k' ? ` <b>Ora: ${st.target}' (${st.count}/${RUN_EVERY}).</b>` : ''}${st.r5 ? ` Raggiunta il ${esc(dayTxt(st.r5.date))}.` : ''}</div>`);
    h += stage(3, '10 km in 1 ora', st.phase === '10k' || st.phase === 'ritmo' ? 'now' : 'todo', `<div class="small" style="margin-top:4px;line-height:1.35;opacity:.85">Prima la distanza (fino a 10 km comodi), poi il ritmo: un'uscita a settimana con tratti a 6:00 al km.${st.phase === '10k' ? ` <b>Ora: ${st.target}' continui (${st.count}/${RUN_EVERY}).</b>` : ''}</div>`, '<span class="num" style="font-size:20px;opacity:.8">6:00 /km</span>');
    h += `</div>`;
    h += `<div class="section"><div class="weeks" style="grid-template-columns:repeat(9,minmax(0,1fr))">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(w => {
      const ps = RUN_PLAN.filter(p => p.w === w); const all = w === 9 ? st.phase !== 'plan' && false : ps.every(p => planDone(p.id));
      const cls = all ? 'done' : w === curW ? 'now' : 'todo';
      return `<button class="${cls}${w === sel ? ' sel' : ''}" data-act="runweek" data-v="${w}" aria-label="${w === 9 ? 'Dopo le 8 settimane' : 'Settimana ' + w}"></button>`; }).join('')}</div>
      <div class="row xs sub" style="justify-content:space-between;margin-top:6px"><span>sett. 1</span><span>8</span><span>dopo</span></div></div>`;
    if (sel <= 8) {
      const ps = RUN_PLAN.filter(p => p.w === sel);
      h += `<div class="section"><div class="row" style="justify-content:space-between"><span class="label">Settimana ${sel}</span><span class="xs sub">${ps.filter(p => planDone(p.id)).length} di 5 fatte</span></div><div style="display:flex;flex-direction:column;gap:8px">`;
      for (const p of ps) {
        const tries = log.filter(e => e.sess === p.id); const ok = tries.find(e => e.status === 'done'); const isNext = st.next && st.next.id === p.id;
        const sub = ok ? `${dayTxt(ok.date)} · completata${tries.length > 1 ? ' (rifatta)' : ''}${ok.dist ? ' · ' + kmTxt(ok.dist) + ' km' : ''}` : isNext && st.retry ? `da rifare · fermato a ${st.retry.doneReps ?? '?'} su ${p.reps}` : `${p.reps * p.run}' di corsa · ${planMin(p) + 10}' in tutto`;
        h += `<button class="state ${ok ? 'done' : isNext ? 'now' : 'todo'}" data-act="runsess" data-v="${p.id}" style="width:100%;text-align:left;min-height:56px"><span class="num" style="font-size:22px;width:38px">${p.idx}</span><span class="grow"><span style="display:block;font-weight:700">${esc(fullName(p))}</span><span class="xs" style="opacity:.8">${esc(sub)}</span></span>${ok ? ICON.check : isNext ? '<span class="xs" style="font-weight:800">PROSSIMA</span>' : ''}</button>`;
      }
      h += `</div></div>`;
    } else {
      h += `<div class="section"><span class="label">Dopo le 8 settimane</span><div class="card small sub" style="line-height:1.45">${st.phase === 'plan' ? `Si parte da ${RUN_START}' di corsa continua a ritmo comodo. Dopo ${RUN_EVERY} uscite completate alla stessa durata si sale di ${RUN_STEP}'. Fai prima le sedute del programma.` : `Obiettivo attuale: <b style="color:#fff">${st.target}' continui</b> · ${st.count} di ${RUN_EVERY} uscite fatte.`}</div></div>`;
    }
    const recent = [...log].reverse().slice(0, 8);
    h += `<div class="section"><span class="label">Ultime corse</span>${recent.length ? `<div class="card" style="padding:2px 14px">${recent.map(e => `<button class="rrow" data-act="runedit" data-v="${esc(e.id)}"><span class="xs sub" style="width:68px;text-align:left">${esc(dayTxt(e.date))}</span><span class="grow" style="text-align:left"><span style="display:block;font-weight:700">${e.sess ? 'Seduta ' + esc(numTxt(e.sess)) + ' · ' + esc(bigTxt(planById(e.sess))) : esc(e.cont + "' continui")}</span><span class="xs" style="color:${e.status === 'stopped' ? '#E0B04A' : 'var(--sub)'}">${e.status === 'stopped' ? `fermato a ${e.doneReps != null ? e.doneReps + ' su ' + planById(e.sess).reps : (e.doneMin ?? '?') + "'"}` : 'completata'}${e.dist ? ' · ' + kmTxt(e.dist) + ' km' : ''}${e.time && e.dist ? ' · ' + paceTxt(e.time, e.dist) + ' /km' : ''}${e.where === 'tread' ? ' · tapis' : ''}</span></span><span class="row" style="gap:4px" aria-label="Caviglia: ${e.ankleEnd ? ANKLE[e.ankleEnd][0] : 'non segnata'} a fine corsa, ${e.ankleMorning ? ANKLE[e.ankleMorning][0] : 'non segnata'} la mattina dopo">${ankleDot(e.ankleEnd)}${ankleDot(e.ankleMorning)}</span></button>`).join('')}</div>
      <div class="xs sub" style="margin:8px 4px 0;line-height:1.4">I due pallini sono la caviglia: a fine corsa e la mattina dopo. Le corse importate dall'Excel non li hanno. Tocca una corsa per correggerla.</div>`
      : `<div class="card small sub" style="line-height:1.45">Nessuna corsa ancora. Puoi caricare il tuo storico dall'Excel in Impostazioni → Carica lo storico della corsa.</div>`}</div>`;
    return h;
  }
  function runSessSheet(id) {
    const p = planById(id); const tries = runLog().filter(e => e.sess === id);
    sheet(`<h3 class="cond" style="font-size:30px">Seduta ${esc(numTxt(id))}</h3><div style="font-weight:700;margin:-4px 0 10px">${esc(fullName(p))}</div>
      <div class="small sub" style="margin:-6px 0 12px">${p.reps * p.run}' di corsa · ${planMin(p) + 10}' con le camminate</div>
      ${tries.length ? tries.map(e => `<button class="opt" data-act="runedit" data-v="${esc(e.id)}"><span class="grow"><b>${esc(dayTxt(e.date))}</b> · ${e.status === 'done' ? 'completata' : 'fermato a ' + (e.doneReps ?? '?') + ' su ' + p.reps}${e.dist ? ' · ' + kmTxt(e.dist) + ' km' : ''}${e.note ? `<br><span class="xs sub">${esc(e.note)}</span>` : ''}</span><span class="xs sub">modifica</span></button>`).join('') : '<div class="small sub" style="margin-bottom:12px">Non ancora fatta.</div>'}`);
  }
  function exportRunCSV() {
    const rows = [['Data', 'Seduta', 'Schema', 'Stato', 'Fatti', 'Dove', 'Tempo', 'Distanza (km)', 'Ritmo (/km)', 'Battiti', 'Vel. corsa', 'Vel. camminata', 'Inclinazione', 'Caviglia fine corsa', 'Caviglia mattina dopo', 'Nota']];
    for (const e of runLog()) {
      const p = e.sess ? planById(e.sess) : { reps: 1, run: e.cont, walk: 0 };
      rows.push([dOf(e.date).toLocaleDateString('it-IT'), e.sess ? numTxt(e.sess) : 'continua', e.sess ? fullName(p) : schemaTxt(p), e.status === 'done' ? 'Completata' : 'Fermato', e.doneReps ?? e.doneMin ?? '', e.where === 'tread' ? 'Tapis' : e.where === 'out' ? 'Aperto' : '', e.time ? mmss(e.time) : '', e.dist ? fmt(e.dist) : '', e.time && e.dist ? paceTxt(e.time, e.dist) : '', e.hr || '', e.vRun ? fmt(e.vRun) : '', e.vWalk ? fmt(e.vWalk) : '', e.incl != null ? fmt(e.incl) : '', e.ankleEnd ? ANKLE[e.ankleEnd][0] : '', e.ankleMorning ? ANKLE[e.ankleMorning][0] : '', e.note || '']);
    }
    const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\n');
    download('app-palestra-corse-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + csv, 'text/csv');
  }

  // ---------- CORPO (2.3): percorso dimagrimento, D10 ----------
  // Pesate (bilancia di casa + peso delle visite), foto settimanale allo specchio, visite del nutrizionista dal PDF.
  const BODY_COL = '#A4506A', BODY_TINT = '#E7A3B8', BODY_DEEP = '#8E3F57';
  const PLICHE = [['soprailiaca', 'Soprailiaca'], ['addominale', 'Addominale'], ['sopraspinale', 'Sopraspinale'], ['tricipitale', 'Tricipitale'], ['coscia', 'Coscia'], ['sottoscapolare', 'Sottoscapolare'], ['bicipitale', 'Bicipitale'], ['polpaccio', 'Polpaccio']];
  const CIRC = [['vita', 'Vita'], ['fianchi', 'Fianchi'], ['braccio', 'Braccio'], ['braccioContratto', 'Braccio contratto'], ['torace', 'Torace'], ['cosciaProssimale', 'Coscia prossimale'], ['cosciaMediana', 'Coscia mediana'], ['polpaccio', 'Polpaccio']];
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  // niente costanti qui dentro: è chiamata da bindData prima che questo blocco sia letto
  function ensureBody(st) { if (st && !st.body) st.body = { inizio: '2026-11-01', obiettivo: 68, pesate: [], visite: [], foto: [] }; if (st && st.body && !st.body.foto) st.body.foto = []; }
  const f1 = (x, n = 1) => x == null || isNaN(x) ? '–' : Number(x).toFixed(n).replace('.', ',');
  const sg = (x, n = 1) => x == null || isNaN(x) ? '–' : (x > 0.0001 ? '+' : x < -0.0001 ? '−' : '') + f1(Math.abs(x), n);
  const dDM = s => { const d = dOf(s); return d.getDate() + '/' + (d.getMonth() + 1); };
  const daysBetween = (a, b) => Math.round((dOf(b) - dOf(a)) / 864e5);
  const numOr = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? null : n; };

  // foto: in IndexedDB (troppo grandi per il localStorage); in S.body.foto solo {id, d}
  const FOTO = { db: null, url: {} };
  function fotoOpen() {
    return new Promise(res => {
      try { const r = indexedDB.open('asgym-foto', 1); r.onupgradeneeded = () => r.result.createObjectStore('foto', { keyPath: 'id' }); r.onsuccess = () => { FOTO.db = r.result; res(); }; r.onerror = () => res(); }
      catch (e) { res(); }
    });
  }
  function fotoLoadAll() {
    return new Promise(res => {
      if (!FOTO.db) return res([]);
      try { const q = FOTO.db.transaction('foto').objectStore('foto').getAll(); q.onsuccess = () => { (q.result || []).forEach(p => { FOTO.url[p.id] = p.url; }); res(q.result || []); }; q.onerror = () => res([]); }
      catch (e) { res([]); }
    });
  }
  function fotoPut(rec) { FOTO.url[rec.id] = rec.url; try { FOTO.db && FOTO.db.transaction('foto', 'readwrite').objectStore('foto').put(rec); } catch (e) {} }
  function fotoDel(id) { delete FOTO.url[id]; try { FOTO.db && FOTO.db.transaction('foto', 'readwrite').objectStore('foto').delete(id); } catch (e) {} }
  function fotoClear() { FOTO.url = {}; try { FOTO.db && FOTO.db.transaction('foto', 'readwrite').objectStore('foto').clear(); } catch (e) {} }
  const fotoList = () => [...(S.body.foto || [])].filter(p => FOTO.url[p.id]).sort((a, b) => a.d < b.d ? -1 : 1);
  function addFoto(d, url) {
    const id = 'f' + d;
    S.body.foto = (S.body.foto || []).filter(p => p.d !== d).concat({ id, d });
    fotoPut({ id, d, url }); save();
  }
  // ridimensiona una foto (file) a max 1000 px, JPEG
  function shrinkImg(file, max = 1000) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file); const img = new Image();
      img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.72)); };
      img.onerror = () => { URL.revokeObjectURL(u); rej(); };
      img.src = u;
    });
  }

  // calcoli: una pesata per giorno (media se due, es. casa + nutrizionista), tendenza = media esponenziale sul tempo (10 giorni)
  function bodySerie(all) {
    const B = S.body;
    const pts = B.pesate.map(p => ({ d: p.d, kg: p.kg, casa: true, nota: p.nota })).concat(B.visite.filter(v => v.peso != null).map(v => ({ d: v.data, kg: v.peso, nutr: true })));
    const by = {}; pts.forEach(p => { if (all || p.d >= B.inizio) (by[p.d] = by[p.d] || []).push(p); });
    return Object.keys(by).sort().map(d => ({ d, kg: by[d].reduce((a, b) => a + b.kg, 0) / by[d].length, items: by[d] }));
  }
  function bodyTrend(pts) { let t = null, prev = null; return pts.map(p => { t = t == null ? p.kg : t + (1 - Math.exp(-daysBetween(prev, p.d) / 10)) * (p.kg - t); prev = p.d; return Object.assign({}, p, { t }); }); }
  function bodyStato() {
    const pts = bodyTrend(bodySerie());
    if (!pts.length) return null;
    const last = pts[pts.length - 1], first = pts[0];
    const win = pts.filter(p => daysBetween(p.d, last.d) <= 42);   // velocità: retta sulla tendenza delle ultime 6 settimane
    let slope = 0;
    if (win.length > 2) {
      const xs = win.map(p => daysBetween(win[0].d, p.d)), ys = win.map(p => p.t);
      const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
      const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
      slope = den ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / den : 0;
    }
    const ob = S.body.obiettivo, manca = last.t - ob;
    let prev = null; if (slope < -0.005 && manca > 0) { prev = dOf(last.d); prev.setDate(prev.getDate() + Math.round(manca / -slope)); }
    const minimo = pts.reduce((a, b) => b.kg < a.kg ? b : a);
    return { pts, last, first, slope, manca, prev, minimo, perso: last.t - first.t, avanz: first.t > ob ? Math.max(0, Math.min(1, (first.t - last.t) / (first.t - ob))) : 0 };
  }
  const visiteOrd = () => [...S.body.visite].sort((a, b) => a.data < b.data ? -1 : 1);
  const grassoPct = v => v && v.grassa != null && v.peso ? v.grassa / v.peso * 100 : null;
  const lastPesata = () => [...S.body.pesate].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.ts || 0) - (b.ts || 0)).slice(-1)[0];
  function sabatoCorrente() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 1) % 7)); return ymd(d); }
  const serveFoto = () => !fotoList().some(p => p.d >= sabatoCorrente());
  const settBody = d => Math.floor(daysBetween(S.body.inizio, d) / 7) + 1;
  // 2.3.2: settimana da lunedì a domenica, con le pesate di quei giorni (casa + nutrizionista) e la loro media
  const lunediDi = d => { const x = dOf(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); };
  function bodyWeek(mon) {
    const sun = addDays(mon, 6);
    const list = S.body.pesate.filter(p => p.d >= mon && p.d <= sun).map(p => ({ d: p.d, kg: p.kg, nota: p.nota, id: p.id, ts: p.ts || 0 }))
      .concat(S.body.visite.filter(v => v.peso != null && v.data >= mon && v.data <= sun).map(v => ({ d: v.data, kg: v.peso, nutr: true, ts: 0 })))
      .sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.ts - b.ts);
    return { mon, sun, list, n: list.length, avg: list.length ? list.reduce((a, p) => a + p.kg, 0) / list.length : null };
  }
  const weekRange = w => GG_IT[dOf(w.mon).getDay()] + ' ' + dDM(w.mon) + ' – ' + GG_IT[dOf(w.sun).getDay()] + ' ' + dDM(w.sun);
  const GG_IT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  function renderWeekCard() {
    const cur = lunediDi(ymd());
    const mon = S.ui.bodyWeek && S.ui.bodyWeek <= cur ? S.ui.bodyWeek : addDays(cur, -7);   // di solito la settimana appena finita
    const w = bodyWeek(mon), pw = bodyWeek(addDays(mon, -7));
    const first = [...S.body.pesate.map(p => p.d), ...S.body.visite.map(v => v.data)].sort()[0];
    const canBack = first && lunediDi(first) < mon, canFwd = mon < cur;
    const diff = w.avg != null && pw.avg != null ? w.avg - pw.avg : null;
    const nav = (dir, ok, lab) => `<button data-act="bweek" data-v="${dir}" aria-label="${lab}" ${ok ? '' : 'disabled'} style="width:44px;height:44px;border-radius:12px;background:var(--paperSub);color:var(--ink);font-size:22px;font-weight:800">${dir < 0 ? '‹' : '›'}</button>`;
    return `<div class="rpaper" style="margin-top:14px"><div class="hero-band" style="background:${BODY_COL}"></div><div class="rpaper-in">
      <div class="row" style="justify-content:space-between;gap:8px">${nav(-1, canBack, 'Settimana prima')}
        <div style="text-align:center"><div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--paperMuted)">${mon === cur ? 'QUESTA SETTIMANA · IN CORSO' : mon === addDays(cur, -7) ? 'SETTIMANA SCORSA' : 'SETTIMANA'}</div><div style="font-size:16px;font-weight:800">${weekRange(w)}</div></div>
        ${nav(1, canFwd, 'Settimana dopo')}</div>
      ${w.n ? `<div class="hero-stats" style="grid-template-columns:repeat(2,minmax(0,1fr));border-top:0;padding-top:0">
          <div><span class="num" style="font-size:44px;color:${BODY_COL}">${f1(w.avg, 2)}</span><span>kg · peso medio</span></div>
          <div><span class="num" style="font-size:44px">${w.n}</span><span>pesat${w.n === 1 ? 'a' : 'e'}</span></div></div>
        <div style="font-size:13px;font-weight:600;color:#3D4247">${diff != null ? `<b style="color:${diff <= 0 ? '#2F7D4F' : '#A0522D'}">${sg(diff, 2)} kg</b> rispetto alla settimana prima (media ${f1(pw.avg, 2)}, ${pw.n} pesat${pw.n === 1 ? 'a' : 'e'})` : 'Nessuna pesata nella settimana prima da confrontare'}</div>
        <div>${w.list.map(p => `<div class="row" style="justify-content:space-between;min-height:40px;border-top:1px solid var(--paperLine);font-size:14px"><span class="grow">${esc(dayTxt(p.d))}${p.nutr ? ' · <span style="color:' + BODY_DEEP + ';font-weight:700">nutrizionista</span>' : ''}${p.nota ? ' · <span style="color:var(--paperMuted)">' + esc(p.nota) + '</span>' : ''}</span><span class="num" style="font-size:20px;font-weight:800">${f1(p.kg, 2)}</span></div>`).join('')}</div>`
      : `<div style="font-size:14px;color:var(--paperMuted);padding:6px 0">Nessuna pesata in questa settimana.</div>`}
      </div></div>`;
  }

  // grafico: pesate grigie, visite a rombo, tendenza lampone, obiettivo tratteggiato se in scala (SVG largo quanto la scheda)
  function bodyChart(pts, H, label) {
    if (pts.length < 2) return '<div class="xs" style="color:var(--paperMuted)">Servono almeno due pesate per il grafico.</div>';
    const W = 340, pL = 6, pR = 30, pT = 8, pB = 22;
    const lo0 = Math.min(...pts.map(p => Math.min(p.t, ...p.items.map(i => i.kg)))), hi0 = Math.max(...pts.map(p => Math.max(p.t, ...p.items.map(i => i.kg))));
    const lo = Math.floor(lo0 * 2) / 2 - 0.25, hi = Math.ceil(hi0 * 2) / 2 + 0.25;
    const d0 = pts[0].d, span = Math.max(1, daysBetween(d0, pts[pts.length - 1].d));
    const X = d => pL + daysBetween(d0, d) / span * (W - pL - pR), Y = v => pT + (hi - v) / (hi - lo) * (H - pT - pB);
    let g = ''; const step = hi - lo > 6 ? 2 : hi - lo > 2.6 ? 1 : 0.5;
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) g += `<line x1="0" x2="${W - pR + 2}" y1="${Y(v)}" y2="${Y(v)}" stroke="#DAD8D2"/><text x="${W - pR + 5}" y="${Y(v) + 4}" font-size="11" font-weight="700" fill="#5B6066">${f1(v, v % 1 ? 1 : 0)}</text>`;
    const lab = [pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1]];
    lab.forEach((p, i) => { g += `<text x="${Math.min(W - pR - 30, Math.max(0, X(p.d) - (i === 2 ? 30 : i ? 15 : 0)))}" y="${H - 4}" font-size="11" font-weight="700" fill="#5B6066">${dDM(p.d)}</text>`; });
    const ob = S.body.obiettivo;
    if (ob >= lo && ob <= hi) g += `<line x1="0" x2="${W - pR}" y1="${Y(ob)}" y2="${Y(ob)}" stroke="#2F7D4F" stroke-width="2" stroke-dasharray="6 5"/>`;
    pts.forEach(p => p.items.forEach(it => {
      g += it.nutr ? `<rect x="${X(p.d) - 5}" y="${Y(it.kg) - 5}" width="10" height="10" transform="rotate(45 ${X(p.d)} ${Y(it.kg)})" fill="#F4F3EF" stroke="${BODY_COL}" stroke-width="2.5"/>` : `<circle cx="${X(p.d)}" cy="${Y(it.kg)}" r="3.5" fill="#B9B6AE"/>`;
    }));
    g += `<path d="M${pts.map(p => X(p.d).toFixed(1) + ' ' + Y(p.t).toFixed(1)).join(' L')}" fill="none" stroke="${BODY_COL}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(label)}" style="display:block">${g}</svg>`;
  }

  // Oggi: riquadro Corpo
  function renderBodyCard() {
    const st = bodyStato(); const lp = lastPesata(); const v = visiteOrd(); const lv = v[v.length - 1], pv = v[v.length - 2];
    const foto = serveFoto(); const sab = new Date().getDay() === 6;
    if (!st) return `<div class="hero"><div class="hero-band" style="background:${BODY_COL}"></div><div class="hero-in"><div style="font-size:17px;font-weight:800">Ancora nessuna pesata</div><div class="xs" style="color:var(--paperMuted)">Segna il primo peso, oppure carica lo storico da Impostazioni → Corpo.</div><button class="hero-go" style="background:${BODY_COL};color:#fff" data-act="bodypeso">Segna il peso</button></div></div>`;
    const pc = Math.round(st.avanz * 100);
    return `<div class="hero"><div class="hero-band" style="background:${BODY_COL}"></div><div class="hero-in">
      <div class="row hero-top"><span>CORPO · SETTIMANA ${settBody(ymd())}</span><span>DAL ${dDM(S.body.inizio)}</span></div>
      <div class="row" style="justify-content:space-between;align-items:flex-end">
        <div><div class="row" style="align-items:baseline;gap:6px"><span class="hero-day" style="color:${BODY_COL};font-size:clamp(64px,20vw,80px)">${f1(st.last.t)}</span><span style="font-size:18px;font-weight:700;color:#3D4247">kg</span></div><div class="xs" style="font-weight:700;color:var(--paperMuted);margin-top:4px">peso di tendenza</div></div>
        <div style="text-align:right"><div class="num" style="font-size:30px;font-weight:800;color:${st.perso <= 0 ? '#2F7D4F' : '#A0522D'}">${sg(st.perso)}</div><div class="xs" style="font-weight:700;color:var(--paperMuted)">kg dall'inizio<br>${sg(st.slope * 7, 2)} a settimana</div></div>
      </div>
      ${bodyChart(st.pts, 90, 'Andamento del peso dall\'inizio del percorso')}
      <div><div class="row" style="justify-content:space-between;font-size:13px;font-weight:700;color:#3D4247"><span>Obiettivo ${f1(S.body.obiettivo, S.body.obiettivo % 1 ? 1 : 0)} kg · mancano ${f1(Math.max(0, st.manca))}</span><span>${pc}%</span></div>
        <div style="height:8px;border-radius:4px;background:var(--paperLine);margin-top:6px;overflow:hidden"><div style="width:${pc}%;height:100%;background:${BODY_COL}"></div></div>
        <div class="xs" style="color:var(--paperMuted);margin-top:6px">${st.prev ? 'Al ritmo di ora: ' + MESI[st.prev.getMonth()] + ' ' + st.prev.getFullYear() : 'Per la previsione serve una tendenza in calo'}${lv && grassoPct(lv) != null ? ' · grasso ' + f1(grassoPct(lv)) + '%' + (pv && grassoPct(pv) != null ? ' (era ' + f1(grassoPct(pv)) + '%)' : '') : ''}</div></div>
      <div style="border-top:1px solid var(--paperLine);padding-top:12px;display:flex;flex-direction:column;gap:8px">
        ${(() => { const lw = bodyWeek(addDays(lunediDi(ymd()), -7)); return lw.n ? `<button data-act="bodyweek" style="text-align:left;background:var(--paperSub);border-radius:12px;padding:10px 12px;font-size:14px;color:#3D4247;min-height:44px"><b>Settimana scorsa</b> (${weekRange(lw)}): ${lw.n} pesat${lw.n === 1 ? 'a' : 'e'}, media <b style="color:${BODY_DEEP}">${f1(lw.avg, 2)} kg</b> ›</button>` : ''; })()}
        <div style="font-size:14px;font-weight:600;color:#3D4247">${foto ? (sab ? 'È sabato: tocca alla foto della settimana.' : 'Manca la foto di questa settimana (sabato ' + dDM(sabatoCorrente()) + ').') : 'Foto della settimana fatta.'}${lp ? ' Ultima pesata: ' + esc(dayTxt(lp.d)) + ', ' + f1(lp.kg, 2) + ' kg.' : ''}</div>
        ${foto ? `<button class="hero-go" style="background:${BODY_COL};color:#fff" data-act="bodyfoto">Fai la foto della settimana</button>` : ''}
        <button class="hero-go" style="${foto ? `background:transparent;border:2px solid ${BODY_COL};color:${BODY_DEEP};height:52px;font-size:17px` : `background:${BODY_COL};color:#fff`}" data-act="bodypeso">Segna il peso</button>
      </div></div></div>
      <button class="card row runlink" data-act="bodyprog"><div class="grow" style="text-align:left"><div class="label">Progressi · Corpo</div><div style="font-size:14px;font-weight:700;margin-top:4px">Grafico, prima e dopo, visite del nutrizionista</div></div><span style="font-size:22px;color:var(--sub)">›</span></button>`;
  }

  // Segna il peso (vista 'peso'): numero grande con +/- 0,05, giorno, nota facoltativa
  let bp = null;
  function openPeso(id) {
    const e = id ? S.body.pesate.find(x => x.id === id) : null; const lp = lastPesata();
    bp = e ? { id: e.id, kg: e.kg, date: e.d, nota: e.nota || '', notaOpen: !!e.nota } : { kg: lp ? lp.kg : 76, date: ymd(), nota: '', notaOpen: false };
    view = 'peso'; render(); window.scrollTo({ top: 0 });
  }
  function renderPeso() {
    const st = bodyStato(); const lp = lastPesata(); const today = ymd();
    const days = [0, 1, 2].map(n => addDays(today, -n)); const other = !days.includes(bp.date);
    const nt = st ? st.last.t + (1 - Math.exp(-Math.max(0, daysBetween(st.last.d, bp.date)) / 10)) * (bp.kg - st.last.t) : bp.kg;
    const ref = bp.id ? null : lp; const diff = ref ? bp.kg - ref.kg : null;
    return `<div class="page runform"><div class="row" style="justify-content:space-between;height:40px"><button class="small sub" data-act="bpcancel" style="font-weight:600;min-height:44px">‹ Annulla</button><span class="xs sub">${bp.id ? 'Modifica pesata' : ''}</span></div>
      <h1 class="cond" style="font-size:38px;margin:6px 0 16px">${bp.id ? 'Correggi il peso' : 'Segna il peso'}</h1>
      <div class="rsec"><span class="label">Quando?</span>
        <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))">${days.map((d, n) => `<button aria-selected="${bp.date === d}" data-act="bpday" data-v="${d}">${n === 0 ? 'Oggi' : n === 1 ? 'Ieri' : esc(dayTxt(d))}</button>`).join('')}</div>
        <label class="rf" style="margin-top:4px"><span style="color:var(--sub)">Un altro giorno</span><input type="date" data-bp="date" max="${today}" value="${bp.date}" style="font-family:Inter,system-ui,sans-serif;font-size:17px;font-weight:700;height:48px;background:var(--card);color:var(--text);border-color:var(--line)"></label></div>
      <div class="rpaper"><div class="hero-band" style="background:${BODY_COL}"></div><div class="rpaper-in">
        <div class="row hero-top" style="justify-content:space-between;font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--paperMuted)"><span>PESO · ${esc(dayTxt(bp.date).toUpperCase())}</span><span>KG</span></div>
        <div class="row" style="justify-content:space-between;gap:8px">
          <button class="bpm" data-act="bppm" data-v="-1" aria-label="Meno 0,05 kg">−</button>
          <input class="bpnum" data-bp="kg" inputmode="decimal" aria-label="Peso in kg" value="${f1(bp.kg, 2)}" autocomplete="off">
          <button class="bpm" data-act="bppm" data-v="1" aria-label="Più 0,05 kg">+</button>
        </div>
        <div class="xs" style="text-align:center;font-weight:700;color:var(--paperMuted);margin-top:-4px">tocca il numero per scriverlo</div>
        <div class="hero-stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div><span class="num" id="bp-diff" style="color:${diff == null ? 'inherit' : diff <= 0 ? '#2F7D4F' : '#A0522D'}">${diff == null ? '–' : sg(diff, 2)}</span><span>${ref ? 'dall\'ultima (' + f1(ref.kg, 2) + ' · ' + esc(dayTxt(ref.d)) + ')' : 'dall\'ultima'}</span></div>
          <div><span class="num" id="bp-trend">${st ? f1(st.last.t) + ' → ' + f1(nt) : '–'}</span><span>peso di tendenza</span></div></div>
        <div style="font-size:14px;line-height:1.35;color:#3D4247">Una pesata sola non dice molto: conta la tendenza, che fa la media delle ultime pesate.</div>
        ${bp.notaOpen ? `<label class="rf"><span>NOTA (facoltativa)</span><input data-bp="nota" type="text" maxlength="80" value="${esc(bp.nota)}" placeholder="es. cena fuori ieri" style="font-family:Inter,system-ui,sans-serif;font-size:16px;font-weight:600;height:48px"></label>` : `<button data-act="bpnota" style="min-height:44px;border:1px dashed #B9B6AE;border-radius:12px;color:var(--paperMuted);font-weight:700;text-align:left;padding:0 14px">+ nota</button>`}
        <button class="hero-go" style="background:${BODY_COL};color:#fff" data-act="bpsave">Salva <span id="bp-save">${f1(bp.kg, 2)}</span> kg</button>
        ${bp.id ? `<button class="btn danger" data-act="bpdel">Elimina questa pesata</button>` : ''}
      </div></div>
      <div class="card" style="margin-top:14px;font-size:14px;line-height:1.4;color:var(--soft)"><div class="label" style="margin-bottom:4px">Per pesate confrontabili</div>Appena sveglio, dopo il bagno, prima di mangiare e bere, sempre con la stessa bilancia.</div></div>`;
  }
  function bpUpdate() {   // aggiorna i numeri senza ridisegnare (la tastiera resta aperta)
    const st = bodyStato(); const lp = bp.id ? null : lastPesata();
    const nt = st ? st.last.t + (1 - Math.exp(-Math.max(0, daysBetween(st.last.d, bp.date)) / 10)) * (bp.kg - st.last.t) : bp.kg;
    const a = $('#bp-trend'); if (a && st) a.textContent = f1(st.last.t) + ' → ' + f1(nt);
    const b = $('#bp-diff'); if (b && lp) { const d = bp.kg - lp.kg; b.textContent = sg(d, 2); b.style.color = d <= 0 ? '#2F7D4F' : '#A0522D'; }
    const c = $('#bp-save'); if (c) c.textContent = f1(bp.kg, 2);
  }
  function savePeso() {
    if (!(bp.kg > 30 && bp.kg < 250)) { toast('Controlla il peso'); return; }
    if (bp.date > ymd()) { toast('Non puoi segnare un peso nel futuro'); return; }
    const rec = { id: bp.id || 'p' + Date.now(), d: bp.date, kg: Math.round(bp.kg * 100) / 100, nota: (bp.nota || '').trim(), ts: Date.now() };
    const old = bp.id && S.body.pesate.find(x => x.id === bp.id); if (old && old.src) rec.src = old.src;
    S.body.pesate = S.body.pesate.filter(x => x.id !== rec.id).concat(rec);
    save(); bp = null; view = 'tabs'; render(); window.scrollTo({ top: 0 }); toast('Peso salvato: ' + f1(rec.kg, 2) + ' kg, ' + dayTxt(rec.d));
  }

  // Foto della settimana (vista 'foto'): fotocamera posteriore dal vivo con la foto precedente in trasparenza
  let bf = null, camStream = null;
  function openFoto() { bf = { shot: null, op: 0.4, err: null }; view = 'foto'; render(); window.scrollTo({ top: 0 }); }
  function stopCam() { if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; } }
  async function startCam() {
    const v = $('#bcam-v'); if (!v || !bf || bf.shot) return;
    try {
      if (!camStream) camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1440 }, height: { ideal: 1920 } }, audio: false });
      if (view !== 'foto' || !bf || bf.shot) { stopCam(); return; }
      v.srcObject = camStream; await v.play().catch(() => {});
    } catch (e) { stopCam(); if (bf && !bf.err) { bf.err = 'La fotocamera dal vivo non è disponibile qui: usa "Apri la Fotocamera".'; render(); } }
  }
  function shootCam() {
    const v = $('#bcam-v'); if (!v || !v.videoWidth) { toast('La fotocamera non è pronta'); return; }
    const vw = v.videoWidth, vh = v.videoHeight, r = 3 / 4;   // stessa inquadratura 3:4 che si vede a schermo
    let sw = vw, sh = vh, sx = 0, sy = 0; if (vw / vh > r) { sw = vh * r; sx = (vw - sw) / 2; } else { sh = vw / r; sy = (vh - sh) / 2; }
    const c = document.createElement('canvas'); c.width = 750; c.height = 1000; c.getContext('2d').drawImage(v, sx, sy, sw, sh, 0, 0, 750, 1000);
    bf.shot = c.toDataURL('image/jpeg', 0.72); stopCam(); render();
  }
  function renderFoto() {
    const prev = fotoList().slice(-1)[0]; const pu = prev ? FOTO.url[prev.id] : null;
    const ops = [[0, 'No'], [0.25, '25%'], [0.4, '40%'], [0.6, '60%']];
    const ghost = pu ? `<img class="bcam-ghost" src="${pu}" alt="" style="opacity:${bf.op}">` : '';
    let h = `<div class="page runform"><div class="row" style="justify-content:space-between;height:40px"><button class="small sub" data-act="bfcancel" style="font-weight:600;min-height:44px">‹ Annulla</button><span class="xs sub">SETTIMANA ${settBody(ymd())} · fronte</span></div>
      <h1 class="cond" style="font-size:38px;margin:6px 0 12px">Foto della settimana</h1>
      <div class="bcam">${bf.shot ? `<img src="${bf.shot}" alt="Foto appena scattata">` : bf.err ? `<div class="bcam-empty">${esc(bf.err)}</div>` : '<video id="bcam-v" playsinline muted autoplay></video>'}${ghost}
        ${prev ? `<span class="bcam-tag">sagoma: ${esc(dayTxt(prev.d))}</span>` : `<span class="bcam-tag">prima foto: di fronte, allo specchio</span>`}</div>`;
    if (pu) h += `<div class="rsec"><span class="label">Quanto si vede la foto di ${esc(dayTxt(prev.d))}</span><div class="seg" style="grid-template-columns:repeat(4,minmax(0,1fr))">${ops.map(([o, l]) => `<button aria-selected="${bf.op === o}" data-act="bfop" data-v="${o}">${l}</button>`).join('')}</div></div>`;
    if (bf.shot) h += `<div class="xs sub" style="margin:12px 4px;line-height:1.4">${pu ? 'Controlla di essere nella stessa posizione della volta scorsa.' : 'Dalla prossima settimana vedrai questa foto in trasparenza.'}</div>
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:10px"><button class="btn ghost" data-act="bfredo" style="height:56px">Rifai</button><button class="hero-go" style="background:${BODY_COL};color:#fff;height:56px" data-act="bfkeep">Tieni</button></div>`;
    else h += `<div class="xs sub" style="margin:12px 4px;line-height:1.4">Mettiti dentro la sagoma: stessa distanza dallo specchio, telefono alla stessa altezza, appena sveglio.</div>
      ${bf.err ? '' : `<button class="bshoot" data-act="bfshoot" aria-label="Scatta"></button>`}
      <label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer;margin-top:10px">Apri la Fotocamera dell'iPhone<input type="file" accept="image/*" capture="environment" data-act="bffile" hidden></label>`;
    return h + `<div class="xs sub" style="text-align:center;margin-top:12px">La foto resta nell'app e nel backup, non nel Rullino.</div></div>`;
  }

  // Report del nutrizionista (PDF Nutribook): letto sul telefono con pdf.js (lib/pdfjs), poi schermata di controllo
  let br = null, pdfLib = null;
  function loadPdfLib() {
    if (pdfLib) return pdfLib;
    pdfLib = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = 'lib/pdfjs/pdf.min.js';
      sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; res(window.pdfjsLib); };
      sc.onerror = () => { pdfLib = null; rej(new Error('lib')); };
      document.head.appendChild(sc);
    });
    return pdfLib;
  }
  // righe riconosciute dalla posizione (y), colonne dalle date in testa a ogni tabella (x): una casella vuota resta vuota
  function parseReport(pages) {
    const MES = { gen: 1, feb: 2, mar: 3, apr: 4, mag: 5, giu: 6, lug: 7, ago: 8, set: 9, ott: 10, nov: 11, dic: 12 };
    const LAB = {
      comp: [['peso kg', 'peso'], ['massa magra kg', 'magra'], ['massa grassa kg', 'grassa']],
      pliche: PLICHE.map(([k]) => [k, k]).concat([['totale', 'totale']]),
      circ: [['braccio contratto', 'braccioContratto'], ['braccio', 'braccio'], ['torace', 'torace'], ['vita', 'vita'], ['fianchi', 'fianchi'], ['coscia prossimale', 'cosciaProssimale'], ['coscia mediana', 'cosciaMediana'], ['polpaccio', 'polpaccio']]
    };
    const RD = /(\d{1,2})\s+(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)\s+(\d{4})/;
    const out = {}; let sez = null, cols = null;
    for (const items of pages) {
      const rows = [];
      items.filter(it => it.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x).forEach(it => { const r = rows.find(r => Math.abs(r.y - it.y) < 3); if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] }); });
      for (const r of rows) {
        r.items.sort((a, b) => a.x - b.x);
        const low = r.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
        if (/^dati antropometrici/.test(low)) { sez = 'comp'; continue; }
        if (/^pliche/.test(low)) { sez = 'pliche'; continue; }
        if (/^circonferenze/.test(low)) { sez = 'circ'; continue; }
        const found = [...low.matchAll(new RegExp(RD.source, 'g'))];
        if (found.length && found.length * 3 >= low.split(' ').length) {
          const parts = []; let buf = [];
          for (const it of r.items) { buf.push(it); const m = buf.map(b => b.str).join(' ').toLowerCase().replace(/\s+/g, ' ').trim().match(RD); if (m) { const l = buf[buf.length - 1]; parts.push({ iso: m[3] + '-' + String(MES[m[2]]).padStart(2, '0') + '-' + m[1].padStart(2, '0'), cx: (buf[0].x + l.x + l.w) / 2 }); buf = []; } }
          if (parts.length) cols = parts; continue;
        }
        if (!sez || !cols) continue;
        const lab = r.items.filter(i => /[a-zà-ù]/i.test(i.str)).map(i => i.str).join(' ').toLowerCase().replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
        const m0 = LAB[sez].find(([l]) => lab === l || lab.replace(/^\d+\s*/, '') === l); if (!m0) continue;
        for (const it of r.items) {
          const s = it.str.trim(); if (/[a-zà-ù]/i.test(s)) continue;
          const m = s.match(/^(-?\d+(?:[.,]\d+)?)(?:\s*\(([\d.,]+)%\))?$/); if (!m) continue;
          const cx = it.x + it.w / 2; if (cx < cols[0].cx - 60) continue;
          let best = cols[0], bd = Infinity; for (const c of cols) { const dd = Math.abs(c.cx - cx); if (dd < bd) { bd = dd; best = c; } }
          const val = parseFloat(m[1].replace(',', '.'));
          const V = out[best.iso] || (out[best.iso] = { data: best.iso, pliche: {}, circ: {} });
          if (sez === 'comp') { if (V[m0[1]] == null) V[m0[1]] = val; } else if (V[sez][m0[1]] == null) V[sez][m0[1]] = val;
        }
      }
    }
    return Object.values(out).sort((a, b) => a.data < b.data ? -1 : 1);
  }
  async function readReport(file) {
    toast('Leggo il report…');
    try {
      const lib = await loadPdfLib();
      const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const pages = [];
      for (let p = 1; p <= doc.numPages; p++) { const tc = await (await doc.getPage(p)).getTextContent(); pages.push(tc.items.map(i => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width }))); }
      const vis = parseReport(pages);
      const all = pages.flat().map(i => i.str).join(' '); const m = all.match(/Report\s+.*?\s+del\s+(\d{2}\/\d{2}\/\d{4})/i);
      const nome = m ? 'Report del ' + m[1] : file.name.replace(/\.pdf$/i, '');
      if (!vis.length) { const ok = await ask('Non ho trovato le tabelle', 'Il PDF non sembra un report del nutrizionista come quello dell\'11/12. Vuoi scrivere i dati di una visita a mano?', 'Scrivi a mano'); if (ok) openReportManual(); return; }
      br = { nome, visite: vis, sel: vis.length - 1 }; view = 'report'; render(); window.scrollTo({ top: 0 });
    } catch (e) { toast('Non riesco a leggere questo PDF'); }
  }
  function openReportManual() { br = { nome: 'Visita scritta a mano', manual: true, visite: [{ data: ymd(), pliche: {}, circ: {} }], sel: 0 }; view = 'report'; render(); window.scrollTo({ top: 0 }); }
  function renderReport() {
    const v = br.visite[br.sel]; const esiste = d => S.body.visite.some(x => x.data === d);
    const nNew = br.visite.filter(x => !esiste(x.data)).length, n = br.visite.length;
    const inp = (path, val) => `<input class="binp" inputmode="decimal" data-br="${path}" value="${val == null ? '' : f1(val, val % 1 ? 1 : 0)}" placeholder="—" autocomplete="off">`;
    const tb = (title, rows) => `<table class="btab"><thead><tr><th scope="col" style="width:62%">${title}</th><th scope="col">VALORE</th></tr></thead><tbody>${rows}</tbody></table>`;
    return `<div class="page runform"><div class="row" style="justify-content:space-between;height:40px"><button class="small sub" data-act="brcancel" style="font-weight:600;min-height:44px">‹ Annulla</button></div>
      <h1 class="cond" style="font-size:38px;margin:6px 0 12px">Controlla il report</h1>
      <div class="card" style="font-size:14px;line-height:1.4;color:var(--soft)"><b style="color:#fff">${esc(br.nome)}</b><br>${br.manual ? 'Scrivi i valori della visita: le caselle vuote restano vuote.' : `Ho trovato <b style="color:#fff">${n} visit${n === 1 ? 'a' : 'e'}</b>: ${nNew} nuov${nNew === 1 ? 'a' : 'e'}${n - nNew ? ', ' + (n - nNew) + ' da aggiornare' : ''}. Controlla i numeri e correggi se serve. Il PDF è stato letto qui sul telefono.`}</div>
      ${n > 1 ? `<div class="seg" style="grid-template-columns:repeat(${Math.min(5, n)},minmax(0,1fr));margin-top:12px">${br.visite.map((x, i) => `<button aria-selected="${br.sel === i}" data-act="brsel" data-v="${i}" style="height:52px;line-height:1.15"><span style="display:block;font-weight:800">${dDM(x.data)}</span><span style="display:block;font-size:10px;font-weight:700;color:${esiste(x.data) ? BODY_COL : '#2F7D4F'}">${esiste(x.data) ? 'AGGIORNA' : 'NUOVA'}</span></button>`).join('')}</div>` : ''}
      <div class="rpaper"><div class="hero-band" style="background:${BODY_COL}"></div><div class="rpaper-in">
        ${br.manual ? `<label class="rf"><span>GIORNO DELLA VISITA</span><input type="date" data-br="data" max="${ymd()}" value="${v.data}" style="font-family:Inter,system-ui,sans-serif;font-size:17px;height:48px"></label>` : `<div class="label" style="color:var(--paperMuted)">Visita del ${esc(dayTxt(v.data))} ${v.data.slice(0, 4)}</div>`}
        ${tb('COMPOSIZIONE', `<tr><th scope="row">Peso (kg)</th><td>${inp('peso', v.peso)}</td></tr><tr><th scope="row">Massa magra (kg)</th><td>${inp('magra', v.magra)}</td></tr><tr><th scope="row">Massa grassa (kg)</th><td>${inp('grassa', v.grassa)}</td></tr><tr><th scope="row">Grasso (%)</th><td style="padding-right:12px;font-weight:700" id="br-pct">${f1(grassoPct(v))}</td></tr>`)}
        ${tb('PLICHE (MM)', PLICHE.map(([k, l]) => `<tr><th scope="row">${l}</th><td>${inp('pliche.' + k, v.pliche[k])}</td></tr>`).join('') + `<tr><th scope="row">Totale</th><td>${inp('pliche.totale', v.pliche.totale)}</td></tr>`)}
        ${tb('CIRCONFERENZE (CM)', CIRC.map(([k, l]) => `<tr><th scope="row">${l}</th><td>${inp('circ.' + k, v.circ[k])}</td></tr>`).join(''))}
        <div class="xs" style="color:var(--paperMuted)">Vuoto = non misurato in quella visita.</div>
      </div></div>
      <button class="hero-go" style="background:${BODY_COL};color:#fff;margin-top:14px" data-act="brsave">Salva ${n} visit${n === 1 ? 'a' : 'e'}</button></div>`;
  }
  function saveReport() {
    const n = br.visite.length;
    br.visite.forEach(v => { S.body.visite = S.body.visite.filter(x => x.data !== v.data).concat(JSON.parse(JSON.stringify(v))); });
    S.ui.bodyA = S.ui.bodyB = null; br = null; save(); view = 'tabs'; S.ui.tab = 'progressi'; S.ui.progTab = 'corpo'; save(); render(); window.scrollTo({ top: 0 });
    toast(n === 1 ? 'Visita salvata' : n + ' visite salvate');
  }

  // Progressi → Corpo
  function renderCorpo() {
    const st = bodyStato(); const v = visiteOrd(); const fl = fotoList();
    let h = '';
    if (!st) h += `<div class="hero" style="margin-top:14px"><div class="hero-band" style="background:${BODY_COL}"></div><div class="hero-in"><b>Ancora nessuna pesata</b><button class="hero-go" style="background:${BODY_COL};color:#fff" data-act="bodypeso">Segna il peso</button></div></div>`;
    else {
      const rng = S.ui.bodyRange || 'tutto'; const lim = { mese: 31, tre: 92, tutto: 1e9 }[rng];
      const pts = st.pts.filter(p => daysBetween(p.d, st.last.d) <= lim);
      h += `<div class="hero" style="margin-top:14px"><div class="hero-band" style="background:${BODY_COL}"></div><div class="hero-in">
        <div class="row hero-top"><span>PESO · TENDENZA</span><span>${S.body.pesate.length} PESATE · ${v.length} VISITE</span></div>
        <div class="row" style="align-items:baseline;gap:6px;flex-wrap:wrap"><span class="hero-day" style="color:${BODY_COL};font-size:64px">${f1(st.last.t)}</span><b style="color:#3D4247">kg</b><b style="color:${st.perso <= 0 ? '#2F7D4F' : '#A0522D'};margin-left:6px">${sg(st.perso)} kg dal ${dDM(st.first.d)}</b></div>
        <div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr));background:var(--paperSub)">${[['mese', '1 mese'], ['tre', '3 mesi'], ['tutto', 'Tutto']].map(([k, l]) => `<button aria-selected="${rng === k}" data-act="brange" data-v="${k}" style="${rng === k ? 'background:var(--ink);color:#fff' : 'color:#3D4247'}">${l}</button>`).join('')}</div>
        ${bodyChart(pts, 200, 'Pesate, tendenza e visite del nutrizionista')}
        <div class="row xs" style="gap:14px;flex-wrap:wrap;font-weight:600;color:#3D4247"><span><svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4" fill="#B9B6AE"/></svg> pesata</span><span><svg width="16" height="10" aria-hidden="true"><path d="M1 5h14" stroke="${BODY_COL}" stroke-width="3" stroke-linecap="round"/></svg> tendenza</span><span><svg width="12" height="12" aria-hidden="true"><rect x="3" y="3" width="6" height="6" transform="rotate(45 6 6)" fill="none" stroke="${BODY_COL}" stroke-width="2"/></svg> nutrizionista</span></div>
        <div class="hero-stats" style="grid-template-columns:repeat(2,minmax(0,1fr));row-gap:12px">
          <div><span class="num">${sg(st.slope * 7, 2)}</span><span>kg a settimana</span></div>
          <div><span class="num">${f1(st.minimo.kg, 2)}</span><span>peso più basso · ${esc(dayTxt(st.minimo.d))}</span></div>
          <div><span class="num">${f1(Math.max(0, st.manca))} kg</span><span>mancano a ${f1(S.body.obiettivo, S.body.obiettivo % 1 ? 1 : 0)} kg</span></div>
          <div><span class="num">${st.prev ? MESI[st.prev.getMonth()].slice(0, 3) + ' ' + st.prev.getFullYear() : '–'}</span><span>obiettivo, al ritmo di ora</span></div></div>
      </div></div>`;
    }
    if (st) h += renderWeekCard();   // 2.3.2
    // prima e dopo
    const all = bodyTrend(bodySerie(true));
    const kgAt = d => { const p = all.filter(x => x.d <= d).pop(); return p ? p.kg : null; };
    if (fl.length >= 2 && (!fl.find(p => p.id === S.ui.baP) || !fl.find(p => p.id === S.ui.baD))) { S.ui.baP = fl[0].id; S.ui.baD = fl[fl.length - 1].id; }
    const P0 = fl.find(p => p.id === S.ui.baP), D0 = fl.find(p => p.id === S.ui.baD); const ba = S.ui.ba ?? 50;
    const opt = (sel) => fl.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(dayTxt(p.d))}</option>`).join('');
    h += `<div class="section"><span class="label">Prima e dopo · ${fl.length} foto</span><div class="card" style="display:flex;flex-direction:column;gap:10px">`;
    if (fl.length >= 2) h += `<div class="bba"><img src="${FOTO.url[P0.id]}" alt="Foto del ${esc(dayTxt(P0.d))}"><img id="ba-top" src="${FOTO.url[D0.id]}" alt="Foto del ${esc(dayTxt(D0.d))}" style="clip-path:inset(0 0 0 ${ba}%)"><span id="ba-line" class="bba-line" style="left:${ba}%"></span><span class="bcam-tag">PRIMA</span><span class="bcam-tag" style="left:auto;right:10px;background:${BODY_COL}">DOPO</span></div>
        <input class="brng" id="ba-r" type="range" min="0" max="100" value="${ba}" aria-label="Sposta la linea tra prima e dopo">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
          <label class="bsel"><span>PRIMA</span><select data-bsel="baP">${opt(S.ui.baP)}</select><span>${f1(kgAt(P0.d), 2)} kg</span></label>
          <label class="bsel"><span>DOPO</span><select data-bsel="baD">${opt(S.ui.baD)}</select><span>${f1(kgAt(D0.d), 2)} kg${kgAt(P0.d) != null && kgAt(D0.d) != null ? ' · ' + sg(kgAt(D0.d) - kgAt(P0.d), 2) : ''}</span></label></div>`;
    else h += `<div class="small sub" style="line-height:1.4">${fl.length ? 'Serve almeno un\'altra foto per il confronto.' : 'Ancora nessuna foto.'} Fai quella della settimana, o aggiungi quelle che avevi nell'Excel.</div>`;
    h += `<label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">+ Aggiungi una foto vecchia<input type="file" accept="image/*" data-act="bfold" hidden></label>
      ${fl.length ? `<div>${[...fl].reverse().map(p => `<div class="row" style="justify-content:space-between;min-height:48px;border-bottom:1px solid var(--line)"><span>${esc(dayTxt(p.d))}</span><button class="bx" data-act="bfdel" data-v="${p.id}" aria-label="Elimina la foto del ${esc(dayTxt(p.d))}">✕</button></div>`).join('')}</div>` : ''}</div></div>`;
    // visite
    h += `<div class="section"><span class="label">Visite del nutrizionista</span>`;
    if (v.length) {
      if (!v.find(x => x.data === S.ui.bodyA) || !v.find(x => x.data === S.ui.bodyB)) { S.ui.bodyB = v[v.length - 1].data; S.ui.bodyA = (v[v.length - 2] || v[0]).data; }
      const A = v.find(x => x.data === S.ui.bodyA), B = v.find(x => x.data === S.ui.bodyB);
      const vopt = sel => v.map(x => `<option value="${x.data}" ${x.data === sel ? 'selected' : ''}>${dDM(x.data)}/${x.data.slice(2, 4)}</option>`).join('');
      const kmax = Math.max(1, ...v.map(x => (x.magra || 0) + (x.grassa || 0)));
      const dp = B.peso != null && A.peso != null ? B.peso - A.peso : null, dg = B.grassa != null && A.grassa != null ? B.grassa - A.grassa : null, dm = B.magra != null && A.magra != null ? B.magra - A.magra : null;
      const msg = dp == null || dg == null || dm == null ? 'confronto' : dp < -0.05 ? (Math.abs(dm) < 0.3 ? 'il peso perso è tutto grasso, muscoli mantenuti' : dm < 0 ? 'hai perso grasso e un po\' di massa magra' : 'hai perso grasso e messo massa magra') : dp > 0.05 ? (dg > 0 ? 'il peso è salito, soprattutto di grasso' : 'il peso è salito, soprattutto di massa magra') : 'peso stabile';
      const row = (lab, a, b, n = 1) => { const dd = a != null && b != null ? b - a : null; return `<tr><th scope="row">${lab}</th><td>${f1(a, n)}</td><td style="font-weight:700">${f1(b, n)}</td><td style="font-weight:800;color:${dd != null && dd < 0 ? '#2F7D4F' : 'var(--paperMuted)'}">${sg(dd, n)}</td></tr>`; };
      const th = (t) => `<thead><tr><th scope="col" style="width:46%">${t}</th><th scope="col">${dDM(A.data)}</th><th scope="col">${dDM(B.data)}</th><th scope="col">DIFF.</th></tr></thead>`;
      h += `<div class="rpaper" style="margin-top:0"><div class="rpaper-in">
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px"><label class="bsel light"><span>DA</span><select data-bsel="bodyA">${vopt(S.ui.bodyA)}</select></label><label class="bsel light"><span>A</span><select data-bsel="bodyB">${vopt(S.ui.bodyB)}</select></label></div>
        <div style="background:#fff;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:8px"><b style="font-size:15px">Dal ${dDM(A.data)} al ${dDM(B.data)}: ${msg}</b>
          <div class="hero-stats" style="border:0;padding:0"><div><span class="num">${sg(dp)}</span><span>kg di peso</span></div><div><span class="num" style="color:${BODY_COL}">${sg(dg)}</span><span>kg di grasso</span></div><div><span class="num" style="color:${dm == null || dm >= -0.2 ? '#2F7D4F' : '#A0522D'}">${sg(dm)}</span><span>kg di magra</span></div></div></div>
        <div class="bbars">${v.map(x => `<div><span class="num" style="color:${BODY_COL}">${grassoPct(x) != null ? f1(grassoPct(x)) + '%' : '–'}</span><b><i style="height:${Math.round((x.grassa || 0) / kmax * 150)}px;background:${BODY_COL}"></i><i style="height:${Math.round((x.magra || 0) / kmax * 150)}px;background:#5B6066"></i></b><span>${dDM(x.data)}</span></div>`).join('')}</div>
        <div class="row xs" style="gap:14px;flex-wrap:wrap;font-weight:600;color:#3D4247"><span><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="${BODY_COL}"/></svg> massa grassa (% sopra)</span><span><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="#5B6066"/></svg> massa magra</span></div>
        <table class="btab">${th('CIRCONFERENZE (CM)')}<tbody>${CIRC.map(([k, l]) => row(l, A.circ[k], B.circ[k])).join('')}</tbody></table>
        <table class="btab">${th('PLICHE (MM)')}<tbody>${PLICHE.map(([k, l]) => row(l, A.pliche[k], B.pliche[k])).join('')}${row('<b>Totale</b>', A.pliche.totale, B.pliche.totale, 0)}</tbody></table>
        <button class="small" data-act="bvdel" data-v="${B.data}" style="align-self:flex-start;color:var(--paperMuted);text-decoration:underline;min-height:40px">Elimina la visita del ${dDM(B.data)}</button>
      </div></div>`;
    } else h += `<div class="card small sub" style="line-height:1.4">Carica il PDF del report del nutrizionista: dentro c'è anche lo storico delle visite precedenti.</div>`;
    h += `<label class="hero-go" style="background:${BODY_COL};color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;margin-top:10px">Carica il report del nutrizionista<input type="file" accept="application/pdf,.pdf" data-act="bpdf" hidden></label>
      <button class="btn ghost" data-act="bmanual" style="margin-top:8px">Scrivi una visita a mano</button></div>`;
    // pesate
    const pes = [...S.body.pesate].sort((a, b) => a.d > b.d ? -1 : a.d < b.d ? 1 : (b.ts || 0) - (a.ts || 0));
    h += `<div class="section"><span class="label">Pesate · tocca per correggere</span><div class="card" style="padding:4px 16px">${pes.length ? pes.slice(0, S.ui.bodyAll ? 999 : 12).map(p => `<button class="row" data-act="bpedit" data-v="${p.id}" style="width:100%;justify-content:space-between;min-height:48px;border-bottom:1px solid var(--line);text-align:left"><span class="grow">${esc(dayTxt(p.d))}${p.nota ? ' · <span class="sub">' + esc(p.nota) + '</span>' : ''}</span><span class="num" style="font-size:22px;font-weight:800">${f1(p.kg, 2)}</span></button>`).join('') : '<div class="small sub" style="padding:12px 0">Nessuna pesata.</div>'}
      ${pes.length > 12 && !S.ui.bodyAll ? `<button class="small sub" data-act="bodyall" style="min-height:44px;text-decoration:underline">Mostra tutte (${pes.length})</button>` : ''}</div></div>`;
    return h;
  }
  function exportBodyCSV() {
    const rows = [['Data', 'Peso kg', 'Fonte', 'Nota', 'Massa magra kg', 'Massa grassa kg', 'Grasso %', 'Vita cm', 'Totale pliche mm']];
    const ev = [...S.body.pesate.map(p => ({ d: p.d, kg: p.kg, f: 'casa', n: p.nota || '' })), ...S.body.visite.map(v => ({ d: v.data, kg: v.peso, f: 'nutrizionista', v }))].sort((a, b) => a.d < b.d ? -1 : 1);
    const cn = (x, n = 1) => x == null || isNaN(x) ? '' : f1(x, n);
    for (const e of ev) rows.push([e.d.split('-').reverse().join('/'), cn(e.kg, 2), e.f, e.n || '', e.v ? cn(e.v.magra) : '', e.v ? cn(e.v.grassa) : '', e.v ? cn(grassoPct(e.v)) : '', e.v ? cn(e.v.circ.vita) : '', e.v ? cn(e.v.pliche.totale, 0) : '']);
    download('app-palestra-corpo-' + ymd() + '.csv', '﻿' + rows.map(r => r.map(x => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(';')).join('\n'), 'text/csv');
  }

  // ---------- PROGRAMMI ----------
  function renderProgrammi() {
    const nw = nextWorkout();
    const curWeek = activeSession() ? activeSession().week : nw ? nw.w : 12;
    const sel = S.ui.progWeek || curWeek;
    const kind = S.ui.progKind || 'palestra';
    let h = `<div class="page"><h1 class="cond page-title">Programmi</h1>
      <div role="tablist" class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:14px"><button role="tab" aria-selected="${kind === 'palestra'}" data-act="progkind" data-v="palestra">Palestra</button><button role="tab" aria-selected="${kind === 'corsa'}" data-act="progkind" data-v="corsa">Corsa</button></div>`;
    if (kind === 'corsa') return h + renderRunPlan() + '</div>';
    h += `<div class="card"><div class="row" style="align-items:flex-start"><div class="grow"><div class="xs" style="font-weight:700;color:var(--green)">ATTIVO</div>
      <div class="cond" style="font-size:28px;margin-top:2px">${esc(P.name)}</div><div class="small sub" style="margin-top:4px">Upper · Lower · Push · Pull · Arms · di ${esc(P.author)}</div></div></div>
      <div class="row small sub" style="justify-content:space-between;margin:12px 0 8px"><span>Settimana ${curWeek} di ${P.weeks.length}</span><span>scarico in sett. 7</span></div>
      <div class="weeks">${P.weeks.map(wk => {
        const st = weekStats(wk.week);
        const cls = st.done === st.total ? 'done' : wk.week === curWeek ? 'now' : wk.deload ? 'deload' : 'todo';
        return `<button class="${cls}${wk.week === sel ? ' sel' : ''}" data-act="pweek" data-v="${wk.week}" aria-label="Settimana ${wk.week}"></button>`;
      }).join('')}</div></div>`;
    h += `<div class="section"><span class="label">Settimana ${sel}${P.weeks[sel - 1].deload ? ' · scarico' : ''}</span><div style="display:flex;flex-direction:column;gap:8px">`;
    P.weeks[sel - 1].days.forEach((d, di) => {
      if (d.rest) return;
      const done = sessionFor(sel, di);
      const isNext = nw && nw.w === sel && nw.d === di;
      const isAct = activeSession() && activeSession().week === sel && activeSession().day === di;
      const cls = done ? 'done' : (isNext || isAct) ? 'now' : 'todo';
      const right = done ? ICON.check : isAct ? '<span class="xs" style="font-weight:700">in corso</span>' : isNext ? '<span class="xs" style="font-weight:700">prossimo</span>' : '';
      h += `<button class="state ${cls}" data-act="dayinfo" data-w="${sel}" data-d="${di}" style="width:100%;text-align:left"><span class="dot" style="background:${d.color}"></span><span class="grow" style="font-size:15px;font-weight:${cls === 'now' ? 700 : 600}">${esc(d.name)}</span>${right}</button>`;
    });
    h += `</div></div><div class="section row"><button class="btn ghost" data-act="soon" data-v="L'import di nuovi programmi da Excel">Importa da Excel</button><button class="btn ghost" data-act="soon" data-v="L'elenco dei programmi passati">Programmi passati</button></div></div>`;
    return h;
  }
  function dayInfo(w, d) {
    const day = dayOf(w, d);
    const done = sessionFor(w, d);
    let h = `<h3 class="cond" style="font-size:30px">${esc(day.name)} · sett. ${w}</h3>`;
    day.slots.forEach((sl, si) => {
      const en = done && done.entries[si];
      const sets = en ? en.sets.filter(x => x.done).map(x => wtx(en.sub || sl.ex, x.w) + '×' + x.r).join(' · ') : '';
      h += `<div class="opt" style="flex-direction:column;align-items:flex-start;gap:2px"><b>${sl.group ? sl.group + ' · ' : ''}${esc(exName(sl.ex))}</b>
        <span class="xs sub">${sl.sets} serie · ${esc(sl.range)} rip · RIR ${sl.rir.map(x => x ?? '–').join('/')} · rec. ${esc(sl.restTxt)}${sl.tech ? ' · ' + TECH[sl.tech] : ''}</span>
        ${sets ? `<span class="small" style="color:var(--green)">${sets}</span>` : ''}</div>`;
    });
    const act = activeSession();
    if (!done) h += act ? `<button class="btn" data-act="resume">Riprendi l'allenamento in corso</button>` : gymBtn(false) + `<div style="height:8px"></div><button class="btn" data-act="start" data-w="${w}" data-d="${d}">Inizia questo allenamento</button>`;
    else h += `<button class="btn" data-act="editsess" data-v="${esc(done.id)}">Modifica questo allenamento</button>`;
    sheet(h);
  }

  // ---------- MODIFICA DI UN ALLENAMENTO PASSATO ----------
  let draft = null;
  function openEdit(id) {
    const s = S.sessions.find(x => x.id === id); if (!s) return;
    draft = { id, entries: JSON.parse(JSON.stringify(s.entries)) };
    closeSheet(); view = 'edit'; render(); window.scrollTo({ top: 0 });
  }
  function renderEdit() {
    const s = S.sessions.find(x => x.id === draft.id);
    const day = dayOf(s.week, s.day);
    document.documentElement.style.setProperty('--day', day.color);
    const num = 'style="width:100%;height:44px;background:var(--bg);color:#fff;border:1px solid var(--dash);border-radius:10px;padding:0 10px;font-size:17px;font-family:var(--cond);font-weight:700"';
    let h = `<header class="wo-head"><div class="wo-top"><button class="end" data-act="editcancel">Annulla</button><span>MODIFICA · ${esc(day.name.toUpperCase())} · SETT. ${s.week}</span><button class="end" data-act="editsave" style="background:#fff;color:var(--bg)">Salva</button></div></header><main class="wo-body">`;
    if (S.gyms.length > 1) h += `<button class="gymbtn" data-act="editgym" style="margin-bottom:10px"><span style="font-size:18px">📍</span><span class="grow" style="text-align:left"><b>${esc(gymById(draft.gym || gymOf(s)).name)}</b><br><span class="xs sub">palestra di questo allenamento · tocca per cambiare</span></span><span style="font-size:18px">▾</span></button>`;
    day.slots.forEach((sl, si) => {
      const en = draft.entries[si];
      const ex = (en && en.sub) || sl.ex;
      h += `<div class="card" style="margin-bottom:10px"><div style="font-weight:700">${sl.group ? sl.group + ' · ' : ''}${esc(exName(ex))}</div><div class="xs sub" style="margin:2px 0 10px">${esc(sl.range)} rip · ${isAssisted(ex) ? 'kg = assistenza' : 'kg'}</div>
        <div style="display:grid;grid-template-columns:44px 1fr 1fr 1fr 44px;gap:6px;align-items:center" class="xs sub"><span></span><span>Kg</span><span>Rip</span><span>RIR</span><span></span></div>`;
      (en ? en.sets : []).forEach((x, i) => {
        h += `<div style="display:grid;grid-template-columns:44px 1fr 1fr 1fr 44px;gap:6px;align-items:center;margin-top:6px"><span class="small sub">S${i + 1}</span>
          <input ${num} inputmode="decimal" aria-label="Kg serie ${i + 1}" data-edit="w" data-si="${si}" data-i="${i}" value="${x.w == null ? '' : fmt(x.w)}">
          <input ${num} inputmode="numeric" aria-label="Ripetizioni serie ${i + 1}" data-edit="r" data-si="${si}" data-i="${i}" value="${x.r ?? ''}">
          <input ${num} inputmode="numeric" aria-label="RIR serie ${i + 1}" data-edit="rir" data-si="${si}" data-i="${i}" value="${x.rir ?? ''}">
          <button class="iconbtn" style="background:var(--dim)" data-act="editdel" data-si="${si}" data-i="${i}" aria-label="Elimina serie ${i + 1}">✕</button></div>`;
      });
      h += `<button class="btn ghost" style="margin-top:10px;height:44px" data-act="editadd" data-si="${si}">+ Aggiungi serie</button></div>`;
    });
    h += `<button class="btn danger" data-act="editdelsess" style="margin-top:6px">Elimina questo allenamento</button><div class="xs sub" style="margin-top:8px;text-align:center">Eliminandolo, il giorno torna "da fare" nel programma.</div></main>`;
    return h;
  }
  function numOrNull(v) { v = String(v).trim().replace(',', '.'); if (v === '') return null; const n = parseFloat(v); return isNaN(n) ? null : n; }

  // ---------- PROGRESSI ----------
  function allKeys() {
    const keys = [];
    P.weeks[0].days.forEach(d => !d.rest && d.slots.forEach(sl => { const k = keyOf(sl); if (!keys.find(x => x.k === k)) keys.push({ k, sl }); }));
    // anche le varianti usate al posto degli originali
    for (const s of doneSessions()) { const day = dayOf(s.week, s.day); for (const [si, en] of Object.entries(s.entries)) { const sl = day.slots[+si]; if (sl && en.sub) { const k = keyOf(sl, en.sub); if (!keys.find(x => x.k === k)) keys.push({ k, sl, sub: en.sub }); } } }
    return keys;
  }
  function firstE(p) { return e1x(p.ex, p.sets[0].w, p.sets[0].r); }
  function progressStats() {
    const keys = allKeys();
    let ch = [], records = 0;
    const watch = [];
    for (const { k, sl, sub } of keys) {
      const list = perfs(k); if (!list.length) continue;
      if (list.length >= 2) { const a = firstE(list[0]), b = firstE(list[list.length - 1]); if (a > 0) ch.push(b / a - 1); }
      let best = 0, stall = 0;
      list.forEach((p, i) => { const e = Math.max(...p.sets.map(x => e1x(p.ex, x.w, x.r))); if (i > 0 && e > best + 0.01) { records++; stall = 0; } else if (i > 0) stall++; best = Math.max(best, e); });
      if (list.length >= 3) {
        const v = list.slice(-3).map(firstE);
        const down = v[2] < v[1] - 0.01 && v[1] < v[0] - 0.01;
        const rising = v[2] > v[1] + 0.01 && v[1] > v[0] + 0.01;   // sta risalendo: non è fermo
        if (down || (stall >= 2 && !rising)) watch.push({ k, sl, sub, list, down, stall });
      }
    }
    watch.sort((a, b) => (b.down - a.down) || (b.stall - a.stall));
    const vol = {}, sets = {}, recW = {};
    for (const s of doneSessions()) { vol[s.week] = (vol[s.week] || 0) + sessionVolume(s); for (const en of Object.values(s.entries)) sets[s.week] = (sets[s.week] || 0) + (en.sets || []).filter(x => x.done).length; recW[s.week] = (recW[s.week] || 0) + (s.records || 0); }
    const done = doneSessions().length;
    const total = P.weeks.reduce((n, w) => n + w.days.filter(d => !d.rest).length, 0);
    const nw = nextWorkout(); const act = activeSession();
    const cur = act ? act.week : nw ? nw.w : P.weeks.length;
    let streak = 0; for (let w = cur; w >= 1; w--) { if (vol[w] || sets[w]) streak++; else if (w !== cur) break; }
    const full = w => P.weeks[w - 1] && P.weeks[w - 1].days.every((d, di) => d.rest || sessionFor(w, di));
    let cmp = null; for (let w = cur; w >= 2; w--) { if (full(w) && full(w - 1) && vol[w - 1]) { cmp = { w, pct: Math.round(100 * (vol[w] / vol[w - 1] - 1)) }; break; } }
    return { change: ch.length ? ch.reduce((a, b) => a + b, 0) / ch.length : null, nChange: ch.length, records, watch, vol, sets, done, total, cur, streak, cmp };
  }
  function tons(kg) { return kg >= 1000 ? (Math.round(kg / 100) / 10).toString().replace('.', ',') + 't' : Math.round(kg) + ''; }
  function watchAdvice(w) {
    const ex = w.sub || w.sl.ex;
    if (w.down) return 'Due cali di fila: controlla sonno, alimentazione e recupero. Se succede su più esercizi insieme, valuta una settimana di scarico.';
    if (isAssisted(ex)) return 'Tieni la prima serie così e cura la discesa lenta: il progresso arriva prima nelle serie con assistenza.';
    const subs = ((CAT[w.sl.ex] || {}).subs || []).map(x => x.name);
    return (w.sl.rest ? 'Recupera il tempo pieno (' + w.sl.restTxt + ') prima della prima serie e punta a una ripetizione in più.' : 'Punta a una ripetizione in più nella prima serie.') + (subs.length && !w.sub ? ' Se resta fermo ancora, prova una variante (es. ' + subs[0] + ').' : '');
  }
  function renderProgressi() {
    const tab = S.ui.progTab || 'pano';
    let h = `<div class="page"><h1 class="cond page-title">Progressi</h1>
      <div role="tablist" class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button role="tab" aria-selected="${tab === 'pano'}" data-act="progtab" data-v="pano">Panoramica</button><button role="tab" aria-selected="${tab === 'ex'}" data-act="progtab" data-v="ex">Esercizi</button><button role="tab" aria-selected="${tab === 'corpo'}" data-act="progtab" data-v="corpo">Corpo</button></div>`;
    if (tab === 'corpo') return h + renderCorpo() + '</div>';
    if (S.gyms.length > 1) h += `<div class="xs sub" style="margin:10px 4px 0">📍 Record e confronti della ${esc(curGym().name)}: in ogni palestra si riparte da zero.</div>`;
    h += tab === 'ex' ? renderEsercizi() : renderPanoramica();
    return h + '</div>';
  }
  // 2.3.3: allenamenti in palestra per settimana (lunedì-domenica), richiesta di Andreas 21/12
  const sessDay = s => { const t = s.endedAt > 1e12 ? s.endedAt : s.startedAt > 1e12 ? s.startedAt : null; return t ? ymd(new Date(t)) : null; };
  function gymWeek(mon) {
    const sun = addDays(mon, 6);
    const list = doneSessions().map(s => ({ s, d: sessDay(s) })).filter(x => x.d && x.d >= mon && x.d <= sun)
      .sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.s.endedAt || 0) - (b.s.endedAt || 0));
    return { mon, sun, list, n: list.length, days: new Set(list.map(x => x.d)).size };
  }
  function renderGymWeek() {
    const cur = lunediDi(ymd());
    const mon = S.ui.gymWeek && S.ui.gymWeek <= cur ? S.ui.gymWeek : cur;   // di solito la settimana in corso
    const w = gymWeek(mon), pw = gymWeek(addDays(mon, -7));
    const dated = doneSessions().map(sessDay).filter(Boolean).sort();
    const canBack = dated.length && lunediDi(dated[0]) < mon, canFwd = mon < cur;
    const nav = (dir, ok, lab) => `<button data-act="gweek" data-v="${dir}" aria-label="${lab}" ${ok ? '' : 'disabled'} style="width:44px;height:44px;border-radius:12px;background:var(--paperSub);color:var(--ink);font-size:22px;font-weight:800;${ok ? '' : 'opacity:.35'}">${dir < 0 ? '‹' : '›'}</button>`;
    const perWeek = P.weeks[0] ? P.weeks[0].days.filter(d => !d.rest).length : 5;
    const dsx = w.n - pw.n;
    // i 7 giorni: pallino pieno nel colore del giorno fatto
    const strip = [0, 1, 2, 3, 4, 5, 6].map(k => { const d = addDays(mon, k); const xs = w.list.filter(x => x.d === d); const today = d === ymd();
      const c = xs.length ? dayOf(xs[0].s.week, xs[0].s.day).color : null;
      return `<div class="gwd ${today ? 'today' : ''}"><span class="gd" style="${c ? 'background:' + c + ';border-color:' + c : ''}">${xs.length > 1 ? xs.length : ''}</span><span class="gn">${GG_IT[dOf(d).getDay()]}</span></div>`; }).join('');
    const rows = w.list.map(({ s, d }) => { const day = dayOf(s.week, s.day); const dur = s.endedAt > 1e12 && s.startedAt > 1e12 ? Math.round((s.endedAt - s.startedAt) / 60000) : null;
      return `<div class="row" style="gap:10px;min-height:46px;border-top:1px solid var(--paperLine);font-size:14px"><span style="width:10px;height:10px;border-radius:5px;background:${day.color};flex:none"></span>
        <span class="grow"><b>${esc(dayTxt(d))} · ${esc(day.name)}</b><br><span style="color:var(--paperMuted);font-size:12px">sett. ${s.week} del programma${S.gyms.length > 1 ? ' · ' + esc((S.gyms.find(g => g.id === gymOf(s)) || {}).name || '') : ''}</span></span>
        ${dur ? `<span class="num" style="font-size:18px;font-weight:800">${dur >= 60 ? Math.floor(dur / 60) + 'h ' + String(dur % 60).padStart(2, '0') : dur + ' min'}</span>` : ''}</div>`; }).join('');
    return `<div class="rpaper" style="margin-top:14px"><div class="hero-band" style="background:var(--day,#4F7CAC)"></div><div class="rpaper-in">
      <div class="row" style="justify-content:space-between;gap:8px">${nav(-1, canBack, 'Settimana prima')}
        <div style="text-align:center"><div style="font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--paperMuted)">${mon === cur ? 'QUESTA SETTIMANA · IN CORSO' : mon === addDays(cur, -7) ? 'SETTIMANA SCORSA' : 'SETTIMANA'}</div><div style="font-size:16px;font-weight:800">${weekRange(w)}</div></div>
        ${nav(1, canFwd, 'Settimana dopo')}</div>
      <div class="hero-stats" style="grid-template-columns:repeat(2,minmax(0,1fr));border-top:0;padding-top:0">
        <div><span class="num" style="font-size:44px">${w.n}</span><span>allenament${w.n === 1 ? 'o' : 'i'} in palestra</span></div>
        <div><span class="num" style="font-size:44px">${w.days}<small style="font-size:22px;color:var(--paperMuted)"> / 7</small></span><span>giorni in palestra</span></div></div>
      <div class="gweek">${strip}</div>
      <div style="font-size:13px;font-weight:600;color:#3D4247">${mon === cur ? `La settimana scorsa: <b>${pw.n}</b> · il programma ne prevede ${perWeek}` : pw.n || w.n ? `<b style="color:${dsx > 0 ? '#2F7D4F' : dsx < 0 ? '#A0522D' : '#3D4247'}">${dsx > 0 ? '+' + dsx : dsx < 0 ? '−' + Math.abs(dsx) : 'Come'}</b> ${dsx ? 'rispetto alla settimana prima' : 'la settimana prima'} (${pw.n}) · il programma ne prevede ${perWeek}` : `Il programma ne prevede ${perWeek} a settimana`}</div>
      ${w.n ? `<div>${rows}</div>` : `<div style="font-size:14px;color:var(--paperMuted);padding:6px 0">Nessun allenamento in palestra in questa settimana.</div>`}
      </div></div>`;
  }
  function renderPanoramica() {
    const st = progressStats();
    const maxV = Math.max(1, ...Object.values(st.vol));
    let h = renderGymWeek();
    h += `<div class="card" style="margin-top:14px;display:flex;flex-direction:column;gap:12px">
      <div><div class="label" style="letter-spacing:.5px">${esc(P.name)} · sett. ${st.cur} di ${P.weeks.length}</div><div class="small" style="color:var(--soft);margin-top:2px">Forza media dall'inizio del programma</div></div>
      <div class="row" style="align-items:baseline;gap:10px"><span class="cond" style="font-size:64px;color:${st.change == null || st.change >= 0 ? 'var(--green)' : '#FF8A8A'}">${st.change == null ? '–' : (st.change >= 0 ? '+' : '−') + Math.abs(Math.round(st.change * 100)) + '%'}</span>
        <span class="xs sub" style="line-height:1.4">${st.nChange ? 'su ' + st.nChange + ' esercizi<br>prima volta → ultima volta' : 'servono almeno due allenamenti'}</span></div>
      <div class="tiles">
        <div class="tile" style="background:var(--dim)"><span class="xs sub" style="font-weight:700">ALLENAMENTI</span><span class="num" style="font-size:24px;font-weight:800">${st.done} / ${st.total}</span></div>
        <div class="tile" style="background:var(--dim)"><span class="xs sub" style="font-weight:700">RECORD</span><span class="num" style="font-size:24px;font-weight:800;color:var(--gold)">${st.records}</span></div>
        <div class="tile" style="background:var(--dim)"><span class="xs sub" style="font-weight:700">COSTANZA</span><span class="num" style="font-size:24px;font-weight:800">${st.streak} sett.</span></div></div></div>`;
    h += `<div class="card" style="margin-top:10px;display:flex;flex-direction:column;gap:10px">
      <div class="row" style="justify-content:space-between"><span class="label">Kg sollevati per settimana</span><span class="xs sub">S = scarico</span></div>
      <div class="wbars" role="img" aria-label="Kg sollevati per settimana">${P.weeks.map(wk => {
        const v = st.vol[wk.week] || 0;
        if (!v) return `<div class="wb"><div class="bar ${wk.deload ? 'deload' : 'empty'}" style="height:24px"></div></div>`;
        return `<div class="wb"><span class="v">${tons(v)}</span><div class="bar" style="height:${Math.max(8, Math.round(110 * v / maxV))}px;background:${wk.week === st.cur ? '#fff' : 'var(--day-blue,#4F7CAC)'}"></div></div>`;
      }).join('')}</div>
      <div class="wbars xs sub" style="height:auto">${P.weeks.map(wk => `<span style="text-align:center;${wk.week === st.cur ? 'color:#fff;font-weight:800' : ''}">${wk.deload ? 'S' : wk.week}</span>`).join('')}</div>
      <div class="row small" style="border-top:1px solid var(--line);padding-top:10px;color:var(--soft)"><span class="grow">Settimana ${st.cur}: ${st.sets[st.cur] || 0} serie</span>${st.cmp ? `<span style="font-weight:700;color:${st.cmp.pct >= 0 ? 'var(--green)' : '#FF8A8A'}">${st.cmp.pct >= 0 ? '▲ +' : '▼ '}${st.cmp.pct}% sett. ${st.cmp.w} vs ${st.cmp.w - 1}</span>` : ''}</div></div>`;
    h += `<div class="section"><div class="row" style="justify-content:space-between;padding:0 4px 8px"><span class="label">Da tenere d'occhio</span><span class="xs sub">${st.watch.length ? st.watch.length + (st.watch.length === 1 ? ' esercizio' : ' esercizi') : ''}</span></div>`;
    if (!st.watch.length) h += `<div class="state done" style="min-height:56px;color:#fff"><span class="grow small">Nessun esercizio fermo o in calo: continua così.</span>${ICON.check}</div>`;
    for (const w of st.watch.slice(0, 6)) {
      const ex = w.sub || w.sl.ex;
      const last3 = w.list.slice(-3).map(p => wtx(p.ex, p.sets[0].w) + ' × ' + p.sets[0].r).join(w.down ? ' → ' : ' · ');
      h += `<div class="watch ${w.down ? 'down' : ''}"><div class="row" style="justify-content:space-between;gap:8px"><span style="font-weight:700">${esc(exName(ex))} <span class="xs sub">${esc(w.sl.range)}</span></span>
        <span class="pill" style="${w.down ? 'background:#B03A3A;color:#fff' : 'background:var(--gold);color:var(--bg)'};font-size:12px;font-weight:800">${w.down ? 'IN CALO' : 'FERMO DA ' + (w.stall + 1) + ' VOLTE'}</span></div>
        <span class="num" style="font-size:18px;color:var(--soft)">${last3}</span>
        <span class="small" style="color:#E4E4E0;line-height:1.4">${esc(watchAdvice(w))}</span>
        <button class="xs" data-act="resetbase" data-v="${esc(w.k)}" style="align-self:flex-start;color:var(--sub);text-decoration:underline;min-height:32px">Ho cambiato attrezzo o variante: riparti da qui</button></div>`;
    }
    return h + `</div><div class="section"><button class="btn ghost" data-act="progtab" data-v="ex">Tutti gli esercizi e i record ›</button></div>`;
  }
  function renderEsercizi() {
    let h = `<div class="section" style="margin-top:14px"><span class="label">Record per esercizio</span><div style="display:flex;flex-direction:column;gap:8px">`;
    const keys = [];
    P.weeks[0].days.forEach(d => !d.rest && d.slots.forEach(sl => { const k = keyOf(sl); if (!keys.find(x => x.k === k)) keys.push({ k, sl }); }));
    for (const { k, sl } of keys) {
      const list = perfs(k); if (!list.length) continue;
      const best = bestOf(list); const lastP = list[list.length - 1]; const ex = lastP.ex;
      h += `<button class="state done" data-act="exstat" data-v="${esc(k)}" style="width:100%;text-align:left;color:#fff;min-height:56px"><span class="grow"><span style="font-weight:600">${esc(exName(sl.ex))}</span><br><span class="xs sub">${esc(sl.range)} rip · ultima ${wtx(ex, lastP.sets[0].w)} × ${lastP.sets[0].r}</span></span><span class="num" style="font-size:22px"><span style="color:var(--gold)">●</span> ${wtx(ex, best.w)} × ${best.r}</span></button>`;
    }
    h += `</div></div><div class="section"><div class="state todo" style="min-height:56px"><span class="grow small">Le statistiche avanzate arrivano nelle prossime versioni. Peso, foto e visite sono nella scheda Corpo.</span></div></div>`;
    return h;
  }
  function exStat(k) {
    const list = perfs(k);
    const [ex, range] = k.split('|');
    const pts = list.map(p => Math.max(...p.sets.map(x => e1x(p.ex, x.w, x.r))));
    const W = 320, H = 120, pad = 10;
    const mn = Math.min(...pts), mx = Math.max(...pts);
    const xy = pts.map((v, i) => [pad + (pts.length === 1 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (pts.length - 1)), H - pad - (mx === mn ? (H - 2 * pad) / 2 : (v - mn) / (mx - mn) * (H - 2 * pad))]);
    let h = `<h3 class="cond" style="font-size:28px">${esc(exName(ex))}</h3><div class="small sub" style="margin:-6px 0 10px">${esc(range)} rip · forza stimata nel tempo</div>
      <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Andamento della forza stimata"><polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="#8FB8CC" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${xy.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#fff"/>`).join('')}</svg>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:12px">`;
    for (const p of [...list].reverse()) {
      h += `<div class="row small" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0"><span class="sub">Sett. ${p.s.week}${p.s.endedAt ? ' · ' + new Date(p.s.endedAt).toLocaleDateString('it-IT') : ''}</span><span class="num" style="font-size:18px">${p.sets.map(x => wtx(p.ex, x.w) + '×' + x.r).join(' · ')}</span></div>`;
    }
    sheet(h + '</div>');
  }

  // ---------- IMPOSTAZIONI ----------
  function renderImpostazioni() {
    const sw = (k, l, d) => `<div class="setting"><div class="grow"><div style="font-weight:600">${l}</div><div class="xs sub">${d}</div></div><button class="switch" role="switch" aria-checked="${!!S.settings[k]}" aria-label="${l}" data-act="setting" data-v="${k}"></button></div>`;
    return `<div class="page"><h1 class="cond page-title">Impostazioni</h1>
      <div class="card" style="padding:4px 16px">${sw('sound', 'Suono a fine recupero', 'Un bip 10 secondi prima, tre bip alla fine. Si sente anche con il silenzioso')}${sw('flash', 'Schermo che lampeggia', '3 lampi 10 secondi prima, 5 a fine recupero')}
        <div class="setting"><div class="grow"><div style="font-weight:600">Vibrazione</div><div class="xs sub">10 secondi prima e a fine recupero, dove l'iPhone lo permette</div></div><button class="switch" role="switch" aria-checked="${S.settings.vibe !== false}" aria-label="Vibrazione" data-act="setting" data-v="vibe"></button></div>
        <button class="setting" data-act="testalert" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:600">Prova gli avvisi</div><div class="xs sub">Suono, lampeggio e vibrazione di fine recupero</div></div><span style="font-size:20px">▶</span></button>${sw('autoAdvance', 'Avanti automatico', 'A fine esercizio passa al successivo quando finisce il recupero')}
        <button class="setting" data-act="bw" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:600">Peso corporeo</div><div class="xs sub">Serve per i record degli esercizi con assistenza (trazioni)</div></div><span class="num" style="font-size:22px">${fmt(S.settings.bw)} kg</span></button>
        <button class="setting" data-act="gympick" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:600">Palestra</div><div class="xs sub">Resta quella dell'ultimo allenamento; la cambi anche da Oggi prima di iniziare</div></div><span style="font-weight:700">📍 ${esc(curGym().name)} ▾</span></button>
        <button class="setting" data-act="plates" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:600">Dischi della ${esc(curGym().name)}</div><div class="xs sub">Per il disegno di bilancieri e macchine a dischi e per i salti di +/−</div></div><span class="num" style="font-size:20px">${platesList().map(fmt).join(' · ')}</span></button></div>
      <div class="section"><span class="label">Corsa</span><div class="card" style="display:flex;flex-direction:column;gap:10px">
        <div class="small sub">${S.run.log.length} corse registrate${S.run.log.some(e => e.src === 'excel') ? ' (' + S.run.log.filter(e => e.src === 'excel').length + ' dall\'Excel)' : ''}. Lo storico dell'Excel si carica una volta sola dal file che ti prepara Claude (non va online).</div>
        <label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Carica lo storico della corsa<input type="file" accept="application/json,.json" data-act="import" hidden></label>
        <button class="btn ghost" data-act="runcsv">Esporta le corse per Excel (CSV)</button>
      </div></div>
      <div class="section"><span class="label">Corpo</span><div class="card" style="padding:4px 16px">
        <button class="setting" data-act="bodyob" style="width:100%;text-align:left"><div class="grow"><div style="font-weight:600">Obiettivo</div><div class="xs sub">Peso da raggiungere</div></div><span class="num" style="font-size:22px">${fmt(S.body.obiettivo)} kg</span></button>
        <label class="setting" style="width:100%"><div class="grow"><div style="font-weight:600">Inizio del percorso</div><div class="xs sub">Il grafico e la tendenza partono da qui</div></div><input type="date" data-bset="inizio" value="${S.body.inizio}" max="${ymd()}" style="background:transparent;color:#fff;border:1px solid var(--line);border-radius:10px;height:40px;padding:0 8px;font:inherit;font-weight:700"></label>
        <div class="small sub" style="padding:10px 0">${S.body.pesate.length} pesate${S.body.pesate.some(p => p.src === 'excel') ? ' (' + S.body.pesate.filter(p => p.src === 'excel').length + ' dall\'Excel)' : ''} · ${fotoList().length} foto · ${S.body.visite.length} visite. Lo storico dell'Excel si carica una volta sola dal file che ti prepara Claude.</div>
        <label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer;margin-bottom:10px">Carica lo storico del peso<input type="file" accept="application/json,.json" data-act="import" hidden></label>
        <button class="btn ghost" data-act="bodycsv" style="margin-bottom:12px">Esporta peso e visite per Excel (CSV)</button>
      </div></div>
      <div class="section"><span class="label">Backup dei dati</span><div class="card" style="display:flex;flex-direction:column;gap:10px">
        <div class="small sub">I dati (palestra, corsa e corpo, foto comprese) restano su questo iPhone. Fai un backup ogni tanto e salvalo su Google Drive o sul PC: se cambi telefono lo reimporti da qui.</div>
        <button class="btn" data-act="export">Esporta backup</button>
        <button class="btn ghost" data-act="csv">Esporta per Excel (CSV)</button>
        <label class="btn ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">Ripristina da un backup<input type="file" accept="application/json,.json" data-act="import" hidden></label>
        <div class="xs sub">Backup automatico su Google Drive: in arrivo in una prossima versione.</div>
      </div></div>
      <div class="section"><span class="label">Attenzione</span><button class="btn danger" data-act="reset">Azzera tutto e riparti dai dati dell'Excel</button></div>
      <div class="section"><button class="btn ghost" data-act="update">Cerca aggiornamenti</button></div>
      <div class="section xs sub" style="text-align:center">AS GYM · versione ${VERSION}</div></div>`;
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(() => {});
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function exportCSV() {
    const rows = [['Settimana', 'Giorno', 'Data', 'Esercizio', 'Range', 'Serie', 'Kg', 'Ripetizioni', 'RIR', 'Nota', 'Palestra']];
    for (const s of doneSessions()) {
      const day = dayOf(s.week, s.day);
      for (const [si, en] of Object.entries(s.entries)) {
        const sl = day.slots[+si]; if (!sl) continue;
        (en.sets || []).forEach((x, i) => { if (x.done) rows.push([s.week, day.name, s.endedAt ? new Date(s.endedAt).toLocaleDateString('it-IT') : '', exName(en.sub || sl.ex), sl.range, i + 1, wtxt(x.w), x.r ?? '', x.rir ?? '', i === 0 ? (en.note || en.sessNote || '') : '', gymById(gymOf(s)).name]); });
      }
    }
    const csv = rows.map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\n');
    download('app-palestra-' + new Date().toISOString().slice(0, 10) + '.csv', '﻿' + csv, 'text/csv');
  }

  // ---------- ALLENAMENTO ----------
  function renderWorkout(s) {
    const day = dayOf(s.week, s.day);
    document.documentElement.style.setProperty('--day', day.color);
    document.documentElement.style.setProperty('--dayOn', onDay(day.color));
    document.documentElement.style.setProperty('--dayTint', tintOf(day.color));
    document.documentElement.style.setProperty('--dayDeep', deepOf(day.color));
    const si = s.cur;
    const slot = day.slots[si];
    const en = ensureEntry(s, si);
    const ex = en.sub || slot.ex;
    const key = keyOf(slot, en.sub);
    const pos = s.seq.indexOf(si) + 1;
    let h = `<header class="wo-head"><div class="wo-top"><span class="row"><button class="end" data-act="leave" aria-label="Torna a Oggi" style="width:34px;padding:0;font-size:20px">‹</button>SETT. ${s.week} · ${esc(day.name.toUpperCase())}${P.weeks[s.week - 1].deload ? ' · SCARICO' : ''}</span><span class="row"><span>${pos}/${s.seq.length}</span><span class="clock" aria-label="Durata dell'allenamento">${ICON.stopwatch}<span id="wo-clock" class="num">${clockTxt(Date.now() - s.startedAt)}</span></span><button class="end" data-act="finish">Termina</button></span></div>
      <nav class="chips" aria-label="Esercizi di oggi">${s.seq.map((x, k) => {
        const sl = day.slots[x];
        const st = slotComplete(s, x) ? 'done' : x === si ? 'now' : 'todo';
        const lbl = (sl.group ? sl.group + ' ' : (k + 1) + ' · ') + shortName(exName((s.entries[x] && s.entries[x].sub) || sl.ex)) + (sl.hi !== day.slots.find(y => y.ex === sl.ex).hi ? ' ' + sl.range : '');
        return `<button class="chip ${st}" data-act="slot" data-v="${x}" ${x === si ? 'aria-current="step"' : ''}>${st === 'done' ? ICON.check.replace('class="check"', '') : ''}${esc(lbl)}</button>`;
      }).join('')}</nav></header><main class="wo-body">`;
    if (s.rest) h += renderRestCard(s, day);

    // intestazione esercizio
    h += `<div class="row" style="align-items:flex-start;justify-content:space-between">
      <div class="grow"><h1 class="cond ex-name">${esc(exName(ex))}</h1>
      <div class="ex-meta"><span>${esc(slot.range)} rip</span><span>RIR ${slot.rir.map(x => x ?? '–').join('/')}</span><span>${slot.rest ? restTxt(slot.rest) : 'superserie'}</span>${slot.warmup && slot.warmup !== '0' ? `<span>risc. ${esc(slot.warmup)}</span>` : ''}</div></div>
      <div class="row" style="flex:none;gap:6px">
        <a class="iconbtn" aria-label="Guarda il video" href="${esc(videoUrl(slot, en))}" target="_blank" rel="noopener">${ICON.play}</a>
        <button class="iconbtn" aria-label="Sostituisci esercizio" data-act="subs">${ICON.swap}</button>
        <button class="iconbtn" aria-label="Altre opzioni" data-act="exmenu">${ICON.more}</button></div></div>`;
    if (en.sub) h += `<div class="tag" style="margin-top:8px">Sostituisce ${esc(exName(slot.ex))}</div>`;
    if (slot.group) h += renderSSGuide(s, day, si);
    if (slot.tech) h += techBanner(slot, en);

    // note
    const cat = CAT[ex] || {};
    const m = meta(ex);
    const list = perfs(key);
    const lastP = list[list.length - 1];
    // note: tutte modificabili con un tocco; se vuote diventano una riga sottile
    const techTxt = (m.techNote != null) ? m.techNote : (cat.note || '');
    const noteRow = (kind, icon, label, color, txt, empty) => txt
      ? `<button class="note" data-act="note" data-v="${kind}">${icon}<div><div class="t" style="color:${color}">${label}</div><div class="b">${esc(txt)}</div></div></button>`
      : `<button class="note empty" data-act="note" data-v="${kind}">${icon}<span class="t" style="color:${color}">${label}</span><span class="add">${empty}</span></button>`;
    const infoAt = h.length;   // 2.1: note e Ultima/Record vanno sotto la serie (prima si vede cosa fare)
    h += `<div class="notes">`;
    h += noteRow('tech', ICON.info, 'TECNICA' + (m.techNote != null ? '' : ' (DAL PROGRAMMA)'), 'var(--cyan)', techTxt, '+ aggiungi');
    h += noteRow('my', ICON.pin, 'LA TUA NOTA', 'var(--gold)', m.myNote, '+ sedile, impugnatura…');
    if (lastP) h += noteRow('last', ICON.clock, 'NOTA DELL\'ULTIMA VOLTA', 'var(--sub)', lastP.note, '+ aggiungi');
    h += noteRow('sess', ICON.clock, 'NOTA DI OGGI', '#fff', en.sessNote, '+ aggiungi');
    h += `</div>`;

    // ultima / record per la serie attuale
    const curI = Math.min(en.sets.findIndex(x => !x.done) === -1 ? en.sets.length - 1 : en.sets.findIndex(x => !x.done), en.sets.length - 1);
    const lastSet = lastP ? (lastP.sets[curI] || lastP.sets[lastP.sets.length - 1]) : null;
    const best = bestOf(list);
    // macchina mai fatta qui: come riferimento l'ultima volta nell'altra palestra
    const oth = !lastP ? perfs(key, true).slice(-1)[0] : null;
    const othSet = oth ? (oth.sets[curI] || oth.sets[oth.sets.length - 1]) : null;
    h += `<div class="refs"><div class="ref"><span class="xs sub" style="font-weight:600">${othSet ? 'ULTIMA · ' + esc(gymById(gymOf(oth.s)).name.toUpperCase()) : 'ULTIMA' + (lastP ? ' · S' + lastP.s.week : '')}</span><span class="num"${othSet ? ' style="opacity:.6"' : ''}>${lastSet ? wtx(ex, lastSet.w) + ' × ' + lastSet.r : othSet ? wtx(ex, othSet.w) + ' × ' + othSet.r : '–'}</span></div>
      <div class="ref"><span class="xs" style="color:var(--gold);font-weight:600">RECORD</span><span class="num">${best ? wtx(ex, best.w) + ' × ' + best.r : '–'}</span></div></div>`;
    if (fatigue(key)) h += `<div class="warn">⚠ Due cali di fila su questo esercizio: controlla sonno e recupero. Se continua, valuta lo scarico.</div>`;
    const info = h.slice(infoAt); h = h.slice(0, infoAt);

    // serie
    h += `<div class="sets">`;
    const firstW = (en.sets.find(x => !x.done) || en.sets[0] || {}).w;
    const wu = warmups(slot, firstW);
    const wuTxt = wu.length ? wu.map(x => wtxt(x.w) + ' × ' + x.r).join(' · ')
      : (slot.warmup && slot.warmup !== '0' ? '<span style="font-size:17px">' + slot.warmup + (slot.warmup === '1' ? ' serie leggera' : ' serie leggere') + (isAssisted(ex) ? ' (più aiuto)' : '') + '</span>' : '');
    if (wu.length && !en.warmDone && !en.sets.some(x => x.done)) h += renderWarm(ex, slot, wu);
    else if (wuTxt) {
      h += `<button class="setrow ${en.warmDone ? 'done' : 'todo'}" data-act="warm"><span class="lbl">Risc.${String(slot.warmup).startsWith('0-') ? '<br><span class="xs">facolt.</span>' : ''}</span><span class="num">${wuTxt}</span>${en.warmDone ? ICON.check : '<span class="xs">tocca a fine riscaldamento</span>'}</button>`;
    }
    const nowIdx = en.sets.findIndex(x => !x.done);
    en.sets.forEach((x, i) => {
      if (x.done) {
        const isRec = best && x === best;
        h += `<button class="setrow done" data-act="reopen" data-v="${i}"><span class="lbl">Serie ${i + 1}</span><span class="num">${wtx(ex, x.w)} × ${x.r}${x.rir != null ? ' · RIR ' + x.rir : ''}</span>${isRec ? '<span class="pill" style="background:var(--gold);color:var(--bg);padding:2px 8px">REC</span>' : ''}${ICON.check}</button>`;
        if (x.askNext) h += `<div class="nextask"><span>Prossima volta, serie ${i + 1}:</span><div class="row" style="gap:8px"><button class="${x.next !== 'back' ? 'on' : ''}" data-act="nextpick" data-i="${i}" data-v="keep">Tieni ${fmt(x.w)} kg</button><button class="${x.next === 'back' ? 'on' : ''}" data-act="nextpick" data-i="${i}" data-v="back">Torna a ${fmt(x.prevW)} kg</button></div></div>`;
      } else if (i === nowIdx) {
        h += renderSetCard(s, si, slot, en, i, ex);
      } else {
        const g = suggest(slot, i, en.sub);
        h += `<div class="setrow todo"><span class="lbl">Serie ${i + 1}</span><span class="num">${wtx(ex, x.w)} × ${x.r ?? '–'}${g.rir != null ? ' · RIR ' + g.rir : ''}</span></div>`;
      }
    });
    h += `</div>`;
    if (nowIdx !== -1) h += renderTrend(ex, list, nowIdx, en.sets[nowIdx]);

    // tecnica speciale / esercizio completato
    if (nowIdx === -1) {
      if (en.tech && !en.tech.done) h += renderTech(en.tech, ex);
      else h += renderDoneCard(s, si, best);
    }
    h += `<div class="section"><span class="label">Note · ultima volta · record</span>${info}</div>`;
    h += `</main>`;

    // barra recupero / azioni (2.1: con una serie da fare c'è il pannello fisso)
    if (nowIdx !== -1) h += renderDock(s, si, slot, en, nowIdx, ex);
    else if (s.rest) {
      const left = (s.rest.endAt - Date.now()) / 1000;
      h += `<div class="restbar"><div class="fill" id="rest-fill" style="width:${Math.max(0, 100 * left / s.rest.total)}%"></div><div class="in"><span class="xs sub" style="font-weight:600">RECUPERO</span><span class="num time" id="rest-time">${mmss(left)}</span>
        <button data-act="rest" data-v="-15" aria-label="Togli 15 secondi">−15</button><button data-act="rest" data-v="15" aria-label="Aggiungi 15 secondi">+15</button><button data-act="skiprest" aria-label="Salta il recupero" style="width:44px">✕</button></div></div>`;
    } else {
      h += `<div class="restbar idle"><div class="in"><button data-act="list">${ICON.list}&nbsp; Esercizi</button><button data-act="restart" aria-label="Avvia il recupero">${ICON.stopwatch}&nbsp; Recupero</button><button data-act="sessnote">Nota</button></div></div>`;
    }
    return h;
  }
  // 2.1: riscaldamento calcolato, serie per serie, con dischi e cosa aggiungere
  function renderWarm(ex, slot, wu) {
    const eq = meta(ex).equip; const draw = eq && eq.type !== 'none' && !isAssisted(ex);
    let prev = null;
    const rows = wu.map((x, k) => {
      let pl = '';
      if (draw) { const p = platesFor(ex, x.w); if (p) { const one = p.c.mult === 1; pl = (p.list.length ? p.list.map(fmt).join(' + ') : 'nessun disco') + (one ? ' sul lato' : ' per lato');
        if (prev) { const d = +(p.side - prev.side).toFixed(2); if (d) pl += ` · ${d > 0 ? 'aggiungi' : 'togli'} ${fmt(Math.abs(d))}${one ? '' : ' per lato'}`; } prev = p; } }
      return `<div class="wrow"><span class="pc">${Math.round(x.p * 100)}%</span><span class="num">${wtxt(x.w)} × ${x.r}</span><span class="pl">${esc(pl)}</span></div>`;
    }).join('');
    return `<div class="warmbox"><div class="row" style="justify-content:space-between"><span class="label">Riscaldamento · ${wu.length} ${wu.length === 1 ? 'serie' : 'serie'}${String(slot.warmup).startsWith('0-') ? ' · facoltativo' : ''}</span><span class="xs sub">pausa 0-60 s</span></div>${rows}
      <div class="row" style="gap:8px"><button class="wbtn on" data-act="warm">Fatto ✓</button><button class="wbtn" data-act="warmskip">Salta</button></div>
      <div class="xs sub">Percentuali del programma sul peso della prima serie. Tra un esercizio e l'altro 1-2 minuti.</div></div>`;
  }
  // 2.1: "Occupata? Fai prima": scegli l'esercizio da fare subito dopo
  function busySheet() {
    const s = activeSession(); const day = dayOf(s.week, s.day);
    const nxt = nextIncomplete(s, s.cur);
    const list = s.seq.filter(si => si !== s.cur && !slotComplete(s, si));
    let h = `<h3>Macchina occupata?</h3><div class="small sub" style="margin:-6px 0 12px">Scegli cosa fare prima. L'ordine degli altri resta uguale.</div>`;
    for (const si of list) { const sl = day.slots[si];
      h += `<button class="opt" data-act="busypick" data-v="${si}"><span style="width:18px">${si === nxt ? '●' : '○'}</span><div><div style="font-weight:600">${sl.group ? sl.group + ' · ' : ''}${esc(exName((s.entries[si] && s.entries[si].sub) || sl.ex))}</div><div class="xs sub">${sl.sets} serie · ${esc(sl.range)} rip${si === nxt ? ' · era il prossimo' : ''}</div></div></button>`; }
    sheet(h);
  }
  function dockMore() {
    sheet(`<h3>Altro</h3><button class="opt" data-act="restartc">${ICON.stopwatch}&nbsp; Avvia il recupero</button><button class="opt" data-act="sessnotec">Nota di oggi</button><button class="opt" data-act="listc">${ICON.list}&nbsp; Esercizi di oggi (cambia ordine)</button><button class="opt" data-act="exmenuc">${ICON.more}&nbsp; Opzioni dell'esercizio</button>`);
  }
  // 2.0: recupero in grande, nel colore del giorno, con la serie che viene dopo
  function renderRestCard(s, day) {
    const left = Math.max(0, (s.rest.endAt - Date.now()) / 1000);
    const si = s.cur; const slot = day.slots[si]; const en = ensureEntry(s, si); const ex = en.sub || slot.ex;
    const i = en.sets.findIndex(x => !x.done);
    let next;
    if (i !== -1) { const x = en.sets[i]; const lp = perfs(keyOf(slot, en.sub)).slice(-1)[0]; const ls = lp && (lp.sets[i] || lp.sets[lp.sets.length - 1]);
      const pl = platesFor(ex, x.w); const pv = i > 0 ? platesFor(ex, en.sets[i - 1].w) : null; const d = pl && pv ? +(pl.side - pv.side).toFixed(2) : null;
      next = `<span class="xs">POI · ${esc(shortName(exName(ex)).toUpperCase())} · SERIE ${i + 1} DI ${en.sets.length}${i + 1 === en.sets.length ? ' (ULTIMA)' : ''}</span><span class="num nx">${wtx(ex, x.w)}${x.w ? `<small> ${isAssisted(ex) ? 'kg aiuto' : 'kg'}</small>` : ''} × ${x.r ?? '–'}</span>
        <span class="small" style="color:var(--paperMuted)">${ls ? 'Ultima volta ' + wtx(ex, ls.w) + ' × ' + ls.r : 'Prima volta qui'}${d != null ? ' · ' + (d === 0 ? 'dischi: non toccare niente' : (d > 0 ? 'aggiungi ' : 'togli ') + fmt(Math.abs(d)) + (pl.c.mult === 1 ? '' : ' per lato')) : ''}</span>
        ${slot.tech && i === slot.sets - 1 ? `<span class="small" style="color:var(--dayDeep);font-weight:800">⚡ Dopo questa serie: subito ${TECH_SHORT[slot.tech].toLowerCase()}</span>` : ''}
        <button class="ready" data-act="ready">Sono pronto · serie ${i + 1}</button>`; }
    else if (en.tech && !en.tech.done) next = `<span class="xs">POI</span><span class="nx2">${TECH[en.tech.type]}</span>`;
    else { const n = nextIncomplete(s, si); next = n != null ? `<span class="xs">POI · ${S.settings.autoAdvance ? 'SI PASSA DA SOLI A' : 'PROSSIMO'}</span><span class="nx2">${esc(exName((s.entries[n] && s.entries[n].sub) || day.slots[n].ex))}</span>` : `<span class="xs">POI</span><span class="nx2">Fine allenamento</span>`; }
    return `<section class="restcard" aria-label="Recupero"><div class="rc-top"><div class="tring big"><svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="54" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="11"/><circle id="rest-ring" cx="66" cy="66" r="54" fill="none" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-dasharray="${Math.max(0, 339 * left / s.rest.total)} 339" transform="rotate(-90 66 66)"/></svg><div class="in"><span class="num" id="rest-big">${mmss(left)}</span><span class="xs">su ${mmss(s.rest.total)}</span></div></div>
      <div class="rc-btns"><span class="xs" style="font-weight:800;letter-spacing:.1em">RECUPERO</span><button data-act="rest" data-v="15">+15 s</button><div class="row" style="gap:8px"><button data-act="rest" data-v="-15">−15</button><button data-act="skiprest">Salta</button></div></div></div>
      <div class="rc-next">${next}</div></section>`;
  }
  // 2.0: grafico "Ultime 6 volte" della stessa serie (forza stimata), con l'obiettivo di oggi tratteggiato
  function renderTrend(ex, list, i, x) {
    const hist = list.slice(-5).map(p => { const y = p.sets[i] || p.sets[p.sets.length - 1]; return { w: y.w, r: y.r, ex: p.ex }; }).filter(y => y.r != null);
    if (!hist.length) return '';
    const vals = hist.map(y => e1x(y.ex, y.w, y.r)); const today = x && x.r != null ? e1x(ex, x.w, x.r) : null;
    const all = today != null ? [...vals, today] : vals;
    const mn = Math.min(...all), mx = Math.max(...all), span = Math.max(mx - mn, 1);
    const W = 330, H = 78, n = hist.length + (today != null ? 1 : 0);
    const px = k => n === 1 ? W / 2 : 14 + k * (W - 28) / (n - 1), py = v => H - 12 - (v - mn) / span * (H - 26);
    const pts = vals.map((v, k) => `${px(k).toFixed(1)},${py(v).toFixed(1)}`).join(' ');
    const ch = vals.length > 1 ? (vals[vals.length - 1] / vals[0] - 1) * 100 : 0;
    const tr = vals.length < 2 ? ['', 'var(--sub)'] : ch > 2 ? ['in crescita', 'var(--green)'] : ch < -2 ? ['in calo', '#E5484D'] : ['stabile', 'var(--sub)'];
    const lk = vals.length - 1;
    const dash = today != null ? `<line x1="${px(lk)}" y1="${py(vals[lk])}" x2="${px(lk + 1)}" y2="${py(today)}" stroke="var(--dayTint)" stroke-width="3" stroke-dasharray="5 5" stroke-linecap="round"/><circle cx="${px(lk + 1)}" cy="${py(today)}" r="7" fill="var(--bg)" stroke="var(--text)" stroke-width="3"/>` : '';
    return `<div class="trend"><div class="row" style="justify-content:space-between"><span class="label">Ultime ${hist.length === 1 ? 'volta' : hist.length + ' volte'} · serie ${i + 1}</span><span style="font-weight:700;font-size:14px;color:${tr[1]}">${tr[0]}</span></div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Andamento della serie ${i + 1} ${tr[0]}" style="display:block;margin:6px 0 2px">${vals.length > 1 ? `<polyline points="${pts}" fill="none" stroke="var(--dayTint)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}${dash}${vals.map((v, k) => `<circle cx="${px(k)}" cy="${py(v)}" r="3.5" fill="var(--dayTint)"/>`).join('')}</svg>
      <div style="display:grid;grid-template-columns:repeat(${n},minmax(0,1fr));text-align:center;font-size:13px;color:var(--sub)">${hist.map(y => `<span>${wtx(y.ex, y.w)}×${y.r}</span>`).join('')}${today != null ? `<span style="color:var(--text);font-weight:800">oggi?<br><span style="font-weight:600;font-size:12px">${wtx(ex, x.w)}×${x.r}</span></span>` : ''}</div></div>`;
  }
  function videoUrl(slot, en) {
    let url = (CAT[slot.ex] || {}).video;
    if (en.sub) { const sb = ((CAT[slot.ex] || {}).subs || []).find(x => x.name === en.sub); url = sb ? sb.video : (CAT[en.sub] || {}).video; }
    return url || 'https://www.youtube.com/results?search_query=' + encodeURIComponent('Jeff Nippard ' + (en.sub || slot.ex));
  }
  // riquadro guida superserie: giro attuale, ordine degli esercizi e quando parte il recupero
  function renderSSGuide(s, day, si) {
    const g = day.slots[si].group;
    const mates = s.seq.filter(x => day.slots[x].group === g);
    const counts = mates.map(m => slotDoneCount(ensureEntry(s, m)));
    const rounds = Math.max(...mates.map(m => day.slots[m].sets));
    const allDone = mates.every((m, k) => counts[k] >= day.slots[m].sets);
    const round = allDone ? rounds : Math.min(rounds, Math.min(...mates.map((m, k) => counts[k] < day.slots[m].sets ? counts[k] : Infinity)) + 1);
    const restSec = Math.max(...mates.map(m => day.slots[m].rest));
    const last = mates[mates.length - 1];
    const steps = mates.map((m, k) => {
      const done = counts[k] >= round;
      const st = done ? 'done' : m === si ? 'now' : 'todo';
      const enM = ensureEntry(s, m);
      const exM = enM.sub || day.slots[m].ex;
      const nm = shortName(exName(exM));
      // peso e ripetizioni da preparare per questo giro (quelli già impostati nella serie)
      const set = enM.sets[Math.min(round, enM.sets.length) - 1] || {};
      const w = set.w != null ? set.w : set.wL;
      const r = set.r != null ? set.r : set.rL;
      const plan = (w != null || r != null) ? `<em class="num">${esc(wtx(exM, w))}${!isAssisted(exM) && w ? ' kg' : ''} × ${r != null ? r : '–'}</em>` : '';
      return `<button class="ss-step ${st}" data-act="slot" data-v="${m}">${done ? ICON.check : `<b>${String.fromCharCode(65 + k)}</b>`}<span class="ss-txt"><span>${esc(nm)}</span>${plan}</span></button>`;
    }).join('<span class="ss-arrow" aria-hidden="true">→</span>');
    const restDone = allDone || counts.every(c => c >= round);
    const lastName = shortName(exName((s.entries[last] && s.entries[last].sub) || day.slots[last].ex));
    return `<div class="ss-guide"><div class="ss-head"><span>SUPERSERIE ${esc(g)}</span><span>${allDone ? 'COMPLETATA' : 'GIRO ' + round + ' DI ' + rounds}</span></div>
      <div class="ss-steps">${steps}<span class="ss-arrow" aria-hidden="true">→</span><span class="ss-step rest ${restDone ? 'done' : 'todo'}">${ICON.clock}<span>${restTxt(restSec)}</span></span></div>
      <div class="ss-tip">Nessuna pausa tra gli esercizi: il recupero parte dopo ${esc(lastName)}.</div></div>`;
  }
  function shortName(n) {
    return n.replace(/^Machine |^Chest-Supported |^Single-Arm |^Single-Leg |^Close-Grip |^Incline |^Standing |^Seated /, '').replace(/ \(.*\)/, '');
  }
  // obiettivo della serie i (con il peso cambiato a mano o l'alternativa scelta)
  function setGoal(slot, i, en, ex) {
    const x = en.sets[i];
    const g = suggestToday(slot, i, en);
    const tgt = targetFor(slot, i, en.sub, x.w, en);
    if (tgt && !tgt.same) {
      g.w = tgt.w; g.r = tgt.r; g.up = false;
      if (tgt.alt) g.why = 'Hai scelto l\'alternativa: ' + fmt(tgt.w) + ' kg × ' + tgt.r + '.';
      else g.why = 'Peso cambiato: con ' + (isAssisted(ex) ? 'aiuto ' : '') + fmt(tgt.w) + ' kg l\'obiettivo equivalente è ' + tgt.r + (tgt.r === 1 ? ' ripetizione.' : ' ripetizioni.');
    }
    g.target = g.rir ?? slot.rir[i];
    return g;
  }
  // lato più debole l'ultima volta (va fatto per primo)
  function weakSide(ex, ls) {
    if (!ls || ls.rL == null || ls.rR == null) return null;
    const a = e1x(ex, ls.wL ?? ls.w, ls.rL), b = e1x(ex, ls.wR ?? ls.w, ls.rR);
    return Math.abs(a - b) < 0.01 ? null : a < b ? 'L' : 'R';
  }
  // 2.0-2.1: la serie in grande; +/−, RIR e Fatto sono nel pannello fisso in basso (renderDock)
  function renderSetCard(s, si, slot, en, i, ex) {
    const x = en.sets[i];
    const g = setGoal(slot, i, en, ex);
    const uni = meta(ex).unilateral; const asst = isAssisted(ex);
    const badge = g.w != null || g.r != null ? `<span class="sugg ${g.up ? '' : 'keep'}">${g.up ? '↑ prova' : 'obiettivo'} ${asst ? (g.w ? '−' + fmt(g.w) + ' kg aiuto × ' : 'senza aiuto × ') : (g.w ? fmt(g.w) + ' kg × ' : '')}${g.r}${g.rir != null ? ' · RIR ' + g.rir : ''}</span>` : '';
    const plist = perfs(keyOf(slot, en.sub)); const lp = plist[plist.length - 1];
    const ls = lp ? (lp.sets[i] || lp.sets[lp.sets.length - 1]) : null; const bs = bestAt(plist, i);
    const unit = asst ? (x.w ? 'kg aiuto' : '') : (x.w ? 'kg' : '');
    let big;
    if (uni) {
      const weak = weakSide(ex, ls); const sel = S.ui.side || 'B';
      const box = sd => { const w = x['w' + sd] ?? x.w, r = x['r' + sd] ?? x.r; const lw = ls ? (ls['w' + sd] ?? ls.w) : null, lr = ls ? (ls['r' + sd] ?? ls.r) : null;
        return `<button class="sidebox ${weak === sd ? 'weak' : ''} ${sel === sd ? 'sel' : ''}" data-act="side" data-v="${sd}" aria-pressed="${sel === sd}"><span class="t">${sd === 'L' ? 'SINISTRO' : 'DESTRO'}${weak === sd ? ' · PRIMA QUESTO' : ''}</span><span class="num">${wtx(ex, w)}<small>×</small>${r ?? '–'}</span><span class="l">${ls ? 'ultima ' + wtx(ex, lw) + ' × ' + (lr ?? '–') : 'prima volta'}</span></button>`; };
      big = `<div class="sides">${box('L')}${box('R')}</div>${weak ? `<div class="xs" style="color:var(--paperMuted);margin-top:-4px">L'ultima volta il ${weak === 'L' ? 'sinistro' : 'destro'} era più debole: fallo per primo e fermati lì con l'altro.</div>` : ''}`;
    } else {
      big = `<div class="bigt"><button class="num" data-act="wtype" data-i="${i}" data-s="" aria-label="Scrivi il carico">${wtx(ex, x.w)}</button>${unit ? `<span class="u">${unit}</span>` : ''}<span class="x">×</span><button class="num" data-act="rtype" data-i="${i}" data-s="" aria-label="Scrivi le ripetizioni">${x.r ?? '–'}</button></div>`;
    }
    // trazioni con assistenza: carico vero = peso corporeo − aiuto
    const effW = side => { const w = side ? (x['w' + side] ?? x.w) : x.w; return loadOf(ex, w); };
    const assist = asst ? `<div class="assist"><span>Carico effettivo</span><span class="num">${fmt(effW(''))} kg</span><span class="xs">= peso corporeo ${fmt(S.settings.bw || 77.5)} − aiuto ${fmt(x.w || 0)}. Meno aiuto = più forte.</span></div>` : '';
    const refTxt = [ls ? 'Ultima ' + wtx(ex, ls.w) + ' × ' + ls.r : '', bs ? 'record ' + wtx(ex, bs.w) + ' × ' + bs.r : ''].filter(Boolean).join(' · ');
    const prev = i > 0 ? en.sets[i - 1] : null;
    const lastTech = slot.tech && i === slot.sets - 1 ? `<button class="techstrip" data-act="techinfo" data-v="${slot.tech}">⚡ Ultima serie fino a cedimento, poi <b>subito ${TECH_SHORT[slot.tech].toLowerCase()}</b> · come si fa ›</button>` : '';
    return `<div class="setcard" id="setcard">${lastTech}<div class="row" style="justify-content:space-between"><span style="font-weight:700">Serie ${i + 1}${slot.sets > 1 ? ' di ' + slot.sets : ''}</span>${badge}</div>
      ${big}${assist}
      <div class="stats3"><div><span class="num" style="color:var(--dayDeep)">RIR ${g.target ?? '–'}</span><span>target</span></div><div><span class="num">${esc(slot.range)}</span><span>range</span></div><div><span class="num">${slot.rest ? mmss(slot.rest) : 'super'}</span><span>recupero</span></div></div>
      ${g.why || refTxt ? `<div class="coach">${g.why ? esc(g.why) : ''}${refTxt ? `<div class="ref2">${esc(refTxt)}</div>` : ''}</div>` : ''}
      ${g.alt && !uni ? (() => { const sg = suggest(slot, i, en.sub); const rec = { w: sg.w, r: sg.r }; const isRec = x.w === rec.w; const isAlt = x.w === g.alt.w;
        return `<div class="choice"><button class="${isRec ? 'on' : ''}" data-act="pickopt" data-i="${i}" data-w="${rec.w}" data-r="${rec.r}"><span class="k">★ CONSIGLIATO</span><span class="num">${fmt(rec.w)} kg × ${rec.r}</span></button><button class="${isAlt ? 'on' : ''}" data-act="pickopt" data-i="${i}" data-w="${g.alt.w}" data-r="${g.alt.r}"><span class="k">${esc(g.alt.lbl.toUpperCase())}</span><span class="num">${fmt(g.alt.w)} kg × ${g.alt.r}</span></button></div>`; })() : ''}
      ${uni ? renderPlates(ex, x, prev, 'L') + renderPlates(ex, x, prev, 'R') : renderPlates(ex, x, prev)}</div>`;
  }
  // 2.1: pannello fisso in basso, sotto il pollice: +/− kg e rip, RIR a un tocco, Fatto
  function renderDock(s, si, slot, en, i, ex) {
    const x = en.sets[i];
    const g = setGoal(slot, i, en, ex);
    const uni = meta(ex).unilateral; const asst = isAssisted(ex);
    const side = uni ? (S.ui.side || 'B') : '';
    const val = k => side && side !== 'B' ? (x[k + side] ?? x[k]) : side === 'B' ? (x[k + 'L'] ?? x[k]) : x[k];
    const wv = val('w'), rv = val('r');
    const rirSel = x.rir ?? null;
    const step = (k, v, u, lbl) => `<div class="dstep"><button class="pm" data-act="${k}" data-v="-1" data-i="${i}" data-s="${side}" aria-label="Diminuisci ${lbl}">−</button><button class="val" data-act="${k}type" data-i="${i}" data-s="${side}" aria-label="Scrivi ${lbl}"><span class="num">${v}</span><span class="u">${u}</span></button><button class="pm" data-act="${k}" data-v="1" data-i="${i}" data-s="${side}" aria-label="Aumenta ${lbl}">+</button></div>`;
    const left = s.rest ? (s.rest.endAt - Date.now()) / 1000 : 0;
    return `<div class="dock" id="dock">
      ${s.rest ? `<div class="dock-rest"><span class="xs">RECUPERO</span><span class="num" id="rest-dock">${mmss(left)}</span><button data-act="rest" data-v="15">+15</button><button data-act="ready">Sono pronto</button></div>` : ''}
      ${uni ? `<div class="dseg" role="group" aria-label="Lato">${[['L', 'Sinistro'], ['R', 'Destro'], ['B', 'Uguali']].map(([k, l]) => `<button data-act="side" data-v="${k}" aria-pressed="${side === k}">${l}</button>`).join('')}</div>` : ''}
      <div class="dsteps">${step('w', wv == null ? '–' : (asst && wv ? '−' + fmt(wv) : fmt(wv)), asst ? 'KG AIUTO' : 'KG', 'il carico')}${step('r', rv ?? '–', 'RIP', 'le ripetizioni')}</div>
      <div class="drir" role="group" aria-label="RIR"><span>RIR</span>${[0, 1, 2, 3].map(v => `<button class="${g.target === v ? 'target' : ''} ${rirSel === v ? 'sel' : ''}" data-act="rir" data-i="${i}" data-v="${v}" aria-pressed="${rirSel === v}">${v === 3 ? '3+' : v}</button>`).join('')}</div>
      <div class="drow"><button class="dmini" data-act="list" aria-label="Esercizi">${ICON.list}</button><button class="ddone ${slot.tech && i === slot.sets - 1 ? 'tech' : ''}" data-act="done" data-i="${i}">${slot.tech && i === slot.sets - 1 ? `Fatto → ${TECH_SHORT[slot.tech].toLowerCase()} ⚡` : `Fatto${rirSel == null && g.target != null ? ' · RIR ' + g.target : ''} ✓`}</button><button class="dmini" data-act="dmore" aria-label="Recupero e nota">${ICON.more}</button></div></div>`;
  }
  // spiegazione delle tecniche, dal PDF del programma (pagina "Workout Breakdown")
  const TECH_HOW = {
    drop: 'Arrivato a cedimento nell\'ultima serie, togli circa il 25% del peso e vai subito di nuovo a cedimento. Poi togli ancora circa il 25% e ripeti: 3 serie di fila, senza pausa.',
    myo: 'Dopo il cedimento nell\'ultima serie riposa 5 secondi e prova 2 ripetizioni. Ripeti il giro (5 secondi → 2 ripetizioni) finché non riesci più a farne 2 con il movimento completo. Di solito sono 1-3 giri.',
    hold: 'Dopo il cedimento nell\'ultima serie resta nella posizione più bassa, con i polpacci in allungamento sotto carico, per 30 secondi.',
  };
  // 2.3.1: avviso della tecnica e spiegazione apribile in qualsiasi momento
  const TECH_SHORT = { drop: 'Drop set', myo: 'Myo-reps', hold: 'Tenuta statica' };
  const TECH_STEPS = {
    drop: ['Fai l\'ultima serie fino a cedimento.', 'Senza pausa, togli circa il 25% del peso.', 'Vai di nuovo a cedimento.', 'Togli ancora circa il 25% e vai a cedimento una terza volta.', 'Solo ora parte il recupero.'],
    myo: ['Fai l\'ultima serie fino a cedimento.', 'Resta in posizione e riposa solo 5 secondi.', 'Prova 2 ripetizioni con il movimento completo.', 'Se le hai fatte: altri 5 secondi e altre 2. Di solito 1-3 giri.', 'Quando non riesci più a completarne 2, hai finito: parte il recupero.'],
    hold: ['Fai l\'ultima serie di polpacci fino a cedimento.', 'Senza mollare il peso, scendi con i talloni nella posizione più bassa.', 'Tieni lì, polpacci in allungamento sotto carico, per 30 secondi.', 'Solo ora parte il recupero.'],
  };
  const TECH_APP = {
    drop: 'L\'app ti propone già i due pesi dei cali (arrotondati ai pesi dell\'attrezzo). Segni le ripetizioni di ogni calo; peso e ripetizioni li puoi cambiare.',
    myo: 'L\'app fa partire da sola la pausa di 5 secondi con l\'anello e un bip. A ogni giro tocchi "2 ✓ · altro giro" oppure "1 · fine" / "0 · fine".',
    hold: 'L\'app fa il conto alla rovescia di 30 secondi con un bip a 10 secondi e alla fine. Se cedi prima, tocca "Mollato adesso".',
  };
  function techBanner(slot, en) {
    const t = slot.tech; const done = en.tech && en.tech.done; const doing = en.tech && !en.tech.done;
    const left = slot.sets - (en.sets || []).filter(x => x.done).length;
    const when = done ? 'fatta' : doing ? 'adesso' : left <= 1 ? 'dopo QUESTA serie, subito' : `dopo l'ultima serie (serie ${slot.sets})`;
    return `<button class="techban ${left <= 1 && !done ? 'now' : ''} ${done ? 'done' : ''}" data-act="techinfo" data-v="${t}" aria-label="Come si fa: ${TECH_SHORT[t]}">
      <span class="ti">⚡</span><span class="grow"><span class="tt">${TECH_SHORT[t].toUpperCase()} · ${esc(when)}</span><span class="ts">${done ? 'Tocca per rileggere come si fa' : 'Tocca per sapere come si fa'}</span></span><span class="tc">›</span></button>`;
  }
  function techSheet(type) {
    sheet(`<h3>⚡ ${TECH_SHORT[type]}</h3>
      <div class="small sub" style="margin:-6px 0 12px">Solo nell'ultima serie dell'esercizio, subito dopo il cedimento: <b style="color:var(--text)">niente recupero prima</b>.</div>
      ${howBox(type)}
      <ol class="techsteps">${TECH_STEPS[type].map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      <div class="small sub" style="margin-top:10px;line-height:1.45">${esc(TECH_APP[type])}</div>
      <button class="btn" style="margin-top:14px" data-x="ok">Ho capito</button>`, sc => sc.querySelector('[data-x="ok"]').addEventListener('click', closeSheet));
  }
  function howBox(type) {
    return `<div class="howto"><div class="t">COME SI FA · DAL PROGRAMMA</div><div class="b">${esc(TECH_HOW[type])}</div></div>`;
  }
  function techRing(left, total, big, small) {
    return `<div class="tring"><svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="10"/><circle id="tech-ring" cx="60" cy="60" r="48" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" stroke-dasharray="${Math.max(0, 302 * left / total)} 302" transform="rotate(-90 60 60)"/></svg><div class="in"><span class="num" id="tech-time">${big}</span><span class="xs">${small}</span></div></div>`;
  }
  // stepper per peso/ripetizioni/secondi delle tecniche: sempre modificabili (richiesta di Andreas)
  function tStep(act, k, val, unit, typeAct) {
    return `<div class="stepper"><button class="pm" data-act="${act}" data-k="${k}" data-v="-1" aria-label="Diminuisci ${unit}">−</button><button class="val" data-act="${typeAct}" data-k="${k}" aria-label="Scrivi ${unit}"><span class="num">${val}</span><span class="u">${unit.toUpperCase()}</span></button><button class="pm" data-act="${act}" data-k="${k}" data-v="1" aria-label="Aumenta ${unit}">+</button></div>`;
  }
  function renderTech(t, ex) {
    if (t.type === 'drop') {
      const cur = t.steps.findIndex(x => !x.done);
      return `<div class="techcard"><div class="techhead"><span class="cond">Drop set</span><span class="xs">togli ~25% e continua subito</span></div>${howBox('drop')}${t.steps.map((st, k) => st.done
        ? `<button class="setrow done" data-act="treopen" data-k="${k}"><span class="lbl">Calo ${k + 1}</span><span class="num">${wtx(ex, st.w)} × ${st.r}</span>${ICON.check}</button>`
        : k === cur ? `<div class="setcard"><div class="row" style="justify-content:space-between"><span style="font-weight:700">Calo ${k + 1} di ${t.steps.length}</span><span class="xs" style="color:var(--paperMuted)">a cedimento</span></div>
            <div class="bigt"><span class="num">${wtx(ex, st.w)}</span><span class="u">kg</span><span class="x">×</span><span class="num">${st.r}</span></div>
            <div class="steppers">${tStep('tw', k, wtx(ex, st.w), 'kg', 'twtype')}${tStep('tr', k, st.r, 'rip', 'trtype')}</div>
            <button class="btn dark" data-act="tdone" data-k="${k}">Fatto calo ${k + 1}</button></div>`
        : `<div class="setrow todo"><span class="lbl">Calo ${k + 1}</span><span class="num">${wtx(ex, st.w)} × ${st.r}</span></div>`).join('')}
        <button class="btn ghost" data-act="tskip">Salta la tecnica</button></div>`;
    }
    if (t.type === 'myo') {
      if (!t.v) { t.v = 2; t.r = 2; t.endAt = null; }
      const resting = t.endAt && t.endAt > Date.now();
      if (resting) ensureTechTick();
      const left = resting ? (t.endAt - Date.now()) / 1000 : 0;
      const rounds = t.mini.length ? `<div class="myo-rounds">${t.mini.map((r, k) => `<span class="${r >= t.r ? 'ok' : ''}">Giro ${k + 1} · ${r}</span>`).join('')}</div>` : '';
      const fails = []; for (let k = t.r - 1; k >= 0; k--) fails.push(`<button class="ghostp" data-act="mfin" data-v="${k}">${k} · fine</button>`);
      return `<div class="techcard"><div class="techhead"><span class="cond">Myo-reps</span><span class="xs">${t.mini.length ? 'giro ' + (t.mini.length + 1) : 'subito dopo l\'ultima serie'}</span></div>${howBox('myo')}${rounds}
        <div class="setcard">${resting
          ? `<div class="row" style="gap:14px;color:var(--ink)">${techRing(left, 5, Math.ceil(left), 'secondi')}<div class="grow"><div style="font-weight:800;font-size:18px">Pausa 5 secondi</div><div class="small" style="color:var(--paperMuted)">Poi prova ${t.r} ripetizioni${t.w ? ' con ' + wtx(ex, t.w) + ' kg' : ''}</div><button class="ghostp" style="margin-top:8px;width:100%" data-act="mgo">Vado subito</button></div></div>`
          : `<div class="row" style="justify-content:space-between"><span style="font-weight:700">Ora: prova ${t.r} ripetizioni</span><span class="xs" style="color:var(--paperMuted)">movimento completo</span></div>
            <div class="bigt"><span class="num">${wtx(ex, t.w)}</span><span class="u">kg</span><span class="x">×</span><span class="num">${t.r}</span></div>
            <button class="btn dark" data-act="mok">${t.r} ✓ · altro giro</button>
            <div class="row" style="gap:8px">${fails.join('')}</div>`}
          <div class="steppers">${tStep('tmw', 0, wtx(ex, t.w), 'kg', 'tmwtype')}${tStep('mr', 0, t.r, 'rip per giro', 'mrtype')}</div></div>
        <button class="btn ghost" data-act="tend">Fine myo-reps</button></div>`;
    }
    // tenuta statica
    const running = t.endAt && t.held == null;
    if (running) ensureTechTick();
    const left = running ? Math.max(0, (t.endAt - Date.now()) / 1000) : (t.held != null ? 0 : t.sec);
    return `<div class="techcard"><div class="techhead"><span class="cond">Tenuta statica</span><span class="xs">${t.sec} secondi in basso</span></div>${howBox('hold')}
      <div class="setcard">${running
        ? `<div class="row" style="gap:14px;color:var(--ink)">${techRing(left, t.sec, Math.ceil(left), 'secondi')}<div class="grow"><div style="font-weight:800;font-size:18px">Tieni giù</div><div class="small" style="color:var(--paperMuted)">Talloni bassi, polpacci in allungamento</div><button class="ghostp" style="margin-top:8px;width:100%" data-act="hlet">Mollato adesso</button></div></div>`
        : t.held != null
          ? `<div class="bigt"><span class="num">${t.held}</span><span class="u">secondi tenuti</span></div><button class="btn dark" data-act="tend">Fatto</button><button class="ghostp" data-act="hreset">Rifai il conto</button>`
          : `<div class="bigt"><span class="num">${t.sec}</span><span class="u">secondi</span></div>
            <div class="steppers">${tStep('thw', 0, wtx(ex, t.w), 'kg', 'thwtype')}${tStep('hs', 0, t.sec, 'secondi', 'hstype')}</div>
            <button class="btn dark" data-act="hstart">Avvia ${t.sec} secondi</button>`}</div>
      <button class="btn ghost" data-act="tskip">Salta la tecnica</button></div>`;
  }
  function renderDoneCard(s, si, best) {
    const day = dayOf(s.week, s.day);
    const en = s.entries[si];
    const nxt = nextIncomplete(s, si);
    const rec = en.recordNew;
    let h = `<div class="donecard"><div class="row"><span style="width:36px;height:36px;border-radius:18px;background:var(--green);display:flex;align-items:center;justify-content:center">${ICON.check.replace('#4CAF7A', '#121314')}</span>
      <div><div style="font-weight:700;font-size:17px">Esercizio completato</div>${rec ? `<div class="small" style="color:#B8E8C8">Nuovo record: ${(rec.txt || wtxt(rec.w))} × ${rec.r}</div>` : ''}</div></div>`;
    // 2.0: serie per serie, oggi contro l'ultima volta
    { const slot = day.slots[si]; const ex = en.sub || slot.ex; const lp = perfs(keyOf(slot, en.sub)).slice(-1)[0];
      const done = en.sets.filter(x => x.done);
      if (done.length) {
        const diff = (x, l) => { if (!l) return ['', 'var(--sub)']; if (x.w !== l.w && x.w != null && l.w != null) { const d = isAssisted(ex) ? l.w - x.w : x.w - l.w; return [(d > 0 ? '+' : '−') + fmt(Math.abs(x.w - l.w)) + ' kg', d > 0 ? 'var(--green)' : '#E5484D']; } const d = x.r - l.r; return d === 0 ? ['=', 'var(--sub)'] : [(d > 0 ? '+' : '−') + Math.abs(d) + ' rip', d > 0 ? 'var(--green)' : '#E5484D']; };
        h += `<div class="dtable"><div class="dh"><span>Serie</span><span>Oggi</span><span>Ultima</span><span style="text-align:right">Diff.</span></div>${done.map((x, k) => { const l = lp ? (lp.sets[k] || null) : null; const d = diff(x, l);
          return `<div class="dr"><span>${k + 1}</span><span class="num">${wtx(ex, x.w)} × ${x.r}</span><span class="num" style="color:var(--sub)">${l ? wtx(ex, l.w) + ' × ' + l.r : '–'}</span><span style="text-align:right;font-weight:800;color:${d[1]}">${d[0]}</span></div>`; }).join('')}</div>`;
        const t = en.tech; if (t && t.done && !t.skipped) h += `<div class="small" style="color:#B8E8C8">${t.type === 'drop' ? 'Drop set: ' + t.steps.filter(x => x.done).map(x => wtx(ex, x.w) + '×' + x.r).join(' → ') : t.type === 'myo' ? 'Myo-reps: ' + (t.mini.length ? t.mini.join(' + ') + ' rip' : 'nessun giro') : 'Tenuta statica: ' + (t.held ?? t.sec) + ' s'}</div>`;
      } }
    if (nxt != null) {
      const auto = s.rest && S.settings.autoAdvance ? `PARTE DA SOLO TRA <span id="next-cd">${mmss((s.rest.endAt - Date.now()) / 1000)}</span> · O TOCCA ORA` : 'PROSSIMO';
      h += `<button class="next-btn" data-act="slot" data-v="${nxt}"><span><span class="xs" style="font-weight:700;color:#5B6066">${auto}</span><br><span style="font-weight:700;font-size:16px">${esc(exName((s.entries[nxt] && s.entries[nxt].sub) || day.slots[nxt].ex))}</span></span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
      if (s.seq.filter(x => x !== si && !slotComplete(s, x)).length > 1) h += `<button class="btn ghost" data-act="busy">Occupata? Fai prima un altro</button>`;
    } else {
      h += `<button class="btn" data-act="finish">Hai finito: termina l'allenamento</button>`;
    }
    return h + '</div>';
  }

  function checkRecord(s, si) {
    const day = dayOf(s.week, s.day);
    const slot = day.slots[si];
    const en = s.entries[si];
    const prev = bestOf(perfs(keyOf(slot, en.sub)));
    // prima volta in questa palestra: niente "record" (non si confronta con l'altra palestra)
    if (!prev && perfs(keyOf(slot, en.sub), true).length) { en.recordNew = null; return; }
    const mine = en.sets.filter(x => x.done && x.r != null);
    let top = null;
    const ex = en.sub || slot.ex;
    for (const x of mine) if (!top || e1x(ex, x.w, x.r) > e1x(ex, top.w, top.r)) top = x;
    en.recordNew = (top && (!prev || e1x(ex, top.w, top.r) > e1x(ex, prev.w, prev.r) + 0.01)) ? { w: top.w, r: top.r, txt: wtx(ex, top.w) } : null;
  }

  async function finishSession() {
    const s = activeSession(); if (!s) return;
    const anyDone = Object.values(s.entries).some(en => slotDoneCount(en) > 0);
    if (!anyDone) {
      if (!await ask('Annullare l\'allenamento?', 'Non hai ancora registrato nessuna serie.', 'Annulla allenamento', true)) return;
      S.sessions = S.sessions.filter(x => x !== s); save(); view = 'tabs'; render(); return;
    }
    const day = dayOf(s.week, s.day);
    const missing = s.seq.filter(si => !slotComplete(s, si)).length;
    if (missing && !await ask('Terminare l\'allenamento?', 'Mancano ' + missing + (missing === 1 ? ' esercizio.' : ' esercizi.'), 'Termina')) return;
    let records = 0, sets = 0, improved = 0, compared = 0;
    const recs = []; const rows = [];
    for (const si of Object.keys(s.entries)) {
      const en = s.entries[si]; const slot = day.slots[+si]; const ex = en.sub || slot.ex; const key = keyOf(slot, en.sub);
      const list = perfs(key); const prevBest = bestOf(list); const prevLast = list[list.length - 1];
      checkRecord(s, +si); sets += slotDoneCount(en);
      const mine = en.sets.filter(x => x.done && x.r != null);
      if (prevLast && mine.length) { compared++; if (e1x(ex, mine[0].w, mine[0].r) > e1x(ex, prevLast.sets[0].w, prevLast.sets[0].r) + 0.01) improved++; }
      // 2.1: riga della cartolina, prima serie di oggi contro la prima serie dell'ultima volta
      if (mine.length) { const t = mine[0], l = prevLast && prevLast.sets[0]; let d = '', c = 'var(--sub)';
        if (l) { if (t.w !== l.w && t.w != null && l.w != null) { const up = isAssisted(ex) ? t.w < l.w : t.w > l.w; d = (t.w > l.w ? '+' : '−') + fmt(Math.abs(t.w - l.w)) + ' kg'; c = up ? 'var(--green)' : '#E5484D'; }
          else { const dr = t.r - l.r; d = dr === 0 ? '=' : (dr > 0 ? '+' : '−') + Math.abs(dr) + ' rip'; c = dr > 0 ? 'var(--green)' : dr < 0 ? '#E5484D' : 'var(--sub)'; } }
        else d = 'prima volta';
        rows.push({ si: +si, ex: exName(ex), today: wtx(ex, t.w) + ' × ' + t.r, last: l ? wtx(ex, l.w) + ' × ' + l.r : '', d, c, rec: !!en.recordNew }); }
      if (en.recordNew) { records++; recs.push({ ex: exName(ex), txt: en.recordNew.txt, w: en.recordNew.w, r: en.recordNew.r, delta: recordDelta(ex, prevBest, en.recordNew) }); }
    }
    const vol = sessionVolume(s);
    const prevSame = doneSessions().filter(x => x !== s && gymOf(x) === gymOf(s) && dayOf(x.week, x.day).name === day.name).slice(-1)[0];
    s.status = 'done'; s.endedAt = Date.now(); s.rest = null; s.records = records; s.order = ++S.orderSeq;
    const vc = prevSame ? volumeCompare(s, prevSame) : null;
    summary = { rows: (s.seq || []).map(k => rows.find(r => r.si === k)).filter(Boolean), day: day.name, color: day.color, week: s.week, min: Math.round((s.endedAt - s.startedAt) / 60000), dur: clockTxt(s.endedAt - s.startedAt), sets, records, recs, vol, vc, improved, compared };
    save(); view = 'summary'; render(); window.scrollTo({ top: 0 });
  }
  function recordDelta(ex, prev, now) {
    if (!prev) return 'primo record';
    const out = [];
    const dw = (now.w || 0) - (prev.w || 0);
    if (Math.abs(dw) > 0.001) out.push(isAssisted(ex) ? (dw < 0 ? '−' + fmt(-dw) + ' kg assist.' : '+' + fmt(dw) + ' kg assist.') : (dw > 0 ? '+' : '−') + fmt(Math.abs(dw)) + ' kg');
    const dr = now.r - prev.r;
    if (dr) out.push((dr > 0 ? '+' : '−') + Math.abs(dr) + ' rip');
    return out.join(' · ') || 'stesso carico, più forza';
  }
  // kg sollevati per esercizio (chiave esercizio|range)
  function volumeByKey(s) {
    const day = dayOf(s.week, s.day); const out = {};
    for (const [si, en] of Object.entries(s.entries)) {
      const slot = day.slots[+si]; if (!slot) continue; const ex = en.sub || slot.ex;
      if (isAssisted(ex)) continue;
      let v = 0; for (const x of en.sets || []) if (x.done && x.w && x.r) v += x.w * x.r;
      if (v) out[keyOf(slot, en.sub)] = (out[keyOf(slot, en.sub)] || 0) + v;
    }
    return out;
  }
  function sessionVolume(s) { return Math.round(Object.values(volumeByKey(s)).reduce((a, b) => a + b, 0)); }
  // confronto solo sugli esercizi fatti sia oggi sia l'ultima volta
  function volumeCompare(now, prev) {
    const a = volumeByKey(now), b = volumeByKey(prev); let x = 0, y = 0;
    for (const k of Object.keys(a)) if (b[k]) { x += a[k]; y += b[k]; }
    return y ? { now: Math.round(x), prev: Math.round(y) } : null;
  }
  function renderSummary() {
    const m = summary;
    const dv = m.vc ? m.vc.now - m.vc.prev : null;
    const dvp = m.vc ? Math.round(100 * dv / m.vc.prev) : null;
    return `<div class="page recap">
      <div class="recap-hero" style="background:${m.color};color:${onDay(m.color)}">
        <div class="recap-check"><svg viewBox="0 0 24 24" fill="none" stroke="#121314" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
        <div class="xs" style="font-weight:700;letter-spacing:.5px">ALLENAMENTO COMPLETATO</div>
        <div class="cond" style="font-size:44px;margin-top:4px">${esc(m.day)} · sett. ${m.week}</div></div>
      <div class="tiles rise" style="margin-top:12px;--d:.15s">
        <div class="tile"><span class="xs sub">Durata</span><span class="num big" style="font-weight:800">${m.dur || m.min + '′'}</span></div>
        <div class="tile"><span class="xs sub">Serie</span><span class="num big" style="font-weight:800" data-count="${m.sets}">${m.sets}</span></div>
        <div class="tile"><span class="xs sub">Record</span><span class="num big" style="font-weight:800;color:var(--gold)" data-count="${m.records}">${m.records}</span></div></div>
      ${m.rows && m.rows.length ? `<div class="section rise" style="--d:.25s"><span class="label">Esercizio per esercizio · prima serie</span><div class="card postcard">${m.rows.map(r => `<div class="pc-row"><span class="grow"><span class="nm">${esc(r.ex)}${r.rec ? ' <span class="pill" style="background:var(--gold);color:var(--bg);padding:1px 6px;font-size:11px">REC</span>' : ''}</span>${r.last ? `<span class="xs sub">ultima ${esc(r.last)}</span>` : ''}</span><span class="num">${esc(r.today)}</span><span class="pd" style="color:${r.c}">${esc(r.d)}</span></div>`).join('')}</div></div>` : ''}
      ${m.recs.length ? `<div class="section"><span class="label">Record battuti</span>${m.recs.map((r, k) => `<div class="state done rise" style="--d:${0.35 + k * 0.12}s;color:#fff;margin-bottom:8px;min-height:58px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E8C76A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/></svg><span class="grow"><span style="font-weight:600">${esc(r.ex)}</span><br><span class="xs" style="color:var(--green);font-weight:700">${esc(r.delta)}</span></span><span class="num" style="font-size:22px">${r.txt || wtxt(r.w)} × ${r.r}</span></div>`).join('')}</div>` : ''}
      <div class="section rise" style="--d:${0.45 + m.recs.length * 0.12}s"><span class="label">Rispetto all'ultima volta</span><div class="card" style="display:flex;flex-direction:column;gap:10px">
        ${m.compared ? `<div class="row"><span class="grow">Esercizi migliorati</span><span class="num" style="font-size:22px">${m.improved} su ${m.compared}</span></div>` : ''}
        <div class="row"><span class="grow">Kg sollevati in totale</span><span class="num" style="font-size:22px"><span data-count="${m.vol}">${m.vol}</span> kg</span></div>
        ${dv != null ? `<div class="xs" style="font-weight:700;color:${dv >= 0 ? 'var(--green)' : '#FF8A8A'}">${dv >= 0 ? '▲ +' : '▼ −'}${Math.abs(dv)} kg (${dvp >= 0 ? '+' : ''}${dvp}%) sugli stessi esercizi dell'ultimo ${esc(m.day)}</div>` : ''}
      </div></div>
      <div class="section"><button class="btn" data-act="home">Torna a Oggi</button></div></div>`;
  }
  function animateSummary() {
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    document.querySelectorAll('[data-count]').forEach(el => {
      const to = +el.dataset.count; if (!to) return; const t0 = performance.now(), D = 900;
      const step = t => { const p = Math.min(1, (t - t0) / D); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
    if (summary && summary.records) confetti([summary.color, '#E8C76A', '#FFFFFF', '#4CAF7A']);
  }
  function confetti(colors) {
    const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth * 2; c.height = innerHeight * 2; document.body.appendChild(c);
    const g = c.getContext('2d'); g.scale(2, 2);
    const P = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.22, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 3, s: 4 + Math.random() * 5, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: colors[Math.floor(Math.random() * colors.length)] }));
    const t0 = performance.now();
    const frame = t => {
      const el = t - t0; g.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of P) { p.vy += 0.25; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - el / 2200); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (el < 2200) requestAnimationFrame(frame); else c.remove();
    };
    requestAnimationFrame(frame);
  }

  // ---------- azioni ----------
  async function promptNum(label, val) {
    const v = await askInput(label, val == null ? '' : String(val).replace('.', ','), true);
    if (v == null || String(v).trim() === '') return null;
    const n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
  }
  async function act(a, el, e) {
    const s = activeSession();
    const v = el.dataset.v;
    switch (a) {
      case 'tab': S.ui.tab = v; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'start': closeSheet(); unlockAudio(); startSession(+el.dataset.w, +el.dataset.d); break;
      case 'resume': closeSheet(); unlockAudio(); openWorkout(); break;
      case 'leave': view = 'tabs'; S.ui.tab = 'oggi'; save(); render(); break;
      case 'home': view = 'tabs'; S.ui.tab = 'oggi'; summary = null; save(); render(); break;
      case 'progtab': S.ui.progTab = v; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'resetbase': {
        if (!await ask('Ripartire da qui?', 'Per questo esercizio confronto, record e suggerimenti terranno conto solo dell\'ultimo allenamento in poi. Utile se hai cambiato attrezzo o variante.', 'Riparti da qui')) return;
        const list = perfs(v); const last = list[list.length - 1];
        S.since = S.since || {}; S.since[v] = last ? last.s.order : 0; save(); render(); toast('Fatto: si riparte dall\'ultimo allenamento'); break;
      }
      case 'soon': toast(v + ' arriva in una prossima versione'); break;
      // corsa (2.2)
      case 'progkind': S.ui.progKind = v; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'runplan': S.ui.tab = 'programmi'; S.ui.progKind = 'corsa'; S.ui.runWeek = null; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'runweek': S.ui.runWeek = +v; save(); render(); break;
      case 'runsess': runSessSheet(v); break;
      case 'runlog': openRunForm(); break;
      case 'runedit': closeSheet(); openRunForm(v); break;
      case 'runcancel': rd = null; view = 'tabs'; render(); window.scrollTo({ top: 0 }); break;
      case 'rf': {
        const k = el.dataset.k; rd[k] = (k === 'ankleEnd' && rd[k] === v) ? null : v;
        const y = window.scrollY; render(); window.scrollTo({ top: y }); break;
      }
      case 'rfstep': {
        const p = rdPlan(); const d = +v;
        if (p.walk) rd.doneReps = Math.max(0, Math.min(p.reps - 1, (+rd.doneReps || 0) + d)); else rd.doneMin = Math.max(0, Math.min(p.run - 1, (+rd.doneMin || 0) + d));
        const y = window.scrollY; render(); window.scrollTo({ top: y }); break;
      }
      case 'rfblk': { const p = rdPlan(); rd.blk = rd.blk ? null : Array.from({ length: p.reps }, () => rd.vRun); const y = window.scrollY; render(); window.scrollTo({ top: y }); break; }
      case 'runsave': saveRun(); break;
      case 'rundel': {
        if (!await ask('Eliminare questa corsa?', dayTxt(rd.date) + (rd.sess ? ' · seduta ' + numTxt(rd.sess) : '') + '. Non si può annullare.', 'Elimina', true)) break;
        S.run.log = S.run.log.filter(x => x.id !== rd.id); rd = null; view = 'tabs'; save(); render(); toast('Corsa eliminata'); break;
      }
      case 'runam': {
        const last = runLog().slice(-1)[0]; if (!last) break;
        last.ankleMorning = v; save(); render(); toast(v === 'ok' ? 'Bene: caviglia ok' : v === 'fa' ? 'Segnato: consigliato 1 giorno di pausa' : 'Segnato: consigliati almeno 2 giorni di pausa'); break;
      }
      case 'runcsv': exportRunCSV(); break;
      // corpo (2.3)
      case 'bodypeso': openPeso(); break;
      case 'bodyfoto': unlockAudio(); openFoto(); break;
      case 'bodyprog': S.ui.tab = 'progressi'; S.ui.progTab = 'corpo'; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'bodyall': S.ui.bodyAll = true; render(); break;
      case 'gweek': { const cur = lunediDi(ymd()); const m = S.ui.gymWeek && S.ui.gymWeek <= cur ? S.ui.gymWeek : cur; S.ui.gymWeek = addDays(m, 7 * (+v)); save(); render(); break; }
      case 'bweek': { const cur = lunediDi(ymd()); const m = S.ui.bodyWeek && S.ui.bodyWeek <= cur ? S.ui.bodyWeek : addDays(cur, -7); S.ui.bodyWeek = addDays(m, 7 * (+v)); save(); render(); break; }
      case 'bodyweek': S.ui.bodyWeek = null; S.ui.tab = 'progressi'; S.ui.progTab = 'corpo'; save(); render(); window.scrollTo({ top: 0 }); break;
      case 'bodycsv': exportBodyCSV(); break;
      case 'bodyob': { const n = await promptNum('Obiettivo in kg', S.body.obiettivo); if (n && n > 30) { S.body.obiettivo = n; save(); render(); } break; }
      case 'bpday': bp.date = v; render(); break;
      case 'bppm': bp.kg = Math.round((bp.kg + 0.05 * (+v)) * 100) / 100; render(); break;
      case 'bpnota': bp.notaOpen = true; render(); setTimeout(() => { const i = $('[data-bp=nota]'); if (i) i.focus(); }, 30); break;
      case 'bpsave': savePeso(); break;
      case 'bpcancel': bp = null; view = 'tabs'; render(); window.scrollTo({ top: 0 }); break;
      case 'bpedit': openPeso(v); break;
      case 'bpdel': if (await ask('Eliminare questa pesata?', f1(bp.kg, 2) + ' kg, ' + dayTxt(bp.date), 'Elimina', true)) { S.body.pesate = S.body.pesate.filter(x => x.id !== bp.id); bp = null; view = 'tabs'; save(); render(); toast('Pesata eliminata'); } break;
      case 'bfcancel': stopCam(); bf = null; view = 'tabs'; render(); window.scrollTo({ top: 0 }); break;
      case 'bfop': { bf.op = +v; const g = $('.bcam-ghost'); if (g) g.style.opacity = v; document.querySelectorAll('[data-act=bfop]').forEach(b => b.setAttribute('aria-selected', b.dataset.v === v)); break; }
      case 'bfshoot': shootCam(); break;
      case 'bfredo': bf.shot = null; bf.err = null; render(); break;
      case 'bfkeep': addFoto(ymd(), bf.shot); bf = null; view = 'tabs'; S.ui.baP = S.ui.baD = null; save(); render(); window.scrollTo({ top: 0 }); toast('Foto della settimana salvata'); break;
      case 'bfdel': { const p = S.body.foto.find(x => x.id === v); if (p && await ask('Eliminare la foto?', 'Foto del ' + dayTxt(p.d) + '.', 'Elimina', true)) { S.body.foto = S.body.foto.filter(x => x.id !== v); fotoDel(v); save(); render(); } break; }
      case 'brange': S.ui.bodyRange = v; save(); render(); break;
      case 'brsel': br.sel = +v; render(); break;
      case 'brsave': saveReport(); break;
      case 'brcancel': br = null; view = 'tabs'; render(); window.scrollTo({ top: 0 }); break;
      case 'bmanual': openReportManual(); break;
      case 'bvdel': if (await ask('Eliminare la visita?', 'Visita del ' + dayTxt(v) + '.', 'Elimina', true)) { S.body.visite = S.body.visite.filter(x => x.data !== v); S.ui.bodyA = S.ui.bodyB = null; save(); render(); } break;
      case 'pweek': S.ui.progWeek = +v; save(); render(); break;
      case 'dayinfo': dayInfo(+el.dataset.w, +el.dataset.d); break;
      case 'gympick': gymSheet(''); break;
      case 'editgym': gymSheet('edit'); break;
      case 'exstat': exStat(v); break;
      case 'setting': S.settings[v] = v === 'vibe' ? S.settings.vibe === false : !S.settings[v]; save(); render(); if (v === 'sound' && S.settings.sound) { unlockAudio(); setTimeout(() => play('warn'), 150); } break;
      case 'testalert': unlockAudio(); setTimeout(alertEnd, 200); break;
      case 'export': { const photos = fotoList().map(p => ({ id: p.id, d: p.d, url: FOTO.url[p.id] })); download('app-palestra-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ app: 'app-palestra', version: VERSION, savedAt: new Date().toISOString(), state: S, photos }), 'application/json'); S.lastBackup = Date.now(); save(); render(); break; }
      case 'csv': exportCSV(); break;
      case 'update': {
        toast('Scarico l\'ultima versione…');
        try {
          if ('serviceWorker' in navigator) { const regs = await navigator.serviceWorker.getRegistrations(); for (const r of regs) await r.update(); }
          if (window.caches) { const keys = await caches.keys(); for (const k of keys) await caches.delete(k); }
          await Promise.all(['./', 'index.html', 'app.js', 'styles.css', 'sw.js'].map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
        } catch (err) { /* si ricarica comunque */ }
        location.reload(); break;
      }
      case 'plates': {
        const t = await askInput('Dischi della ' + curGym().name + ' (kg), separati da spazi', platesList().map(fmt).join(' '));
        if (t == null) break;
        const ps = [...new Set(String(t).split(/[\s;\/]+|-(?=\d)/).map(x => parseFloat(x.replace(',', '.'))).filter(x => x > 0 && x < 100))];
        if (ps.length) { curGym().plates = ps.sort((a, b) => b - a); save(); render(); }
        break;
      }
      case 'bw': { const n = await promptNum('Peso corporeo in kg', S.settings.bw); if (n) { S.settings.bw = n; save(); render(); } break; }
      case 'reset':
        if (await ask('Azzerare tutto?', 'Cancello tutti i dati registrati nell\'app e riparto dallo storico dell\'Excel. Prima conviene esportare un backup.', 'Azzera tutto', true)) { const runX = ((S.run && S.run.log) || []).filter(e => e.src === 'excel'); const keepBody = S.body; S = freshState({ program: S.program, catalog: S.catalog, history: S.sessions.filter(x => x.src === 'excel') }); S.run = { log: runX }; S.body = keepBody; bindData(); save(); render(); toast('Dati azzerati'); }
        break;
      // allenamento
      case 'slot': goSlot(+v); break;
      case 'finish': finishSession(); break;
      case 'list': listSheet(); break;
      case 'nextpick': {
        const en = ensureEntry(s, s.cur); const x = en.sets[+el.dataset.i]; x.next = v; save(); render();
        toast(v === 'back' ? 'La prossima volta riparti da ' + fmt(x.prevW) + ' kg' : 'La prossima volta resti a ' + fmt(x.w) + ' kg');
        break;
      }
      case 'pickopt': {
        const en = ensureEntry(s, s.cur); const x = en.sets[+el.dataset.i];
        x.w = +el.dataset.w; x.r = +el.dataset.r; save(); render(); break;
      }
      case 'w': case 'r': {
        const en = ensureEntry(s, s.cur); const i = +el.dataset.i; const side = el.dataset.s; const x = en.sets[i];
        const slot = dayOf(s.week, s.day).slots[s.cur]; const ex = en.sub || slot.ex;
        const sides = side === 'B' ? ['L', 'R'] : [side];   // 2.1: "Uguali" cambia entrambi i lati
        const k = a + sides[0];
        let cur = side ? (x[k] ?? x[a]) : x[a];
        if (a === 'w') cur = +v > 0 ? weightUp(ex, cur ?? 0) : (cur == null ? 0 : weightDown(ex, cur));
        else cur = Math.max(0, (cur ?? 0) + (+v));
        for (const sd of sides) x[a + sd] = cur;
        if (side) { x.w = Math.min(x.wL ?? x.w ?? 0, x.wR ?? x.w ?? 0); x.r = Math.min(x.rL ?? x.r ?? 0, x.rR ?? x.r ?? 0); }
        if (a === 'w' && !side) retarget(slot, en, i);
        save(); render(); break;
      }
      case 'wtype': case 'rtype': {
        const en = ensureEntry(s, s.cur); const i = +el.dataset.i; const side = el.dataset.s; const x = en.sets[i];
        const base = a === 'wtype' ? 'w' : 'r'; const sides = side === 'B' ? ['L', 'R'] : [side]; const k = base + sides[0];
        const n = await promptNum(base === 'w' ? (isAssisted(en.sub || dayOf(s.week, s.day).slots[s.cur].ex) ? 'Aiuto della macchina in kg' : 'Peso in kg') : 'Ripetizioni', side ? (x[k] ?? x[base]) : x[base]);
        if (n == null) return;
        for (const sd of sides) x[base + sd] = base === 'r' ? Math.round(n) : n;
        if (side) { x.w = Math.min(x.wL ?? x.w ?? 0, x.wR ?? x.w ?? 0); x.r = Math.min(x.rL ?? x.r ?? 0, x.rR ?? x.r ?? 0); }
        if (base === 'w') { const ex = en.sub || dayOf(s.week, s.day).slots[s.cur].ex; addLadder(ex, n); if (!side) retarget(dayOf(s.week, s.day).slots[s.cur], en, i); }
        save(); render(); break;
      }
      case 'rir': { const x = ensureEntry(s, s.cur).sets[+el.dataset.i]; x.rir = x.rir === +v ? null : +v; save(); render(); break; }
      case 'done': {
        completeSet(s.cur, +el.dataset.i);
        const en = s.entries[s.cur] || {};
        if (s.entries[s.cur] && slotDoneCount(en) >= dayOf(s.week, s.day).slots[s.cur].sets) { checkRecord(s, s.cur); save(); render(); }
        { const tc = $('.techcard'); if (s.rest) window.scrollTo({ top: 0, behavior: 'smooth' }); else if (tc) tc.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        break;
      }
      case 'reopen': {
        if (!await ask('Modificare la serie ' + (+v + 1) + '?', 'La serie torna da completare e puoi correggere peso, ripetizioni e RIR.', 'Modifica')) return;
        const en = ensureEntry(s, s.cur); en.sets[+v].done = false; en.recordNew = null; save(); render(); break;
      }
      case 'warm': { const en = ensureEntry(s, s.cur); en.warmDone = !en.warmDone; en.warmSkip = false; save(); render(); break; }
      case 'warmskip': { const en = ensureEntry(s, s.cur); en.warmDone = true; en.warmSkip = true; save(); render(); break; }
      case 'side': { S.ui.side = v; save(); render(); break; }
      case 'ready': { endRest(false); const c = $('#setcard'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); else window.scrollTo({ top: 0, behavior: 'smooth' }); break; }
      case 'dmore': dockMore(); break;
      case 'busy': busySheet(); break;
      case 'techinfo': techSheet(v); break;
      case 'rest': { if (s.rest) { s.rest.endAt += (+v) * 1000; s.rest.total = Math.max(s.rest.total + (+v), 1); save(); onTick(); } break; }
      case 'editsess': openEdit(v); break;
      case 'editcancel': draft = null; view = 'tabs'; render(); break;
      case 'editadd': {
        const si = el.dataset.si; const en = draft.entries[si] || (draft.entries[si] = { sets: [], note: null });
        const prev = en.sets[en.sets.length - 1];
        en.sets.push({ w: prev ? prev.w : null, r: prev ? prev.r : null, rir: null, done: true });
        render(); break;
      }
      case 'editdel': { const en = draft.entries[el.dataset.si]; en.sets.splice(+el.dataset.i, 1); render(); break; }
      case 'editsave': {
        const s = S.sessions.find(x => x.id === draft.id);
        for (const k of Object.keys(draft.entries)) { const en = draft.entries[k]; en.sets = en.sets.filter(x => x.w != null || x.r != null); en.sets.forEach(x => { x.done = true; }); if (!en.sets.length && !en.note) delete draft.entries[k]; }
        s.entries = draft.entries; if (draft.gym) s.gym = draft.gym; s.edited = Date.now(); draft = null; save(); view = 'tabs'; render(); toast('Allenamento modificato'); break;
      }
      case 'editdelsess': {
        if (!await ask('Eliminare questo allenamento?', 'Le serie registrate vengono cancellate e il giorno torna da fare. Non si può annullare.', 'Elimina', true)) return;
        S.sessions = S.sessions.filter(x => x.id !== draft.id); draft = null; save(); view = 'tabs'; render(); toast('Allenamento eliminato'); break;
      }
      case 'skiprest': endRest(false); toast('Recupero fermato: lo riavvii da ⋯ in basso'); break;
      case 'restart': {
        const day = dayOf(s.week, s.day); const slot = day.slots[s.cur];
        let sec = slot.rest;
        if (!sec && slot.group) sec = Math.max(...s.seq.filter(m => day.slots[m].group === slot.group).map(m => day.slots[m].rest));
        startRest(sec || 90, s.cur); unlockAudio(); save(); render(); break;
      }
      case 'video': {
        const en = ensureEntry(s, s.cur); const slot = dayOf(s.week, s.day).slots[s.cur];
        let url = (CAT[slot.ex] || {}).video;
        if (en.sub) { const sb = ((CAT[slot.ex] || {}).subs || []).find(x => x.name === en.sub); url = sb ? sb.video : (CAT[en.sub] || {}).video; }
        if (!url) url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent('Jeff Nippard ' + (en.sub || slot.ex));
        window.open(url, '_blank', 'noopener'); break;
      }
      case 'subs': subsSheet(); break;
      case 'exmenu': exMenu(); break;
      case 'mynote': noteSheet('my'); break;
      case 'note': noteSheet(v); break;
      case 'sessnote': noteSheet('sess'); break;
      // tecniche
      case 'tw': case 'tr': case 'tmw': case 'thw': {
        const en = ensureEntry(s, s.cur); const t = en.tech; const ex = en.sub || dayOf(s.week, s.day).slots[s.cur].ex;
        const o = a === 'tw' || a === 'tr' ? t.steps[+el.dataset.k] : t;
        if (a === 'tr') o.r = Math.max(0, o.r + (+v));
        else o.w = +v > 0 ? weightUp(ex, o.w || 0) : weightDown(ex, o.w || 0);
        save(); render(); break;
      }
      case 'twtype': case 'trtype': case 'tmwtype': case 'thwtype': case 'mrtype': case 'hstype': {
        const en = ensureEntry(s, s.cur); const t = en.tech; const ex = en.sub || dayOf(s.week, s.day).slots[s.cur].ex;
        const o = a === 'twtype' || a === 'trtype' ? t.steps[+el.dataset.k] : t;
        const f = { twtype: 'w', trtype: 'r', tmwtype: 'w', thwtype: 'w', mrtype: 'r', hstype: 'sec' }[a];
        const n = await promptNum(f === 'w' ? 'Peso in kg' : f === 'sec' ? 'Secondi' : 'Ripetizioni', o[f]);
        if (n == null) return;
        o[f] = f === 'w' ? n : Math.max(1, Math.round(n));
        if (f === 'w') addLadder(ex, n);
        save(); render(); break;
      }
      case 'tdone': {
        const en = ensureEntry(s, s.cur); en.tech.steps[+el.dataset.k].done = true;
        if (en.tech.steps.every(x => x.done)) finishTech(s, s.cur); save(); render(); break;
      }
      case 'treopen': { const en = ensureEntry(s, s.cur); en.tech.steps[+el.dataset.k].done = false; save(); render(); break; }
      case 'tskip': { finishTech(s, s.cur, true); save(); render(); break; }
      case 'tend': { finishTech(s, s.cur); save(); render(); break; }
      case 'mr': { const t = ensureEntry(s, s.cur).tech; t.r = Math.max(1, t.r + (+v)); save(); render(); break; }
      case 'mgo': { const t = ensureEntry(s, s.cur).tech; t.endAt = null; save(); render(); break; }
      case 'mok': { const t = ensureEntry(s, s.cur).tech; t.mini.push(t.r); t.endAt = Date.now() + 5000; unlockAudio(); save(); render(); break; }
      case 'mfin': { const t = ensureEntry(s, s.cur).tech; if (+v > 0) t.mini.push(+v); finishTech(s, s.cur); save(); render(); break; }
      case 'hs': { const t = ensureEntry(s, s.cur).tech; t.sec = Math.max(5, t.sec + 5 * (+v)); save(); render(); break; }
      case 'hstart': { const t = ensureEntry(s, s.cur).tech; t.endAt = Date.now() + t.sec * 1000; t.held = null; unlockAudio(); save(); render(); break; }
      case 'hlet': { const t = ensureEntry(s, s.cur).tech; t.held = Math.max(0, Math.round(t.sec - (t.endAt - Date.now()) / 1000)); save(); render(); break; }
      case 'hreset': { const t = ensureEntry(s, s.cur).tech; t.endAt = null; t.held = null; save(); render(); break; }
    }
  }
  // scelta della palestra (t = 'edit': per l'allenamento passato che si sta modificando)
  function gymSheet(t) {
    const sel = t === 'edit' && draft ? (draft.gym || gymOf(S.sessions.find(x => x.id === draft.id))) : curGymId();
    const n = id => doneSessions().filter(s => gymOf(s) === id).length;
    let h = `<h3>${t === 'edit' ? 'Dove hai fatto questo allenamento?' : 'In che palestra sei?'}</h3><div class="small sub" style="margin:-6px 0 12px">Le macchine hanno storico, record, pesi e dischi separati per palestra. Manubri, bilanciere e corpo libero valgono ovunque.${activeSession() && t !== 'edit' ? ' Cambia anche l\'allenamento in corso.' : ''}</div>`;
    for (const g of S.gyms) h += `<button class="opt" data-act="gymset" data-v="${g.id}" data-t="${t || ''}"><span style="width:18px">${g.id === sel ? '●' : '○'}</span><div><div style="font-weight:600">${esc(g.name)}</div><div class="xs sub">${n(g.id)} allenamenti · dischi ${(g.plates || []).map(fmt).join(' · ')}</div></div></button>`;
    h += `<button class="opt" data-act="gymadd" data-t="${t || ''}">+ Aggiungi una palestra</button>`;
    h += `<button class="opt" data-act="gymrename" data-v="${sel}" data-t="${t || ''}">Rinomina ${esc(gymById(sel).name)}</button>`;
    sheet(h);
  }
  function listSheet() {
    const s = activeSession(); const day = dayOf(s.week, s.day);
    let h = `<h3>Esercizi di oggi</h3><div class="small sub" style="margin:-6px 0 12px">Macchina occupata? Sposta un esercizio con le frecce.</div>`;
    s.seq.forEach((si, k) => {
      const st = slotComplete(s, si) ? 'done' : si === s.cur ? 'now' : 'todo';
      const sl = day.slots[si];
      h += `<div class="row" style="margin-bottom:8px"><button class="state ${st} grow" data-act="slotclose" data-v="${si}" style="text-align:left">${st === 'done' ? ICON.check : `<span style="width:20px;text-align:center;font-weight:700">${k + 1}</span>`}<span class="grow">${sl.group ? sl.group + ' · ' : ''}${esc(exName((s.entries[si] && s.entries[si].sub) || sl.ex))} <span class="xs">${esc(sl.range)}</span></span></button>
        ${st === 'done' ? '' : `<button class="iconbtn" data-act="mv" data-v="${si}" data-d="-1" aria-label="Sposta su">↑</button><button class="iconbtn" data-act="mv" data-v="${si}" data-d="1" aria-label="Sposta giù">↓</button>`}</div>`;
    });
    sheet(h);
  }
  // sposta tutto lo storico registrato con un nome su un'altra variante (es. segnato Cable Crunch, fatto Machine Crunch)
  function moveHist(from, to) {
    let n = 0;
    for (const ss of S.sessions) { const d = dayOf(ss.week, ss.day); if (!d) continue;
      for (const [k, e] of Object.entries(ss.entries || {})) { const sl = d.slots[k]; if (!sl || (e.sub || sl.ex) !== from) continue;
        e.sub = sl.ex === to ? null : to; if (ss.status === 'done') n++;
        if (ss.status === 'active' && !e.sets.some(x => x.done)) fillSets(ss, +k, e); } }
    const a = meta(from), b = meta(to);
    for (const f of ['myNote', 'ladder', 'ladderG', 'equip', 'unilateral', 'assisted', 'kind']) if (a[f] != null && b[f] == null) b[f] = a[f];
    if (S.since) for (const key of Object.keys(S.since)) if (key.startsWith(from + '|')) { S.since[to + key.slice(from.length)] = S.since[key]; delete S.since[key]; }
    return n;
  }
  function histSheet() {
    const s = activeSession(); const slot = dayOf(s.week, s.day).slots[s.cur]; const en = ensureEntry(s, s.cur); const cur = en.sub || slot.ex;
    const names = [slot.ex, ...((CAT[slot.ex] || {}).subs || []).map(x => x.name), ...customSubs(slot.ex)].filter((x, i, a) => x !== cur && a.indexOf(x) === i);
    let h = `<h3>Lo storico era con un'altra variante</h3><div class="small sub" style="margin:-6px 0 12px">Tutte le serie registrate come <b>${esc(exName(cur))}</b> passano alla variante che scegli, con record e suggerimenti. Da oggi l'esercizio parte con quella.</div>`;
    for (const x of names) h += `<button class="opt" data-act="histmove" data-v="${esc(x)}">${esc(exName(x))}${x === slot.ex ? ' <span class="xs sub">(originale)</span>' : ''}</button>`;
    h += `<button class="opt" data-act="histcustom">+ Un altro esercizio…</button>`;
    sheet(h);
  }
  function subsSheet() {
    const s = activeSession(); const slot = dayOf(s.week, s.day).slots[s.cur]; const en = ensureEntry(s, s.cur);
    const subs = (CAT[slot.ex] || {}).subs || [];
    let h = `<h3>Sostituisci esercizio</h3><div class="small sub" style="margin:-6px 0 12px">Ogni variante ha il suo storico e i suoi record.</div>`;
    h += `<button class="opt" data-act="subpick" data-v="">${!en.sub ? '● ' : ''}${esc(exName(slot.ex))} <span class="xs sub">(originale)</span></button>`;
    for (const x of subs) h += `<button class="opt" data-act="subpick" data-v="${esc(x.name)}">${en.sub === x.name ? '● ' : ''}${esc(exName(x.name))}</button>`;
    for (const x of customSubs(slot.ex)) h += `<button class="opt" data-act="subpick" data-v="${esc(x)}">${en.sub === x ? '● ' : ''}${esc(exName(x))} <span class="xs sub">(tua)</span></button>`;
    h += `<button class="opt" data-act="subcustom">+ Un altro esercizio…</button>`;
    sheet(h);
  }
  function exMenu() {
    const s = activeSession(); const slot = dayOf(s.week, s.day).slots[s.cur]; const en = ensureEntry(s, s.cur); const ex = en.sub || slot.ex;
    const m = meta(ex);
    sheet(`<h3>${esc(exName(ex))}</h3>
      <button class="opt" data-act="rename">Rinomina (come lo chiami in palestra)</button>
      <button class="opt" data-act="mynote2">Modifica la tua nota fissa</button>
      <button class="opt" data-act="uni">${m.unilateral ? '✓ ' : ''}Separa lato sinistro e destro</button>
      <button class="opt" data-act="assist">${isAssisted(ex) ? '✓ ' : ''}I kg sono assistenza della macchina</button>
      <button class="opt" data-act="equip">Attrezzo e disegno dischi:${m.equip ? EQUIP[m.equip.type] + (m.equip.type === 'bar' ? ' ' + fmt(m.equip.bar) + ' kg' : '') : 'non impostato'}</button>
      <button class="opt" data-act="histsheet">Lo storico finora era con un'altra variante…</button>
      <button class="opt" data-act="tolast">Fallo per ultimo (macchina occupata)</button>
      <button class="opt" data-act="refill">Ricalcola i suggerimenti per le serie da fare</button>`);
  }
  const NOTE_INFO = {
    tech: ['Tecnica dell\'esercizio', 'Le indicazioni del programma, che puoi riscrivere a modo tuo.'],
    my: ['La tua nota fissa', 'Compare ogni volta che fai questo esercizio (sedile, impugnatura, regolazioni…).'],
    last: ['Nota dell\'ultima volta', 'La nota dell\'allenamento precedente di questo esercizio.'],
    sess: ['Nota di oggi', 'Resta solo in questo allenamento (es. "oggi stanco", "scalda bene il ginocchio").'],
  };
  function noteTarget(kind) {
    const s = activeSession(); const slot = dayOf(s.week, s.day).slots[s.cur]; const en = ensureEntry(s, s.cur); const ex = en.sub || slot.ex;
    const m = meta(ex); const cat = CAT[ex] || {};
    if (kind === 'tech') return { get: () => (m.techNote != null ? m.techNote : (cat.note || '')), set: t => { m.techNote = (t === (cat.note || '')) ? null : t; }, reset: m.techNote != null && cat.note ? () => { m.techNote = null; } : null };
    if (kind === 'my') return { get: () => m.myNote || '', set: t => { m.myNote = t || null; } };
    if (kind === 'last') {
      const list = perfs(keyOf(slot, en.sub)); const p = list[list.length - 1];
      const e2 = p && p.s.entries[p.si];
      return { get: () => (e2 ? (e2.note || e2.sessNote || '') : ''),
        set: t => { if (!e2) return; if (e2.noteOrig === undefined) e2.noteOrig = e2.note || e2.sessNote || ''; e2.note = t || null; e2.sessNote = ''; },
        reset: e2 && e2.noteOrig !== undefined && e2.noteOrig !== (e2.note || '') ? () => { e2.note = e2.noteOrig || null; } : null };
    }
    return { get: () => en.sessNote || '', set: t => { en.sessNote = t; } };
  }
  function noteSheet(kind) {
    const [title, help] = NOTE_INFO[kind] || NOTE_INFO.sess;
    const tg = noteTarget(kind);
    sheet(`<h3>${title}</h3><div class="small sub" style="margin:-6px 0 12px">${help}</div>
      <textarea id="note-ta">${esc(tg.get())}</textarea><div style="height:10px"></div><button class="btn" data-act="notesave" data-v="${kind}">Salva</button>
      ${tg.reset ? `<div style="height:8px"></div><button class="btn ghost" data-act="notereset" data-v="${kind}">${kind === 'tech' ? 'Ripristina il testo del programma' : 'Ripristina la nota originale'}</button>` : ''}`,
      sc => { const t = $('#note-ta', sc); t.focus(); });
  }
  function sheetAct(a, el) {
    if (a === 'ask-ok') { resolvePending(true); return true; }
    if (a === 'ask-no') { resolvePending(false); return true; }
    if (a === 'input-ok') { resolvePending($('#ask-in').value); return true; }
    const s = activeSession();
    const slot = s && dayOf(s.week, s.day).slots[s.cur];
    const en = s && ensureEntry(s, s.cur);
    const ex = en && (en.sub || slot.ex);
    switch (a) {
      case 'slotclose': closeSheet(); goSlot(+el.dataset.v); return true;
      case 'busypick': {
        const si = +el.dataset.v; const o = s.seq; o.splice(o.indexOf(si), 1); o.splice(o.indexOf(s.cur) + 1, 0, si); closeSheet();
        if (s.rest) { save(); render(); toast('Dopo il recupero: ' + exName((s.entries[si] && s.entries[si].sub) || dayOf(s.week, s.day).slots[si].ex)); }
        else goSlot(si);
        return true;
      }
      case 'restartc': { closeSheet(); const day = dayOf(s.week, s.day); const slot = day.slots[s.cur]; let sec = slot.rest; if (!sec && slot.group) sec = Math.max(...s.seq.filter(m => day.slots[m].group === slot.group).map(m => day.slots[m].rest)); startRest(sec || 90, s.cur); unlockAudio(); save(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return true; }
      case 'sessnotec': closeSheet(); noteSheet('sess'); return true;
      case 'listc': closeSheet(); listSheet(); return true;
      case 'exmenuc': closeSheet(); exMenu(); return true;
      case 'mv': {
        const si = +el.dataset.v, d = +el.dataset.d; const o = s.seq; const p = o.indexOf(si); const q = p + d;
        if (q < 0 || q >= o.length) return true;
        [o[p], o[q]] = [o[q], o[p]]; save(); listSheet(); render(); return true;
      }
      case 'equip': eqDraft = null; equipSheet(ex); return true;
      case 'eqtype': eqDraft.type = el.dataset.v; equipSheet(eqDraft.ex); return true;
      case 'eqconv': eqDraft.conv = !eqDraft.conv; equipSheet(eqDraft.ex); return true;
      case 'eqbar': {
        if (el.dataset.v !== 'custom') { eqDraft.bar = +el.dataset.v; equipSheet(eqDraft.ex); return true; }
        const d = eqDraft; promptNum('Peso della barra in kg', d.bar).then(n => { eqDraft = d; if (n != null) d.bar = n; equipSheet(d.ex); });
        return true;
      }
      case 'eqsave': {
        const q = eqDraft; setEquip(q.ex, q); eqDraft = null; closeSheet(); save(); render();
        toast(q.type === 'none' ? 'Nessun disegno per questo esercizio' : (q.conv && meta(q.ex).equip.conv ? 'Storico convertito in pesi totali' : 'Attrezzo salvato'));
        return true;
      }
      case 'equndo': {
        const exq = eqDraft.ex; const mq = meta(exq).equip || {};
        const c = mq.convCfg || plateCfg(exq) || cfgOf(eqDraft);
        if (!c) { toast('Seleziona l\'attrezzo che avevi scelto quella volta (es. Bilanciere 10 kg), poi tocca di nuovo'); return true; }
        const b = bestOf(perfs(keyOfEx(exq)));
        const back = w => fmt(+((w - c.base) / c.mult).toFixed(2));
        ask('Annullare la conversione?', 'I pesi registrati tornano com\'erano prima' + (b && b.w ? ' (es. record ' + fmt(b.w) + ' × ' + b.r + ' → ' + back(b.w) + ' × ' + b.r + ')' : '') + '. Poi scegli di nuovo l\'attrezzo giusto.', 'Annulla conversione').then(ok => {
          if (!ok) { equipSheet(exq); return; }
          unconvert(exq, c); save(); render(); eqDraft = null; equipSheet(exq);
          toast('Storico riportato ai pesi di prima');
        });
        return true;
      }
      case 'histsheet': histSheet(); return true;
      case 'histmove': case 'histcustom': {
        const from = ex;
        const go = to => { if (!to || to === from) return;
          ask('Spostare lo storico?', 'Le serie registrate come ' + exName(from) + ' diventano ' + exName(to) + '.', 'Sposta').then(ok => {
            if (!ok) { closeSheet(); return; }
            const n = moveHist(from, to); closeSheet(); save(); render();
            toast(n + (n === 1 ? ' allenamento spostato' : ' allenamenti spostati') + ' su ' + exName(to), 'Annulla', () => { moveHist(to, from); save(); render(); });
          }); };
        if (a === 'histmove') go(el.dataset.v); else askInput('Nome della variante', '').then(t => go(t && t.trim()));
        return true;
      }
      case 'subpick': {
        closeSheet(); applySub(s, s.cur, el.dataset.v || null); save(); render(); return true;
      }
      case 'subcustom': {
        askInput('Nome dell\'esercizio sostitutivo', '').then(n => { if (!n || !n.trim()) return; applySub(s, s.cur, n.trim()); save(); render(); });
        return true;
      }
      case 'rename': { askInput('Nuovo nome per ' + ex, exName(ex)).then(n => { if (n == null) return; meta(ex).alias = n.trim() || null; save(); render(); }); return true; }
      case 'mynote2': closeSheet(); noteSheet('my'); return true;
      case 'uni': { const m = meta(ex); m.unilateral = !m.unilateral; closeSheet(); save(); render(); return true; }
      case 'gymset': {
        const id = el.dataset.v;
        if (el.dataset.t === 'edit') { if (draft) draft.gym = id; closeSheet(); render(); return true; }
        S.gymCur = id;
        const a = activeSession();
        if (a && a.gym !== id) { a.gym = id; for (const [k, e] of Object.entries(a.entries)) if (!e.sets.some(x => x.done)) { fillSets(a, +k, e); e.tech = null; } }
        closeSheet(); save(); render(); toast('Palestra: ' + gymById(id).name); return true;
      }
      case 'gymadd': {
        const t = el.dataset.t;
        askInput('Nome della nuova palestra', '').then(n => { n = n && n.trim(); if (n) { const g = { id: 'g' + Date.now(), name: n, plates: [...platesList()] }; S.gyms.push(g); if (t !== 'edit') S.gymCur = g.id; else if (draft) draft.gym = g.id; save(); render(); toast('Aggiunta ' + n + ': controlla i dischi in Impostazioni'); } gymSheet(t); });
        return true;
      }
      case 'gymrename': {
        const g = gymById(el.dataset.v); const t = el.dataset.t;
        askInput('Nuovo nome per ' + g.name, g.name).then(n => { n = n && n.trim(); if (n) { g.name = n; save(); render(); } gymSheet(t); });
        return true;
      }
      case 'assist': { meta(ex).assisted = !isAssisted(ex); fillSets(s, s.cur, en); closeSheet(); save(); render(); return true; }
      case 'tolast': { const o = s.seq; o.splice(o.indexOf(s.cur), 1); o.push(s.cur); const n = nextIncomplete(s, o[o.length - 1]); closeSheet(); if (n != null && n !== s.cur) goSlot(n); else { save(); render(); } toast('Spostato in fondo'); return true; }
      case 'refill': { const keep = en.sets.filter(x => x.done); fillSets(s, s.cur, en); keep.forEach((x, i) => { en.sets[i] = x; }); closeSheet(); save(); render(); return true; }
      case 'notesave': {
        const kind = el.dataset.v; const tg = noteTarget(kind); const before = tg.get(); const after = $('#note-ta').value.trim();
        tg.set(after); closeSheet(); save(); render();
        if (before && !after) toast('Nota cancellata', 'Annulla', () => { noteTarget(kind).set(before); save(); render(); });
        return true;
      }
      case 'notereset': { const tg = noteTarget(el.dataset.v); if (tg.reset) tg.reset(); closeSheet(); save(); render(); return true; }
    }
    return false;
  }

  // delega degli eventi
  document.addEventListener('click', e => {
    unlockAudio();
    const el = e.target.closest('[data-act]');
    if (!el || el.tagName === 'INPUT') return;
    const a = el.dataset.act;
    if (sheetAct(a, el)) return;
    act(a, el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.rf && rd) {   // 2.2: modulo "Com'è andata"
      const k = el.dataset.rf;
      if (k === 'note') rd[k] = el.value;
      else if (k === 'date') { if (el.value && el.value <= ymd()) rd.date = el.value; }
      else { const n = numOrNull(el.value); if (k.startsWith('blk')) rd.blk[+k.slice(3)] = n; else rd[k] = n; }
      rdUpdateCalc(); return;
    }
    if (el.dataset.bp && bp) { if (el.dataset.bp === 'nota') bp.nota = el.value; else if (el.dataset.bp === 'kg') { const n = numOrNull(el.value); if (n) { bp.kg = n; bpUpdate(); } } return; }
    if (el.dataset.br && br && el.dataset.br !== 'data') { const v = br.visite[br.sel]; const [a, b] = el.dataset.br.split('.'); const n = numOrNull(el.value); if (b) v[a][b] = n; else v[a] = n; const p = $('#br-pct'); if (p) p.textContent = f1(grassoPct(v)); return; }
    if (el.id === 'ba-r') { S.ui.ba = +el.value; const t = $('#ba-top'), l = $('#ba-line'); if (t) t.style.clipPath = 'inset(0 0 0 ' + el.value + '%)'; if (l) l.style.left = el.value + '%'; return; }
    if (!el.dataset.edit || !draft) return;
    const x = draft.entries[el.dataset.si].sets[+el.dataset.i];
    const n = numOrNull(el.value);
    x[el.dataset.edit] = el.dataset.edit === 'w' ? n : (n == null ? null : Math.round(n));
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.rf === 'date' && rd) {   // 2.2.2: su iPhone il selettore della data può mandare solo "change"
      if (el.value && el.value <= ymd()) rd.date = el.value; else if (el.value > ymd()) toast('Non puoi segnare una corsa nel futuro');
      const y = window.scrollY; render(); window.scrollTo({ top: y }); return;
    }
    if (el.dataset.bp === 'date' && bp) { if (el.value && el.value <= ymd()) bp.date = el.value; else if (el.value > ymd()) toast('Non puoi segnare un peso nel futuro'); render(); return; }
    if (el.dataset.bp === 'kg' && bp) { const n = numOrNull(el.value); if (n) bp.kg = Math.round(n * 100) / 100; render(); return; }
    if (el.dataset.br === 'data' && br) { if (el.value) br.visite[br.sel].data = el.value; return; }
    if (el.dataset.bsel) { S.ui[el.dataset.bsel] = el.value; save(); render(); return; }
    if (el.dataset.bset === 'inizio') { if (el.value) { S.body.inizio = el.value; save(); render(); } return; }
    if (['bffile', 'bfold', 'bpdf'].includes(el.dataset.act) && el.files[0]) {
      const file = el.files[0]; const a = el.dataset.act; el.value = '';
      if (a === 'bpdf') { readReport(file); return; }
      shrinkImg(file).then(url => {
        if (a === 'bffile') { stopCam(); bf.shot = url; render(); return; }
        const guess = file.lastModified ? ymd(new Date(file.lastModified)) : ymd();
        sheet(`<h3>Di che giorno è questa foto?</h3><img src="${url}" alt="" style="display:block;width:120px;border-radius:12px;margin:0 auto 12px"><input type="date" id="old-d" max="${ymd()}" value="${guess > ymd() ? ymd() : guess}" style="width:100%;height:50px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:#fff;font:inherit;font-size:17px;padding:0 12px"><div style="height:10px"></div><button class="btn" id="old-ok">Aggiungi</button>`,
          sc => { $('#old-ok', sc).addEventListener('click', () => { const dd = $('#old-d', sc).value || ymd(); addFoto(dd, url); closeSheet(); render(); toast('Foto del ' + dayTxt(dd) + ' aggiunta'); }); });
      }).catch(() => toast('Non riesco ad aprire la foto'));
      return;
    }
    if (el.dataset.act !== 'import' || !el.files[0]) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (d.app !== 'app-palestra' || (!d.state && !d.seed && !d.run && !d.body)) throw new Error('file non valido');
        if (d.kind === 'corpo-storico' && d.body) {   // 2.3: pesate (e visite) dall'Excel del percorso dimagrimento (file privato)
          if (!S) { toast('Prima carica il file dei dati della palestra'); return; }
          const pes = d.body.pesate || [], vis = d.body.visite || [], ph = d.body.foto || [];
          const nEx = S.body.pesate.filter(p => p.src === 'excel').length;
          ask('Caricare lo storico del peso?', pes.length + ' pesate' + (pes.length ? ' (dal ' + dayTxt(pes[0].d) + ' al ' + dayTxt(pes[pes.length - 1].d) + ')' : '') + (vis.length ? ', ' + vis.length + ' visite' : '') + (ph.length ? ', ' + ph.length + ' foto' : '') + '.' + (nEx ? ' Sostituisco le ' + nEx + ' pesate importate prima.' : '') + ' Quello che hai segnato nell\'app resta.', 'Carica').then(ok => {
            if (!ok) return;
            S.body.pesate = S.body.pesate.filter(p => p.src !== 'excel').concat(pes.map(p => Object.assign({}, p, { src: 'excel' })));
            vis.forEach(v => { if (!S.body.visite.some(x => x.data === v.data)) S.body.visite.push(v); });
            ph.forEach(p => { if (!S.body.foto.some(x => x.d === p.d)) addFoto(p.d, p.url); });
            if (d.body.inizio) S.body.inizio = d.body.inizio; if (d.body.obiettivo) S.body.obiettivo = d.body.obiettivo;
            save(); render(); toast('Storico del peso caricato');
          });
          return;
        }
        if (d.kind === 'corsa-storico' && d.run) {   // 2.2: storico della corsa dall'Excel (file privato)
          if (!S) { toast('Prima carica il file dei dati della palestra'); return; }
          const nEx = S.run.log.filter(e => e.src === 'excel').length, nApp = S.run.log.filter(e => !e.src).length;
          ask('Caricare lo storico della corsa?', d.run.log.length + ' corse dall\'Excel (dal ' + dayTxt(d.run.log[0].date) + ' al ' + dayTxt(d.run.log[d.run.log.length - 1].date) + ').' + (nEx ? ' Sostituisco le ' + nEx + ' corse importate prima.' : '') + (nApp ? ' Le ' + nApp + ' corse segnate nell\'app restano.' : ''), 'Carica').then(ok => {
            if (!ok) return;
            S.run.log = S.run.log.filter(e => e.src !== 'excel').concat(d.run.log.map(e => Object.assign({}, e, { src: 'excel' })));
            save(); render(); toast('Storico della corsa caricato');
          });
          return;
        }
        if (d.seed) {
          const go = () => { const keepRun = S && S.run, keepBody = S && S.body; S = freshState(d.seed); if (keepRun) S.run = keepRun; if (keepBody) S.body = keepBody; bindData(); save(); render(); toast('Dati caricati'); };
          if (!S) { go(); return; }
          ask('Ricaricare i dati iniziali?', 'Sostituisco tutto con il programma e lo storico del file. Prima conviene esportare un backup.', 'Ricarica', true).then(ok => { if (ok) go(); });
          return;
        }
        const putPhotos = () => { if (Array.isArray(d.photos)) { fotoClear(); d.photos.forEach(p => fotoPut(p)); } };
        if (!S) { S = d.state; putPhotos(); bindData(); save(); render(); toast('Backup ripristinato'); return; }
        ask('Ripristinare il backup?', 'Sostituisco i dati attuali con quelli del backup del ' + new Date(d.savedAt).toLocaleDateString('it-IT') + '.', 'Ripristina').then(ok => { if (!ok) return; S = d.state; putPhotos(); bindData(); save(); render(); toast('Backup ripristinato'); });
      } catch (err) { toast('Questo file non è un backup dell\'app'); }
    };
    r.readAsText(el.files[0]);
  });

  // avvio: se c'è un allenamento in corso, riparte da lì
  if (S && activeSession()) view = 'workout';
  // correzione una tantum (1.6.8): esercizi convertiti per sbaglio in "peso totale" e poi impostati su
  // "nessun disegno" con una versione che non ricordava la conversione. Per l'EZ-bar la conversione era
  // fatta con barra da 10 kg (valore predefinito): si torna ai pesi di prima.
  if (S && S.meta && !S.fix168) {
    let fixed = 0;
    for (const [ex, m] of Object.entries(S.meta)) {
      const q = m.equip;
      if (q && q.conv && q.type === 'none' && !q.convCfg && /EZ/i.test(ex)) { unconvert(ex, { mult: 2, base: 10 }); fixed++; }
    }
    S.fix168 = true; save();
    if (fixed) setTimeout(() => toast('Pesi del Cheat Curl riportati a com\'erano prima'), 600);
  }
  // 1.7.2: con il nuovo modo (si riparte da zero in ogni palestra) ricalcola le serie da fare dell'allenamento in corso
  if (S && !S.fix172) {
    const a = activeSession();
    if (a) { const d = dayOf(a.week, a.day);
      for (const [k, e] of Object.entries(a.entries)) { const sl = d.slots[k]; if (!sl) continue;
        if (!e.sets.some(x => x.done)) { fillSets(a, +k, e); e.tech = null; }
        else e.sets.forEach((x, i) => { if (!x.done) { const g = suggestToday(sl, i, e); x.w = g.w; x.r = g.r; } }); } }
    S.fix172 = true; save();
  }
  render();
  fotoOpen().then(fotoLoadAll).then(list => { if (S && list.length) render(); });
  if (S && activeSession() && activeSession().rest) ensureTick();
  // cronometro dell'allenamento: aggiorna solo il numero, ogni secondo
  setInterval(() => { const s = S && activeSession(); if (!s) return; for (const id of ['#wo-clock', '#live-clock', '#oggi-clock']) { const el = $(id); if (el) el.textContent = clockTxt(Date.now() - s.startedAt); } }, 1000);

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
