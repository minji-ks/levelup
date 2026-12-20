/* Level Up UI. State lives in S (localStorage). Logic lives in core.js (window.LU). */
(function () {
'use strict';
const C = window.LU, P = C.peso, KEY = 'levelup.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtDate = (s, o) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', Object.assign({ timeZone: 'UTC' }, o));
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); };
const toIn = c => c ? (c % 100 ? (c / 100).toFixed(2) : String(c / 100)) : '';
const sh = c => { const a = Math.abs(c) / 100; const s = a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'k' : String(Math.round(a)); return (c < 0 ? '\u2212' : c > 0 ? '+' : '') + s; };
const dayLabel = d => { const t = C.todayStr(); return d === t ? 'Today' : d === C.addDays(t, 1) ? 'Tomorrow' : d === C.addDays(t, -1) ? 'Yesterday' : fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric' }); };
const moneyIn = (s, neg) => { s = String(s || '').trim(); if (neg && s[0] === '-') { const v = C.parseMoney(s.slice(1)); return isNaN(v) ? NaN : -v; } return C.parseMoney(s); };

/* ---------- state ---------- */
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (raw) {
    try { const o = JSON.parse(raw); if (!C.validateState(o)) return C.hydrate(o); } catch (e) {}
    try { localStorage.setItem(KEY + '.corrupt', raw); } catch (e) {}
  }
  return C.defaultState(C.todayStr());
}
let S = load();
const ui = { route: 'home', sub: { tx: 'history', goals: 'goals' }, cal: C.todayStr().slice(0, 7), calMode: 'plan', sel: null, f: { q: '', type: '', cat: '', tag: '', from: '', to: '' }, fOpen: false, limit: 150,
  an: { mode: 'week', off: 0 }, sheet: null, back: null, live: false, lastQ: null, undo: null, yes: null, afterYes: null, toastT: null, importObj: null };

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S, (k, v) => k.startsWith('__') ? undefined : v)); return true; }
  catch (e) { toast('Could not save on this device. Export a backup now.'); return false; }
}
function save() { C.touch(S); persist(); render(); }

/* ---------- toast / sheet ---------- */
function toast(msg, undo) {
  const t = $('#toast'); ui.undo = undo || null;
  t.innerHTML = '<span>' + esc(msg) + '</span>' + (undo ? '<button data-act="undo">Undo</button>' : '');
  t.hidden = false; clearTimeout(ui.toastT); ui.toastT = setTimeout(() => { t.hidden = true; ui.undo = null; }, undo ? 7000 : 3500);
}
function openSheet(build, back) { ui.sheet = build; ui.back = back || null; renderSheet(); $('#sheet').hidden = false; $('#sheet-b').scrollTop = 0; }
function renderSheet() {
  if (!ui.sheet) return; const s = ui.sheet(); ui.live = !!s.live;
  $('#sheet-t').textContent = s.title; $('#sheet-b').innerHTML = s.html;
  if (s.after) s.after($('#sheet-b'));
}
function closeSheet() {
  if (ui.back) { const b = ui.back; ui.back = null; ui.sheet = b; renderSheet(); return; }
  $('#sheet').hidden = true; ui.sheet = null; ui.live = false;
}
function confirmBox(msg, label, fn, after) {
  const prev = ui.sheet && !$('#sheet').hidden ? ui.sheet : null;
  ui.yes = fn; ui.afterYes = after || null;
  openSheet(() => ({ title: 'Please confirm', html: '<p>' + msg + '</p><div class="row"><button class="btn ghost grow" data-act="close">Cancel</button><button class="btn danger grow" data-act="yes">' + esc(label) + '</button></div>' }), prev);
}
function showErr(f, m) { const e = f.querySelector('.err'); if (e) { e.textContent = m; if (e.scrollIntoView) e.scrollIntoView({ block: 'nearest' }); } }

/* ---------- small html helpers ---------- */
const card = (t, b, x) => '<section class="card">' + (t ? '<div class="card-h"><h3>' + t + '</h3>' + (x || '') + '</div>' : '') + b + '</section>';
const foldCard = (t,b) => '<section class="card"><details class="home-details"><summary>' + t + '</summary><div class="fold-content">' + b + '</div></details></section>';
const bar = (p, c) => '<div class="bar ' + (c || '') + '"><i style="width:' + Math.max(0, Math.min(100, p)) + '%"></i></div>';
const opts = (arr, sel, blank) => (blank != null ? '<option value="">' + esc(blank) + '</option>' : '') + arr.map(a => { const v = Array.isArray(a) ? a[0] : a, l = Array.isArray(a) ? a[1] : a; return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
const empty = m => '<div class="note">' + m + '</div>';
const segBtns = (k, cur, arr) => '<div class="seg">' + arr.map(a => '<button class="' + (cur === a[0] ? 'on' : '') + '" data-act="sub" data-k="' + k + '" data-v="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>';
const goalName = id => { const g = S.goals.find(x => x.id === id); return g ? g.name : 'Goal'; };
const PRI = { 1: 'High', 2: 'Medium', 3: 'Low' };

/* ---------- schedule rows ---------- */
function itemRow(r, full) {
  if (r.kind === 'block') {
    const time = r.start ? t12(r.start) + (r.end ? ' \u2013 ' + t12(r.end) : '') : '';
    const st = r.cancelled ? 'Cancelled' : r.off ? r.offReason : '';
    return '<div class="li"><i class="dot t-' + r.type + '"></i><div class="grow"><div class="' + (r.active ? '' : 'strike') + '">' + esc(r.title) + '</div><div class="small muted">' + esc([time, st].filter(Boolean).join(' \u00b7 ') || C.BLOCK_TYPES[r.type]) + '</div></div>' + (full ? itemBtns(r) : '') + '</div>';
  }
  const sign = r.flow === 'income' ? '+' : r.flow === 'expense' ? '\u2212' : '\u2192';
  const st = r.cancelled ? 'Cancelled' : r.off ? r.offReason : r.done ? 'Recorded' : r.computed ? 'Automatically reserved when income is recorded' : (r.essential ? 'Planned \u00b7 essential' : 'Planned');
  const cls = r.flow === 'income' ? 'income' : r.flow === 'savings' ? 'savings' : 'expense';
  const btn = r.active && !r.done && !r.computed ? '<button class="chip pri" data-act="confirm" data-key="' + esc(r.key) + '">Record</button>' : '';
  return '<div class="li"><i class="dot t-' + cls + '"></i><div class="grow"><div class="' + (r.active ? '' : 'strike') + '">' + esc(r.title) + '</div><div class="small muted">' + esc(st) + '</div></div><div class="amt ' + (r.active ? '' : 'strike') + '">' + sign + P(r.amount) + '</div>' + (full ? itemBtns(r) : btn) + '</div>';
}
function itemBtns(r) {
  if (r.computed) return '<span class="small muted">Set aside</span>';
  const rec = r.kind === 'money' && r.active && !r.done ? '<button class="chip pri" data-act="confirm" data-key="' + esc(r.key) + '">Record</button>' : '';
  const ed = r.done ? '' : '<button class="chip" data-act="itemedit" data-id="' + esc(r.srcId) + '" data-d="' + r.date + '">Edit</button>';
  const cn = r.done ? '' : '<button class="chip" data-act="itemcancel" data-id="' + esc(r.srcId) + '" data-d="' + r.date + '">' + (r.cancelled ? 'Restore' : 'Cancel') + '</button>';
  return '<div class="row wrap item-controls" style="justify-content:flex-end;gap:6px;max-width:150px">' + rec + ((ed || cn) ? '<details class="item-menu"><summary aria-label="Edit or cancel event">···</summary><div class="item-menu-pop">' + ed + cn + '</div></details>' : '') + '</div>';
}

/* ---------- HOME ---------- */
function viewHome() {
  const td = C.todayStr(), D = C.dailyPlan(S,td), B = D.B, L = C.resolveDay(S, td);
  const hr = +C.nowTime().slice(0, 2), hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  const g = S.goals.find(x => x.id === S.settings.mainGoalId), gs = g ? C.goalStats(S, g, td) : null;
  const n = S.commutes.length, filled = n === 0 ? 0 : ((n - 1) % 32) + 1;
  const avoided = S.commutes.reduce((a,c) => a + c.avoided, 0), spentPct = D.spendLimit ? B.spentToday/D.spendLimit*100 : B.spentToday ? 100 : 0;
  let h = '<header class="home-head"><div><div class="wordmark">level up<span>✦</span><small class="app-version">v4</small></div><h1>' + hello + ', Joanne.</h1><div class="small muted">' + fmtDate(td, {weekday:'long', month:'long', day:'numeric'}) + '</div></div><button class="round-action" data-act="nav" data-r="settings" aria-label="Settings">⚙</button></header>';
  h += '<section class="hero"><div class="hero-label">Safe to spend today</div><div class="big">' + P(D.safe) + '</div><div class="hero-detail">' + (B.valid ? (D.total?'After setting aside '+P(D.total)+' today · ':'') + 'Until ' + fmtDate(S.settings.fundingDate,{month:'short',day:'numeric'}) + ' · ' + B.days + ' budget days left' : 'One-day estimate · set your next allowance date') + '</div>' +
    bar(spentPct, spentPct > 100 ? 'over' : '') + '<div class="hero-bottom"><span>Spent on wants today <b>' + P(B.spentToday) + '</b></span><span>Today’s limit <b>' + P(D.spendLimit) + '</b></span></div></section>';
  const warn = [];
  if (B.shortfall > 0) warn.push('<div class="warning-line">Upcoming essentials are short by <b>' + P(B.shortfall) + '</b>.</div>');
  if (B.available < 0) warn.push('<div class="warning-line">Balance is negative. Check your recorded income.</div>');
  if (B.remaining < 0 && B.shortfall === 0) warn.push('<div class="warning-line">Over today’s budget by <b>' + P(-B.remaining) + '</b>. Tomorrow’s limit adjusts.</div>');
  if (warn.length) h += '<div class="compact-warnings"><span class="warning-symbol">!</span><div class="grow">' + warn.join('') + '</div></div>';
  h += dailyCard(D);
  h += '<section class="card wallet-card"><div class="wallet-top"><div><div class="small muted">Available balance</div><b class="wallet-amount ' + (B.available < 0 ? 'neg' : '') + '">' + P(B.available) + '</b></div><button class="chip pri" data-act="newtx" data-t="income">+ Income</button></div>' +
    '<div class="wallet-row"><span>Protected savings</span><strong>' + P(B.protectedSavings) + '</strong></div><div class="wallet-row"><span>Tithes set aside <small>(' + S.settings.tithePct + '%)</small></span><div class="row"><strong>' + P(B.owed) + '</strong>' + (B.owed ? '<button class="chip tithe-pay" data-act="paytithe">Pay</button>' : '') + '</div></div>' +
    '<button class="payday-link" data-act="payday">Allocate income <span>›</span></button><details class="budget-detail"><summary>How my daily budget is calculated</summary><div class="wallet-row"><span>Total recorded money</span><b>' + P(B.bal.total) + '</b></div><div class="wallet-row"><span>Goals + unpaid tithes</span><b>' + P(B.protectedSavings+B.owed) + '</b></div><div class="wallet-row"><span>Remaining essentials</span><b>' + P(B.reserved) + '</b></div><div class="wallet-row"><span>Extra reserve &amp; buffer</span><b>' + P(B.manual+B.buffer) + '</b></div><div class="wallet-row"><span>Tomorrow before savings (estimate)</span><b>' + (B.tomorrow == null ? '—' : P(B.tomorrow)) + '</b></div><button class="text-link" data-act="funding">Change budget period</button></details></section>';
  h += '<section class="card capture"><div class="card-h"><h3>Quick expense</h3><button class="text-link" data-act="newtx" data-t="expense">Details</button></div><form data-form="quick" autocomplete="off"><div class="quick"><input id="qi" name="q" placeholder="250 biglaang kape" enterkeyhint="done" autocapitalize="none" aria-label="Quick expense"><button class="btn primary add-button" type="submit" aria-label="Record transaction">+</button></div></form><div class="small muted capture-tip">Amount + description. Start with + for income.</div><details class="preset-detail"><summary>Quick presets</summary><div class="scroll">' + S.settings.presets.map((p,i)=>'<button class="chip" data-act="preset" data-i="' + i + '">' + esc(p.label) + ' ' + P(p.amount) + '</button>').join('') + '</div></details></section>';
  if (g && gs) h += '<section class="card main-goal"><div class="goal-head"><div><div class="small muted">My main goal</div><h2>' + esc(g.name) + '</h2></div><div class="goal-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 5h4M11 18.5h2"/></svg></div></div><div class="goal-money"><strong>' + P(gs.saved) + '</strong>' + (gs.tgt ? '<span> / ' + P(gs.tgt) + '</span>' : '') + '</div>' + (gs.tgt ? bar(gs.pct) + '<div class="row between small muted"><span>' + P(gs.remaining) + ' to go</span><span>' + Math.round(gs.pct) + '%</span></div>' + (gs.required ? '<div class="small muted" style="margin-top:7px">Target pace: '+P(gs.required)+'/month</div>' : '') : '') + '<div class="goal-footer"><button class="btn primary grow" data-act="goalmove" data-id="' + esc(g.id) + '" data-dir="in">+ Save money</button><button class="text-link" data-act="sub" data-k="goals" data-v="goals" data-go="goals">All goals ›</button></div></section>';
  h += '<section class="card commute-card"><div class="row between"><div><h3>Commute to iPhone</h3><div class="small muted">' + n + (n===1?' trip · ':' trips · ') + P(avoided) + ' avoided</div></div><button class="chip pri" data-act="commutelog">+ Log trip</button></div><div class="mini-challenge">' + Array.from({length:32},(_,i)=>'<i class="' + (i<filled?'on':'') + '">' + (i<filled?'✓':'') + '</i>').join('') + '</div><div class="row between"><span class="small muted">' + filled + '/32 commutes</span><button class="text-link" data-act="sub" data-k="goals" data-v="commute" data-go="goals">View challenge ›</button></div></section>';
  const txs = (C.idx(S).bd[td] || []).slice().reverse().sort((a,b)=>(b.time||'').localeCompare(a.time||''));
  h += card('Today’s activity', txs.length ? txs.slice(0,5).map(txRow).join('') : '<div class="small muted">Nothing recorded today.</div>', '<button class="text-link" data-act="nav" data-r="tx">All logs ›</button>');
  const active = L.filter(r => r.active && !r.computed && !r.done);
  h += '<section class="card"><details class="home-details"><summary>Today’s planned schedule <span>' + active.length + ' items</span></summary>' + (active.length ? active.map(r=>itemRow(r,false)).join('') : '<div class="small muted">Nothing left to record.</div>') + '<button class="text-link" data-act="day" data-d="' + td + '">Open day details ›</button></details></section>';
  const up = B.upcoming.map(r=>'<div class="li"><div class="grow">' + esc(r.title) + '<div class="small muted">' + dayLabel(r.date) + '</div></div><div class="amt">' + P(r.amount) + '</div></div>').join('');
  if (B.reserved || up) h += '<section class="card"><details class="home-details"><summary>Upcoming essentials <span>' + P(B.reserved) + '</span></summary>' + (up || '<div class="small muted">No essentials in the next seven days.</div>') + '</details></section>';
  if (S.transactions.length && (!S.meta.lastBackup || C.diffDays(S.meta.lastBackup,td)>=7)) h += '<div class="backup-inline"><span>Keep your records safe.</span><button class="text-link" data-act="export">Back up data</button></div>';
  return h;
}

/* ---------- CALENDAR ---------- */
function viewCal() {
  const ym = ui.cal, [y, m] = ym.split('-').map(Number), lead = (C.dow(ym + '-01') + 6) % 7, n = C.dim(y, m), cells = Math.ceil((lead + n) / 7) * 7, ix = C.idx(S), td = C.todayStr();
  let h = '<div class="top"><h1>' + fmtDate(ym + '-01', { month: 'long', year: 'numeric' }) + '</h1><div class="row"><button class="chip" data-act="calnav" data-n="-1" aria-label="Previous month">\u2039</button><button class="chip" data-act="caltoday">Today</button><button class="chip" data-act="calnav" data-n="1" aria-label="Next month">\u203a</button></div></div>';
  h += '<div class="seg"><button class="' + (ui.calMode==='plan'?'on':'') + '" data-act="calmode" data-v="plan">Plan</button><button class="' + (ui.calMode==='actual'?'on':'') + '" data-act="calmode" data-v="actual">Actual</button></div>';
  h += '<div class="cal">' + WD.slice(1).concat(WD[0]).map(d => '<div class="wd">' + d + '</div>').join('');
  for (let i = 0; i < cells; i++) {
    const day = i - lead + 1;
    if (day < 1 || day > n) { h += '<span class="cell empty"></span>'; continue; }
    const d = ym + '-' + pad(day), T = C.dayTotals(S, d, ix);
    h += '<button class="cell' + (d === td ? ' today' : '') + (d === ui.sel ? ' sel' : '') + '" data-act="day" data-d="' + d + '"><span class="dn">' + day + '</span><span class="dots">' + T.types.map(t => '<i class="t-' + t + '"></i>').join('') + '</span>' +
      (ui.calMode === 'actual' ? (T.has ? '<span class="net ' + (T.aNet < 0 ? 'neg' : 'pos') + '">' + sh(T.aNet) + '</span>' : '') : (T.pIn || T.pOut ? '<span class="net ' + (T.pNet < 0 ? 'neg' : 'pos') + '">' + sh(T.pNet) + '</span>' : '')) + '</button>';
  }
  h += '</div><div class="legend"><span><i class="dot t-school"></i>School</span><span><i class="dot t-live"></i>TikTok live</span><span><i class="dot t-bazaar"></i>Bazaar</span><span><i class="dot t-church"></i>Church</span></div>';
  h += '<div class="small muted" style="margin:0 2px 12px">Plan shows expected cash after planned expenses and tithes; Actual shows recorded cash flow. Tap a date for details.</div>';
  h += '<div class="row"><button class="btn grow" data-act="itemnew" data-d="' + (ui.sel || td) + '">Add event</button><button class="btn ghost grow" data-act="bazaar">Bazaar dates</button></div>';
  return h;
}
function dayBuild(d) {
  return () => {
    const T = C.dayTotals(S, d), txs = (C.idx(S).bd[d] || []).slice().sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const pending = T.list.filter(r => r.kind === 'money' && r.active && !r.done && !r.computed);
    let h = '<div class="grid2"><div class="stat"><span class="small muted">Planned</span><b>' + P(T.pNet) + '</b><span class="tiny muted">in ' + P(T.pIn) + ' \u00b7 out ' + P(T.pOut) + '</span></div>' +
      '<div class="stat"><span class="small muted">Actual</span><b class="' + (T.aNet < 0 ? 'neg' : '') + '">' + P(T.aNet) + '</b><span class="tiny muted">in ' + P(T.aIn) + ' \u00b7 out ' + P(T.aOut) + (T.aSav ? ' \u00b7 saved ' + P(T.aSav) : '') + '</span></div></div>';
    const current = T.list.filter(r=>r.active || r.done), inactive = T.list.filter(r=>!r.active && !r.done);
    const setAside = txs.filter(t=>t.type==='income').reduce((v,t)=>v+C.titheFor(S,t.amount,t.category),0);
    if (setAside) h += '<div class="note">Tithes automatically set aside from this day’s recorded income: <b>' + P(setAside) + '</b>. Actual cash flow includes payments only.</div>';
    h += '<h3>Schedule and plans</h3>' + (current.length ? current.map(r=>itemRow(r,true)).join('') : empty('Nothing planned for this day.'));
    if (inactive.length) h += '<details class="fold-content"><summary>Cancelled or inactive (' + inactive.length + ')</summary>' + inactive.map(r=>itemRow(r,true)).join('') + '</details>';
    h += '<h3 style="margin-top:16px">Transactions</h3>' + (txs.length ? txs.map(txRow).join('') : empty('No transactions recorded.'));
    h += '<div class="row wrap" style="margin-top:14px"><button class="btn grow" data-act="itemnew" data-d="' + d + '">Add event</button><button class="btn grow" data-act="newtx" data-t="expense" data-d="' + d + '">Add expense</button><button class="btn grow" data-act="newtx" data-t="income" data-d="' + d + '">Add income</button></div>';
    h += '<div class="row wrap" style="margin-top:8px">' + (pending.length ? '<button class="btn ghost grow" data-act="confirmall" data-d="' + d + '">Record all planned (' + pending.length + ')</button>' : '') + '<button class="btn ghost grow" data-act="bzday" data-d="' + d + '">' + (S.bazaar.includes(d) ? 'Remove bazaar day' : 'Mark as bazaar day') + '</button></div>';
    return { title: fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' }), html: h, live: true };
  };
}

/* ---------- TRANSACTIONS ---------- */
function txRow(t) {
  const lab = t.type === 'savings_in' ? 'To ' + goalName(t.goalId) : t.type === 'savings_out' ? 'From ' + goalName(t.goalId) : t.category;
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '\u2212' : t.type === 'savings_in' ? '\u2192' : '\u2190';
  const cls = t.type === 'income' ? 'income' : t.type === 'expense' ? 'expense' : 'savings';
  return '<div class="li" data-act="txedit" data-id="' + t.id + '" role="button" tabindex="0"><i class="dot t-' + cls + '"></i><div class="grow"><div>' + esc(t.desc || lab) + '</div><div class="small muted">' + esc(lab) + (t.tag ? ' \u00b7 ' + esc(t.tag) : '') + ' \u00b7 ' + t12(t.time) + (t.planKey ? ' \u00b7 scheduled' : '') + '</div></div><div class="amt ' + (t.type === 'income' ? 'pos' : '') + '">' + sign + P(t.amount) + '</div></div>';
}
function filtered() {
  const f = ui.f, q = f.q.trim().toLowerCase();
  return S.transactions.filter(t => (!f.type || t.type === f.type) && (!f.cat || t.category === f.cat) && (!f.tag || t.tag === f.tag) && (!f.from || t.date >= f.from) && (!f.to || t.date <= f.to) &&
    (!q || (t.desc + ' ' + t.category + ' ' + goalName(t.goalId) + ' ' + (t.orig || '')).toLowerCase().includes(q)));
}
function txListHtml() {
  if (!S.transactions.length) return empty('No transactions yet. Add one with the quick input on Home or the + button above.');
  const L = filtered().sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  if (!L.length) return empty('No transactions match these filters.');
  const shown = L.slice(0, ui.limit); let h = '', cur = '', grp = [];
  const flush = () => { if (!grp.length) return; let sp = 0, inc = 0, sv = 0; grp.forEach(t => { if (t.type === 'expense') sp += t.amount; else if (t.type === 'income') inc += t.amount; else sv += t.type === 'savings_in' ? t.amount : -t.amount; });
    h += '<div class="dayh"><b>' + dayLabel(cur) + '</b><span>' + [sp ? 'spent ' + P(sp) : '', inc ? 'in ' + P(inc) : '', sv ? 'saved ' + P(sv) : ''].filter(Boolean).join(' \u00b7 ') + '</span></div><div class="card" style="padding:4px 14px">' + grp.map(txRow).join('') + '</div>'; grp = []; };
  for (const t of shown) { if (t.date !== cur) { flush(); cur = t.date; } grp.push(t); }
  flush();
  if (L.length > shown.length) h += '<button class="btn ghost block" data-act="more">Show more (' + (L.length - shown.length) + ')</button>';
  return h;
}
function viewTx() {
  let h = '<div class="top"><h1>Transactions</h1><button class="chip pri" data-act="newtx" data-t="expense">+ Add</button></div>' + segBtns('tx', ui.sub.tx, [['history', 'History'], ['insights', 'Insights']]);
  if (ui.sub.tx === 'insights') return h + insights();
  const f = ui.f;
  h += '<div class="row" style="margin-bottom:10px"><input id="fq" type="search" placeholder="Search description or category" value="' + esc(f.q) + '"><button class="chip ' + (ui.fOpen ? 'on' : '') + '" data-act="ftoggle">Filters</button></div>';
  if (ui.fOpen) h += '<section class="card"><div class="grid2" style="margin:0"><label class="f">Type<select data-f="type">' + opts([['income', 'Income'], ['expense', 'Expense'], ['savings_in', 'Savings transfer'], ['savings_out', 'Savings withdrawal']], f.type, 'All') + '</select></label>' +
    '<label class="f">Category<select data-f="cat">' + opts([...S.settings.incomeCats, ...S.settings.expenseCats], f.cat, 'All') + '</select></label>' +
    '<label class="f">Tag<select data-f="tag">' + opts(C.TAGS, f.tag, 'All') + '</select></label><span></span>' +
    '<label class="f">From<input type="date" data-f="from" value="' + f.from + '"></label><label class="f">To<input type="date" data-f="to" value="' + f.to + '"></label></div><button class="chip" data-act="fclear">Clear filters</button></section>';
  return h + '<div id="txlist">' + txListHtml() + '</div>';
}
function insights() {
  const td = C.todayStr(), a = ui.an; let from, to, label;
  if (a.mode === 'week') { from = C.addDays(C.weekStart(td), a.off * 7); to = C.addDays(from, 6); label = fmtDate(from, { month: 'short', day: 'numeric' }) + ' \u2013 ' + fmtDate(to, { month: 'short', day: 'numeric' }); }
  else { const ym = C.addMonths(td.slice(0, 7), a.off); from = ym + '-01'; to = ym + '-' + pad(C.dim(+ym.slice(0, 4), +ym.slice(5))); label = fmtDate(from, { month: 'long', year: 'numeric' }); }
  const o = C.periodStats(S, from, to, td), st = C.streak(S, td);
  let h = '<div class="row between" style="margin-bottom:10px"><div class="row"><button class="chip ' + (a.mode === 'week' ? 'on' : '') + '" data-act="anmode" data-v="week">Week</button><button class="chip ' + (a.mode === 'month' ? 'on' : '') + '" data-act="anmode" data-v="month">Month</button></div><div class="row"><button class="chip" data-act="annav" data-n="-1">\u2039</button><button class="chip" data-act="annav" data-n="1">\u203a</button></div></div><div class="small muted" style="margin-bottom:10px">' + label + '</div>';
  h += '<div class="grid2"><div class="stat"><span class="small muted">Income</span><b>' + P(o.income) + '</b></div><div class="stat"><span class="small muted">Expenses</span><b>' + P(o.expense) + '</b></div><div class="stat"><span class="small muted">Net</span><b class="' + (o.net < 0 ? 'neg' : '') + '">' + P(o.net) + '</b></div><div class="stat"><span class="small muted">Goal contributions</span><b>' + P(o.goal) + '</b></div></div>';
  const bars = (obj, tot) => { const e = Object.entries(obj).sort((x, y) => y[1] - x[1]); return e.length ? e.map(([k, v]) => '<div class="hb"><span class="lb">' + esc(k) + '</span><span class="tr"><i style="width:' + (tot ? v / tot * 100 : 0) + '%"></i></span><span class="v">' + P(v) + '</span></div>').join('') : '<div class="small muted">Nothing recorded in this period.</div>'; };
  h += card('Spending by category', bars(o.byCat, o.expense));
  h += card('Essential vs discretionary', '<div class="hb"><span class="lb">Essential</span><span class="tr"><i style="width:' + (o.expense ? o.ess / o.expense * 100 : 0) + '%"></i></span><span class="v">' + P(o.ess) + '</span></div><div class="hb"><span class="lb">Discretionary</span><span class="tr"><i style="width:' + (o.expense ? o.disc / o.expense * 100 : 0) + '%"></i></span><span class="v">' + P(o.disc) + '</span></div>');
  const mx = Math.max(1, ...o.days.map(d => d.disc + d.ess)), bw = 300 / o.days.length;
  h += card('Daily spending', '<svg viewBox="0 0 300 80" width="100%" role="img" aria-label="Daily spending bars">' + o.days.map((d, i) => { const he = d.ess / mx * 70, hd = d.disc / mx * 70; return '<rect x="' + (i * bw + 1) + '" y="' + (74 - he - hd) + '" width="' + Math.max(1, bw - 2) + '" height="' + hd + '" rx="2" fill="#C48C8C"/><rect x="' + (i * bw + 1) + '" y="' + (74 - he) + '" width="' + Math.max(1, bw - 2) + '" height="' + he + '" rx="2" fill="#A89686"/>'; }).join('') + '<line x1="0" x2="300" y1="75" y2="75" stroke="#EBE0D6"/></svg><div class="small muted">Rose is discretionary, taupe is essential.</div>');
  h += card('Planned vs actual', '<div class="hb"><span class="lb">Planned</span><span class="tr"><i style="width:' + (Math.max(o.planned, o.expense) ? o.planned / Math.max(o.planned, o.expense) * 100 : 0) + '%"></i></span><span class="v">' + P(o.planned) + '</span></div><div class="hb"><span class="lb">Actual</span><span class="tr"><i style="width:' + (Math.max(o.planned, o.expense) ? o.expense / Math.max(o.planned, o.expense) * 100 : 0) + '%"></i></span><span class="v">' + P(o.expense) + '</span></div><div class="small muted">Planned counts scheduled expenses up to today.</div>');
  h += card('By spending tag', bars(o.byTag, o.expense));
  h += '<div class="grid2"><div class="stat"><span class="small muted">Coffee</span><b>' + P(o.coffee) + '</b></div><div class="stat"><span class="small muted">Transportation</span><b>' + P(o.transport) + '</b></div><div class="stat"><span class="small muted">Commute savings</span><b>' + P(o.avoided) + '</b><span class="tiny muted">avoided, not income</span></div><div class="stat"><span class="small muted">No-spend streak</span><b>' + st + (st === 1 ? ' day' : ' days') + '</b><span class="tiny muted">no discretionary spending</span></div></div>';
  return h;
}

/* ---------- GOALS / COMMUTE / AFFORD ---------- */
function viewGoals() {
  let h = '<div class="top"><h1>Goals</h1>' + (ui.sub.goals === 'goals' ? '<button class="chip pri" data-act="goalnew">+ Goal</button>' : '') + '</div>' + segBtns('goals', ui.sub.goals, [['goals', 'Goals'], ['commute', 'Commute'], ['afford', 'Can I afford?']]);
  return h + (ui.sub.goals === 'goals' ? goalsList() : ui.sub.goals === 'commute' ? commuteView() : affordView());
}
function goalsList() {
  const td = C.todayStr(), B = C.balances(S);
  let h = '<div class="note">Available to transfer: <b>' + P(B.available) + '</b>. Deposits move money into protected savings and out of your spendable balance.</div>';
  const gs = S.goals.slice().sort((a, b) => (a.priority || 3) - (b.priority || 3));
  for (const g of gs) {
    const s = C.goalStats(S, g, td);
    let track = '';
    if (s.status === 'done') track = 'Goal reached.';
    else if (s.status === 'on') track = 'On track. At your pace you would finish around ' + fmtDate(s.est, { month: 'short', day: 'numeric', year: 'numeric' }) + '.';
    else if (s.status === 'behind') track = 'Behind pace. At your current pace you would finish around ' + fmtDate(s.est, { month: 'short', day: 'numeric', year: 'numeric' }) + '.';
    else if (s.status === 'est') track = 'Estimated finish ' + fmtDate(s.est, { month: 'short', day: 'numeric', year: 'numeric' }) + '.';
    else if (s.tgt) track = 'Not enough savings history yet to tell if you are on track. Two or more deposits over at least two weeks are needed.';
    h += card(esc(g.name) + (g.id === S.settings.mainGoalId ? ' <span class="small muted">main</span>' : ''), (s.tgt ? '<div class="row between"><b class="amt" style="font-size:19px">' + P(s.saved) + '</b><span class="muted small">of ' + P(s.tgt) + '</span></div>' + bar(s.pct, s.status === 'behind' ? 'over' : 'sage') +
      '<div class="small muted" style="margin-top:8px">' + P(s.remaining) + ' remaining' + (g.deadline ? ' \u00b7 due ' + fmtDate(g.deadline, { month: 'short', day: 'numeric', year: 'numeric' }) : '') + (s.required ? ' \u00b7 ' + P(s.required) + ' per month needed' : '') + '</div><div class="small" style="margin-top:6px">' + track + '</div>'
      : '<div class="row between"><b class="amt" style="font-size:19px">' + P(s.saved) + '</b><span class="muted small">No target set</span></div>') +
      '<div class="row wrap" style="margin-top:12px"><button class="chip pri" data-act="goalmove" data-id="' + g.id + '" data-dir="in">Deposit</button><details class="goal-more"><summary>More</summary><div class="row wrap"><button class="chip" data-act="goalmove" data-id="' + g.id + '" data-dir="out">Withdraw</button><button class="chip" data-act="goalhist" data-id="' + g.id + '">History</button><button class="chip" data-act="goaledit" data-id="' + g.id + '">Edit</button></div></details></div>', '<span class="small muted">' + PRI[g.priority || 3] + '</span>');
  }
  return h;
}
function commuteView() {
  const td = C.todayStr(), n = S.commutes.length, tot = S.commutes.reduce((a, c) => a + c.avoided, 0), r = S.settings.refs;
  const m = n === 0 ? 1 : Math.floor((n - 1) / 32) + 1, filled = n === 0 ? 0 : ((n - 1) % 32) + 1;
  const sorted = S.commutes.slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const inMs = sorted.slice((m - 1) * 32, m * 32).reduce((a, c) => a + c.avoided, 0), target = 32 * (r.joy - r.fare);
  const ws = C.weekStart(td), ms = td.slice(0, 7);
  const wk = S.commutes.filter(c => c.date >= ws && c.date <= C.addDays(ws, 6)), mo = S.commutes.filter(c => c.date.startsWith(ms));
  const sum = a => a.reduce((x, c) => x + c.avoided, 0);
  const xfer = S.transactions.filter(t => t.src === 'commute').reduce((a, t) => a + (t.type === 'savings_in' ? t.amount : -t.amount), 0);
  const g = S.goals.find(x => x.id === S.settings.mainGoalId);
  let h = card('Commute to iPhone', '<div class="row between"><div><div class="small muted">Avoided spending</div><b class="amt" style="font-size:24px;font-family:var(--serif)">' + P(tot) + '</b></div><div style="text-align:right"><div class="small muted">Successful commutes</div><b class="amt" style="font-size:24px;font-family:var(--serif)">' + n + '</b></div></div>' +
    '<div class="cgrid">' + Array.from({ length: 32 }, (_, i) => '<i class="' + (i < filled ? 'on' : '') + '">' + (i < filled ? '\u2713' : '') + '</i>').join('') + '</div>' +
    '<div class="small muted">Milestone ' + m + ': ' + filled + ' of 32 \u00b7 ' + P(inMs) + ' of ' + P(target) + ' (at ' + P(r.joy) + ' vs ' + P(r.fare) + ')</div>' + bar(target ? inMs / target * 100 : 0, 'sage') +
    '<button class="btn primary block" style="margin-top:14px" data-act="commutelog">Log a commute</button>');
  h += '<div class="note">Avoided spending is not income. Logging a commute never adds money to your balance. Only transfers you make below move real money.</div>';
  h += '<div class="grid2"><div class="stat"><span class="small muted">This week</span><b>' + wk.length + ' \u00b7 ' + P(sum(wk)) + '</b></div><div class="stat"><span class="small muted">This month</span><b>' + mo.length + ' \u00b7 ' + P(sum(mo)) + '</b></div></div>';
  h += card('Toward ' + esc(g ? g.name : 'your goal'), '<div class="small muted">Transferred from commute savings so far</div><b class="amt">' + P(xfer) + '</b> <span class="small muted">of ' + P(tot) + ' avoided</span><button class="btn block" style="margin-top:12px" data-act="commutexfer">Transfer real money to the goal</button>');
  h += card('Recent commutes', sorted.slice().reverse().slice(0, 12).map(c => '<div class="li"><div class="grow">' + dayLabel(c.date) + '<div class="small muted">Alt ' + P(c.alt) + ' \u00b7 paid ' + P(c.fare) + '</div></div><div class="amt pos">' + P(c.avoided) + '</div><button class="chip" data-act="commutedel" data-id="' + c.id + '">Delete</button></div>').join('') || empty('No commutes logged yet.'));
  return h;
}
function affordResult(price) {
  if (!(price > 0)) return '<div class="muted small">Enter a price to see the effect.</div>';
  const td = C.todayStr(), A = C.afford(S, td, price), D = C.dailyPlan(S,td), g = S.goals.find(x => x.id === S.settings.mainGoalId), gs = g ? C.goalStats(S, g, td) : null;
  const yn = (ok, y, nn) => '<div class="li"><div class="grow">' + (ok ? y : nn) + '</div><b class="' + (ok ? 'pos' : 'neg') + '">' + (ok ? 'Yes' : 'No') + '</b></div>';
  let h = yn(A.enough, 'You have enough available money (' + P(A.B.available) + ').', 'You do not have enough available money (' + P(A.B.available) + ').');
  h += yn(price<=D.safe, 'It fits today\u2019s spending budget after planned savings (' + P(D.safe) + ').', 'It is more than today\u2019s spending budget after planned savings (' + P(D.safe) + ').');
  if (A.enough && !A.fitsPool) h += '<div class="warn" style="margin-top:8px">This would dip into money reserved for upcoming essentials, tithes or your buffer.</div>';
  h += '<div class="li"><div class="grow">Money left after purchase</div><b class="' + (A.leftover < 0 ? 'neg' : '') + '">' + P(A.leftover) + '</b></div>';
  h += '<div class="li"><div class="grow">Today’s spending left if you keep your savings plan</div><b>' + P(Math.max(0,D.safe-price)) + '</b></div>';
  if (g) h += '<div class="small" style="margin-top:10px">' + (gs.rate > 0 ? 'That is about ' + Math.ceil(price / gs.rate) + ' days of your recent savings pace toward ' + esc(g.name) + '.' : gs.remaining > 0 ? 'That equals ' + (price / gs.remaining * 100).toFixed(1) + '% of what is left for ' + esc(g.name) + '.' : 'No remaining target for ' + esc(g.name) + '.') + '</div>';
  return h + '<div class="row" style="margin-top:14px"><button class="btn primary grow" data-act="newtx" data-t="expense" data-amt="' + price + '">Record this purchase</button></div><div class="tiny muted" style="margin-top:6px">Nothing changes until you record it.</div>';
}
function affordView() {
  return card('Can I afford this?', '<label class="f">Price<input id="afp" inputmode="decimal" placeholder="0" autocomplete="off"></label><div id="afr">' + affordResult(0) + '</div>');
}

/* ---------- SETTINGS ---------- */
function viewSettings() {
  const st = S.settings, B = C.budget(S, C.todayStr()), r = st.refs;
  const f = (l, n, v, ph) => '<label class="f">' + l + '<input name="' + n + '" inputmode="decimal" value="' + esc(v) + '" placeholder="' + (ph || '0') + '" autocomplete="off"></label>';
  let h = '<div class="top"><h1>Settings</h1></div>';
  h += card('Budget', '<form data-form="setavail"><label class="f">Current unprotected money<input name="v" inputmode="decimal" placeholder="' + esc(toIn(B.available) || '0') + '" autocomplete="off"></label><p class="err"></p><button class="btn block" type="submit">Set available money</button><div class="small muted" style="margin-top:6px">Adjusts your starting balance so Available matches what you really have. Do not include protected savings or unpaid tithes.</div></form><hr>' +
    '<form data-form="budget"><label class="f">Recurring schedule starts<input type="date" name="start" value="' + esc(S.meta.start) + '"></label><label class="f">Next funding date<input type="date" name="fd" value="' + esc(st.fundingDate) + '"></label>' + f('Starting balance', 'sb', toIn(st.startBalance), '0') + f('Extra reserved amount (not on your schedule)', 'mr', toIn(st.manualReserve)) + f('Emergency buffer', 'buf', toIn(st.buffer)) +
    '<label class="ck"><input type="checkbox" name="ar"' + (st.autoReserve ? ' checked' : '') + '>Reserve scheduled essential expenses automatically</label><label class="f">Tithe percentage of eligible income<input name="tp" inputmode="decimal" value="' + st.tithePct + '"></label><details><summary>Which income receives tithes?</summary><p class="small muted">All income is included by default. Uncheck categories to exclude. Changes recalculate the reserve on recorded income, including earlier records.</p>' + st.incomeCats.map(c => '<label class="ck"><input type="checkbox" name="tc" value="' + esc(c) + '"' + (C.titheEligible(S,c) ? ' checked' : '') + '>' + esc(c) + '</label>').join('') + '</details><label class="f">Main savings goal<select name="mg">' + opts(S.goals.map(g => [g.id, g.name]), st.mainGoalId) + '</select></label><p class="err"></p><button class="btn primary block" type="submit">Save budget settings</button></form>');
  h += foldCard('Daily savings split', dailySettingsBuild());
  h += foldCard('Payday allocation rules', paydaySettings());
  h += foldCard('Default amounts', '<form data-form="defaults">' + [['food', 'School food per school day'], ['coffee', 'Homemade coffee per day'], ['fare', 'Commute fare'], ['joy', 'JoyRide fare (challenge alternative)'], ['marikina', 'Commute to Marikina'], ['moto', 'Motorcycle taxi'], ['allowHi', 'Allowance Mon\u2013Thu'], ['allowLo', 'Allowance Fri\u2013Sat'], ['work', 'Work income per live'], ['bazaarRate', 'Bazaar pay per working day'], ['emergency', 'Monthly emergency allocation']].map(([k, l]) => f(l, k, toIn(r[k]))).join('') + '<p class="err"></p><button class="btn primary block" type="submit">Save defaults</button><div class="small muted" style="margin-top:6px">Updates every scheduled item that uses these amounts.</div></form>');
  const order = [1, 2, 3, 4, 5, 6, 0], rec = S.items.filter(i => !i.date);
  let sch = '';
  for (const wd of order) { const L = rec.filter(i => i.weekdays && i.weekdays.includes(wd)); if (L.length) sch += '<div class="dayh"><b>' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd] + '</b></div>' + L.map(schRow).join(''); }
  const mo = rec.filter(i => i.monthDay); if (mo.length) sch += '<div class="dayh"><b>Monthly</b></div>' + mo.map(schRow).join('');
  h += foldCard('Recurring schedule', sch + '<button class="btn block" style="margin-top:12px" data-act="itemnew" data-d="' + C.todayStr() + '">Add recurring item</button>');
  const kwText = Object.entries(st.keywords).map(([k, v]) => k + ': ' + v.join(', ')).join('\n'), prText = st.presets.map(p => p.label + ' | ' + toIn(p.amount) + ' | ' + p.category).join('\n');
  h += foldCard('Categories and presets', '<form data-form="cats"><label class="f">Income categories (comma separated)<textarea name="ic">' + esc(st.incomeCats.join(', ')) + '</textarea></label><label class="f">Expense categories (comma separated)<textarea name="ec">' + esc(st.expenseCats.join(', ')) + '</textarea></label><label class="f">Quick presets, one per line: Label | amount | Category<textarea name="pr" style="min-height:130px">' + esc(prText) + '</textarea></label><label class="f">Keywords for quick capture, one per line: Category: word, word<textarea name="kw" style="min-height:200px">' + esc(kwText) + '</textarea></label><p class="err"></p><button class="btn primary block" type="submit">Save</button></form>');
  const lb = S.meta.lastBackup;
  h += card('Backup', '<div class="note">Your data is stored only in this browser on this device. It does not sync automatically. To move to another phone, export here, then import there.</div><div class="small muted" style="margin-bottom:10px">Last backup: ' + (lb ? fmtDate(lb, { month: 'long', day: 'numeric', year: 'numeric' }) : 'never') + '</div><div class="row"><button class="btn grow" data-act="export">Export JSON</button><button class="btn ghost grow" data-act="importpick">Import JSON</button></div><input type="file" id="imp" accept="application/json,.json" hidden><p class="err" id="imperr"></p><hr><button class="btn danger block" data-act="reset">Reset all data</button>');
  h += foldCard('Install on your phone', '<div class="small"><b>Android (Chrome):</b> open the site, tap the \u22ee menu, then Install app or Add to Home screen.<br><br><b>iPhone (Safari):</b> open the site in Safari, tap Share, then Add to Home Screen.<br><br>After the first load the app works offline.</div>');
  return h;
}
function schRow(i) {
  const amt = i.kind === 'money' ? (i.flow === 'income' ? '+' : i.flow === 'expense' ? '\u2212' : '\u2192') + P(i.amount) : '';
  return '<div class="li"><i class="dot ' + (i.kind === 'block' ? 't-' + i.type : i.flow === 'income' ? 't-income' : 't-expense') + '"></i><div class="grow ' + (i.enabled === false ? 'muted' : '') + '">' + esc(i.title) + '<div class="small muted">' + (i.kind === 'block' ? (i.start ? t12(i.start) + (i.end ? ' \u2013 ' + t12(i.end) : '') : C.BLOCK_TYPES[i.type]) : (i.when && i.when !== 'always' ? C.WHEN[i.when] : 'Always') + (i.enabled === false ? ' \u00b7 off' : '')) + '</div></div><div class="amt small">' + amt + '</div><button class="chip" data-act="itemedit" data-id="' + esc(i.id) + '" data-d="">Edit</button><button class="chip" data-act="itemtoggle" data-id="' + esc(i.id) + '">' + (i.enabled === false ? 'Turn on' : 'Off') + '</button></div>';
}

/* ---------- forms: builders ---------- */
function catOptions(type, sel) {
  const list = type === 'income' ? S.settings.incomeCats : S.settings.expenseCats;
  return opts(list, sel);
}
function linkOptions(date, type, cur) {
  if (type !== 'income' && type !== 'expense') return '';
  const items = C.resolveDay(S, date).filter(r => r.kind === 'money' && r.active && !r.computed && (!r.done || r.key === cur) && r.flow === type);
  return opts([['', 'None'], ['auto', 'Match automatically'], ...items.map(r => [r.key, r.title + ' (' + P(r.amount) + ')'])], cur || (cur === '' ? '' : 'auto'));
}
function txBuild(tx, pre) {
  return () => {
    const t = tx || Object.assign({ type: 'expense', date: C.todayStr(), time: C.nowTime(), amount: 0, desc: '', category: '', tag: '', goalId: S.settings.mainGoalId, planKey: '' }, pre || {});
    const type = t.type, isSav = type === 'savings_in' || type === 'savings_out', B = C.balances(S);
    const html = '<form data-form="tx" data-type="' + type + '"><input type="hidden" name="id" value="' + (tx ? tx.id : '') + '">' +
      '<div class="seg" id="tseg">' + [['expense', 'Expense'], ['income', 'Income'], ['savings_in', 'To savings'], ['savings_out', 'From savings']].map(a => '<button type="button" class="' + (type === a[0] ? 'on' : '') + '" data-act="txtype" data-v="' + a[0] + '">' + a[1] + '</button>').join('') + '</div><input type="hidden" name="type" value="' + type + '">' +
      '<label class="f">Amount<input name="amount" inputmode="decimal" placeholder="0" value="' + esc(toIn(t.amount)) + '" autocomplete="off"></label>' +
      '<label class="f">Description<input name="desc" value="' + esc(t.desc) + '" autocomplete="off"></label>' +
      '<div class="sv"' + (isSav ? '' : ' hidden') + '><label class="f">Goal<select name="goal">' + opts(S.goals.map(g => [g.id, g.name]), t.goalId) + '</select></label></div>' +
      '<div class="nsv"' + (isSav ? ' hidden' : '') + '><label class="f">Category<select name="category">' + catOptions(type === 'income' ? 'income' : 'expense', t.category) + '</select></label>' +
      '<div class="ex"' + (type === 'expense' ? '' : ' hidden') + '><label class="f">Spending tag<select name="tag">' + opts(C.TAGS, t.tag, 'No tag') + '</select></label></div>' +
      '<label class="f">Linked scheduled event<select name="link">' + (tx ? linkOptions(t.date, type, t.planKey || '') : linkOptions(t.date, type, 'auto')) + '</select></label></div>' +
      '<div class="grid2" style="margin:0"><label class="f">Date<input type="date" name="date" value="' + t.date + '"></label><label class="f">Time<input type="time" name="time" value="' + esc(t.time || '') + '"></label></div>' +
      '<div class="small muted" style="margin-bottom:10px">Available to spend: ' + P(B.available) + '</div>' + (tx && tx.type==='income' && !tx.allocatedAt && !S.transactions.some(x=>x.allocSource===tx.id) ? '<button type="button" class="btn ghost block" style="margin-bottom:10px" data-act="allocate" data-id="'+esc(tx.id)+'">Allocate this income</button>' : tx && tx.type==='income' && tx.allocatedAt ? '<p class="small muted">Already allocated to goals.</p>' : '') + '<p class="err"></p>' +
      '<div class="row"><button class="btn primary grow" type="submit">' + (tx ? 'Save changes' : 'Save') + '</button>' + (tx ? '<button type="button" class="btn danger" data-act="txdel" data-id="' + tx.id + '">Delete</button>' : '') + '</div></form>';
    return { title: tx ? 'Edit transaction' : 'New transaction', html };
  };
}
function itemBuild(o) {
  return () => {
    const isNew = !o.id; let raw = null, r = null;
    if (!isNew) { raw = S.items.find(i => i.id === o.id) || null; r = o.date ? C.resolveDay(S, o.date).find(x => x.srcId === o.id) : raw; if (!r) r = raw; }
    const v = r || { kind: 'money', flow: 'expense', title: '', amount: 0, category: 'Miscellaneous', essential: false, when: 'always', tag: '', type: 'other', start: '', end: '' };
    const kind = v.kind, d = o.date || C.todayStr(), recurring = !!(raw && !raw.date), scope = !isNew && recurring && !!o.date, virtual = !isNew && !raw;
    const allCats = [['', '\u2014'], ...S.settings.incomeCats.map(c => [c, 'Income: ' + c]), ...S.settings.expenseCats.map(c => [c, 'Expense: ' + c])].slice(1);
    const html = '<form data-form="item" data-kind="' + kind + '"><input type="hidden" name="isnew" value="' + (isNew ? 1 : 0) + '"><input type="hidden" name="id" value="' + esc(o.id || '') + '"><input type="hidden" name="date" value="' + d + '">' +
      (isNew ? '<label class="f">Type<select name="kind" data-act-change="kind"><option value="block">Schedule (class, live, church)</option><option value="money">Income or expense</option></select></label>' : '<input type="hidden" name="kind" value="' + kind + '">') +
      '<label class="f">Title<input name="title" value="' + esc(v.title) + '" autocomplete="off"></label>' +
      '<div class="k-block"><label class="f">Kind<select name="type">' + opts(Object.entries(C.BLOCK_TYPES), v.type) + '</select></label><div class="grid2" style="margin:0"><label class="f">Starts<input type="time" name="start" value="' + esc(v.start || '') + '"></label><label class="f">Ends<input type="time" name="end" value="' + esc(v.end || '') + '"></label></div></div>' +
      '<div class="k-money"><div class="grid2" style="margin:0"><label class="f">Flow<select name="flow"' + (v.flow === 'savings' ? ' disabled' : '') + '>' + opts([['expense', 'Expense'], ['income', 'Income']].concat(v.flow === 'savings' ? [['savings', 'Savings transfer']] : []), v.flow) + '</select></label><label class="f">Amount<input name="amount" inputmode="decimal" value="' + esc(toIn(v.amount)) + '" placeholder="0" autocomplete="off"></label></div>' +
      (v.flow === 'savings' ? '' : '<label class="f">Category<select name="category">' + '<optgroup label="Income">' + opts(S.settings.incomeCats, v.category) + '</optgroup><optgroup label="Expense">' + opts(S.settings.expenseCats, v.category) + '</optgroup></select></label>') +
      '<label class="ck"><input type="checkbox" name="essential"' + (v.essential ? ' checked' : '') + '>Essential (reserve this money before budgeting)</label>' +
      '<label class="f">Spending tag<select name="tag">' + opts(C.TAGS, v.tag, 'No tag') + '</select></label>' +
      '<details><summary>Condition</summary><label class="f">Applies<select name="when">' + opts(Object.entries(C.WHEN), v.when || 'always') + '</select></label></details></div>' +
      (isNew ? '<div class="seg"><button type="button" class="on" data-act="rep" data-v="once">One time</button><button type="button" data-act="rep" data-v="weekly">Weekly</button></div><input type="hidden" name="repeat" value="once"><div class="days" id="wdays" hidden>' + WD.map((n, i) => '<label><input type="checkbox" name="wd" value="' + i + '"' + (i === C.dow(d) ? ' checked' : '') + '>' + n + '</label>').join('') + '</div>' : '') +
      (scope ? '<div class="note"><label class="ck" style="margin:0 0 8px"><input type="radio" name="scope" value="occ" checked>Only ' + dayLabel(d) + '</label><label class="ck" style="margin:0"><input type="radio" name="scope" value="series">Entire series</label></div>' : '<input type="hidden" name="scope" value="' + (virtual ? 'occ' : 'series') + '">') +
      '<p class="err"></p><div class="row"><button class="btn primary grow" type="submit">Save</button>' + (!isNew && raw ? '<button type="button" class="btn danger" data-act="itemdel" data-id="' + esc(o.id) + '">Delete</button>' : '') + '</div></form>';
    return { title: isNew ? 'Add event' : 'Edit event', html };
  };
}
function goalBuild(id) {
  return () => {
    const g = S.goals.find(x => x.id === id) || { name: '', target: 0, deadline: '', priority: 2 };
    return { title: id ? 'Edit goal' : 'New goal', html: '<form data-form="goal"><input type="hidden" name="id" value="' + esc(id || '') + '"><label class="f">Name<input name="name" value="' + esc(g.name) + '"></label><label class="f">Target amount (optional)<input name="target" inputmode="decimal" value="' + esc(toIn(g.target)) + '"></label><label class="f">Deadline (optional)<input type="date" name="deadline" value="' + esc(g.deadline || '') + '"></label><label class="f">Priority<select name="pri">' + opts([[1, 'High'], [2, 'Medium'], [3, 'Low']], g.priority || 2) + '</select></label><p class="err"></p><div class="row"><button class="btn primary grow" type="submit">Save</button>' + (id ? '<button type="button" class="btn danger" data-act="goaldel" data-id="' + id + '">Delete</button>' : '') + '</div></form>' };
  };
}

function dailyCard(D){
  const rows=D.rows.filter(r=>r.key==='phone'||r.key==='emergency'||r.pct>0||r.credit>0||r.due>0);
  let h='<section class="card daily-card"><div class="card-h"><h3>What to save today</h3><button class="text-link" data-act="dailysettings">Adjust split</button></div>'+
    '<div class="daily-sub small muted">'+(D.valid?'After essentials, tithes and existing protected funds.':'Set your next funding date to get reliable amounts.')+'</div>'+
    '<div class="daily-rows">'+rows.map(r=>'<div class="daily-row"><div class="daily-goal-icon '+r.key+'">'+(r.key==='phone'?'✦':r.key==='emergency'?'♡':'•')+'</div><div class="grow"><strong>'+esc(r.goal.name)+'</strong>'+
    (r.credit>0?'<div class="small muted">'+P(r.credit)+' already saved today</div>':'')+
    (r.due>0?'<div class="small muted">'+P(r.due)+' separately planned in Calendar</div>':'')+
    '</div><div class="daily-suggested"><b>'+P(r.amount)+'</b><span>save now</span></div></div>').join('')+'</div>';
  if(D.valid){
    if(D.total>0)h+='<button class="btn primary block" data-act="dailysave">Set aside '+P(D.total)+' now</button><p class="tiny muted" style="margin:7px 0 0">Records transfers to your protected funds inside Level Up.</p>';
    else h+='<div class="daily-state">'+(D.freeToday===0?'No extra money available for savings today. Essentials come first.':D.rows.some(r=>r.credit>0)?'Today’s suggested savings are already covered.':'No additional savings recommended with your current split.')+'</div>';
    if(D.pace!==null&&D.pace>0)h+='<div class="daily-pace small muted">iPhone deadline pace: '+P(D.pace)+'/day'+(D.paceGap>0?' · '+P(D.paceGap)+' below pace today. Save what you can.':' · covered today.')+'</div>';
  }else h+='<button class="btn primary block" data-act="funding">Set next allowance / payday</button>';
  return h+'</section>';
}
function dailySettingsBuild(){
  const r=C.dailyRules(S),g=C.allocationGoals(S),exclude=Object.values(g).map(x=>x.id);
  const others=S.goals.filter(x=>!exclude.includes(x.id));
  const field=(k,label,val)=>'<label class="alloc-pct"><span>'+esc(label)+'</span><div class="pct-input"><input type="number" min="0" max="100" step="0.01" inputmode="decimal" name="'+k+'" value="'+esc(val)+'"><span>%</span></div></label>';
  return '<form data-form="dailyrules"><p class="small muted">These are percentages of your daily unreserved money, not your entire balance. We subtract essentials and tithes first, then credit money already saved today. Anything not assigned stays available for spending.</p>'+
    field('phone',g.phone.name,r.phone)+field('emergency',g.emergency.name,r.emergency)+field('kit',g.kit.name,r.kit)+
    (others.length?'<label class="f" style="margin-top:12px">Optional additional goal<select name="extraId">'+opts(others.map(x=>[x.id,x.name]),r.extraId,'None')+'</select></label>'+field('extraPct','Additional goal',r.extraPct):'')+
    '<p class="err"></p><button class="btn primary block" type="submit">Save daily split</button></form>';
}

/* ---------- payday allocator ---------- */
function paydayOptions(fd) {
  const num=k=>{const t=String(fd.get(k)??'').trim();return t===''?0:Number(t);};
  const raw=String(fd.get('business')||'').trim();
  return {business:raw?C.parseMoney(raw):0,rates:{phone:num('phone'),emergency:num('emergency'),kit:num('kit')},extraId:fd.get('extraId')||'',extraPct:num('extraPct')};
}
function paydayPreview(tx, options) {
  const A=C.allocPlan(S,tx,options,C.todayStr());
  if(A.error)return '<div class="compact-warnings">'+esc(A.error)+'</div>';
  const amountRow=(label,val,cls='')=>'<div class="alloc-row"><span>'+esc(label)+'</span><strong class="'+cls+'">'+P(val)+'</strong></div>';
  let h='<div class="alloc-breakdown">'+amountRow('Income received',tx.amount)+amountRow('Tithes (already set aside)',A.tithe)+
    (A.obligations?amountRow('Current reserves for essentials / buffer',A.obligations):'')+
    amountRow('Amount used for percentage split',A.base)+'<hr>'+
    A.rows.map(r=>r.amount||r.key==='phone'||r.key==='emergency'||r.key==='kit'?amountRow(r.goal.name,r.amount,'pos'):'').join('')+
    '</div><div class="alloc-results"><div><span>Set aside now</span><b>'+P(A.total)+'</b></div><div><span>Income not transferred</span><b>'+P(A.spending)+'</b></div></div>'+
    '<div class="alloc-safe"><span>Daily budget before daily savings</span><strong>'+P(A.dailyAfter)+'</strong></div>';
  if (A.required!==null) h+='<div class="small muted" style="margin:8px 0">iPhone target after this transfer: '+P(A.required)+'/month needed.</div>';
  if(A.redirected>0)h+='<div class="small muted">Commuter kit is funded or capped; '+P(A.redirected)+' was redirected toward iPhone (up to its target).</div>';
  if(A.net>A.cap)h+='<div class="compact-warnings" style="margin-top:8px">Some of this income is already needed for spending or protected obligations. Suggestions use only '+P(A.cap)+' of unreserved cash.</div>';
  if(A.fundingMissing)h+='<div class="small muted" style="margin:8px 0">Set your next funding date for a more reliable essential-expense estimate.</div>';
  return h;
}
function paydayBuild(id) {
  return ()=>{
    const t=S.transactions.find(x=>x.id===id&&x.type==='income');
    if(!t)return {title:'Payday allocator',html:empty('This income no longer exists.')};
    if(t.allocatedAt||S.transactions.some(x=>x.allocSource===id))return {title:'Payday allocator',html:empty('Already allocated. Edit the individual savings transfers in Activity if needed.')};
    const profile=C.allocProfile(t), r=C.allocRates(S,profile), g=C.allocationGoals(S), excluded=Object.values(g).map(x=>x.id);
    const pctField=(key,label,value)=>'<label class="alloc-pct"><span>'+esc(label)+'</span><div class="pct-input"><input type="number" name="'+key+'" inputmode="decimal" min="0" max="100" step="0.01" value="'+esc(value)+'" aria-label="'+esc(label)+' percentage"><span>%</span></div></label>';
    const extraGoals=S.goals.filter(x=>!excluded.includes(x.id));
    const h='<div class="payday-top"><div class="small muted">'+esc(t.desc||t.category)+' · '+dayLabel(t.date)+'</div><div class="payday-big">'+P(t.amount)+'</div><div class="small">Income recorded · no extra income will be added</div></div>'+
      '<form data-form="allocate" data-income="'+esc(id)+'"><input type="hidden" name="id" value="'+esc(id)+'">'+
      '<label class="f">Allocation preset<select name="profile">'+opts(Object.entries(C.ALLOC_PROFILES),profile)+'</select></label>'+
      '<label class="f">La Galeria capital (optional)<input name="business" inputmode="decimal" placeholder="0" value=""></label>'+
      '<div class="small muted" style="margin:0 0 10px">Percentages use unreserved money after tithes, capital and essentials. Suggestions are rounded to whole pesos when practical.</div>'+
      pctField('phone',g.phone.name,r.phone)+pctField('emergency',g.emergency.name,r.emergency)+pctField('kit',g.kit.name,r.kit)+
      (extraGoals.length?'<details class="alloc-extra"><summary>Allocate to another goal</summary><label class="f">Goal<select name="extraId">'+opts(extraGoals.map(x=>[x.id,x.name]),'','Choose a goal')+'</select></label>'+pctField('extraPct','Additional goal',0)+'</details>':'')+
      '<div id="alloc-preview" class="alloc-preview">'+paydayPreview(t,{rates:r,business:0,extraId:'',extraPct:0})+'</div>'+
      '<p class="err"></p><button class="btn primary block" type="submit">Confirm allocation</button><button type="button" class="btn ghost block" style="margin-top:8px" data-act="close">Not now</button>'+
      '<div class="small muted" style="margin-top:8px">Income not transferred may include money already spent or reserved. If you already saved from this income manually, skip it. Tithes were reserved when income was recorded.</div></form>';
    return {title:'Allocate this income',html:h,live:false};
  };
}
function paydayList() {
  const all=S.transactions.filter(t=>t.type==='income'&&t.date<=C.todayStr()).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const list=all.filter(t=>!t.allocatedAt&&!S.transactions.some(x=>x.allocSource===t.id));
  return {title:'Payday allocator',html:'<p class="small muted">Choose a recorded income to split into goals. The app never adds income twice.</p>'+
    (list.length?list.slice(0,60).map(t=>'<div class="li"><div class="grow">'+esc(t.desc||t.category)+'<div class="small muted">'+dayLabel(t.date)+' · '+P(t.amount)+'</div></div><button class="chip pri" data-act="allocate" data-id="'+esc(t.id)+'">Allocate</button></div>').join(''):empty('No unallocated income. Record new income first.'))+
    '<button class="btn ghost block" style="margin-top:12px" data-act="newtx" data-t="income">+ Record new income</button>'};
}
function showPayday(id) {
  // Keep a calendar day as the return view when recording planned income.
  const prev=ui.sheet&&!$('#sheet').hidden&&ui.live?ui.sheet:null;
  openSheet(paydayBuild(id),prev);
}
function paydaySettings() {
  const fields=Object.keys(C.ALLOC_PROFILES).map(p=>{
    const r=C.allocRates(S,p);
    return '<h3 style="margin:14px 0 8px">'+esc(C.ALLOC_PROFILES[p])+'</h3>'+
      ['phone','emergency','kit'].map((k,i)=>'<label class="alloc-pct"><span>'+['iPhone','Emergency fund','Commuter kit'][i]+'</span><div class="pct-input"><input type="number" inputmode="decimal" min="0" max="100" step="0.01" name="'+p+'-'+k+'" value="'+esc(r[k])+'" aria-label="'+esc(C.ALLOC_PROFILES[p]+' '+k)+'"><span>%</span></div></label>').join('');
  }).join('');
  return '<form data-form="allocrules"><p class="small muted">These percentages are suggestions for the amount remaining after tithes, capital and essential obligations. Unassigned money stays available.</p>'+fields+
    '<label class="ck" style="margin-top:15px"><input type="checkbox" name="kitdone"'+(S.settings.allocKitDone?' checked':'')+'>My commuter kit is already complete — redirect its suggested savings to iPhone</label><p class="err"></p><button class="btn primary block" type="submit">Save allocation defaults</button></form>';
}

/* ---------- form handlers ---------- */
function recordTx(tx, label) {
  const err = C.checkTxs(S, S.transactions.concat([tx]), tx); if (err) return err;
  S.transactions.push(tx); save();
  toast(label, () => { if(S.transactions.some(t=>t.allocSource===tx.id)){toast('Undo or delete the linked savings transfers first.');return;} S.transactions = S.transactions.filter(t => t.id !== tx.id); save(); });
  if(tx.type==='income') showPayday(tx.id);
  return null;
}
const forms = {
  dailyrules(fd){
    const r={phone:Number(fd.get('phone')||0),emergency:Number(fd.get('emergency')||0),kit:Number(fd.get('kit')||0),extraId:fd.get('extraId')||'',extraPct:Number(fd.get('extraPct')||0)};
    const v=[r.phone,r.emergency,r.kit,r.extraPct];
    if(v.some(x=>!Number.isFinite(x)||x<0||x>100)||v.reduce((a,b)=>a+b,0)>100.000001)return 'Percentages must total 100% or less.';
    if(r.extraPct>0&&!r.extraId)return 'Choose a goal for the additional savings, or set it to zero.';
    S.settings.dailyRules=r;if(ui.sheet&&!$('#sheet').hidden)closeSheet();save();toast('Daily savings split updated.');
  },
  allocate(fd) {
    const id=fd.get('id'), tx=S.transactions.find(t=>t.id===id), A=C.allocPlan(S,tx,paydayOptions(fd),C.todayStr());
    if(A.error)return A.error;
    const positive=A.rows.filter(r=>r.amount>0);
    const newGoals=positive.filter(r=>!S.goals.some(g=>g.id===r.goal.id)).map(r=>r.goal);
    const added=positive.map(r=>C.makeTx(S,{type:'savings_in',amount:r.amount,goalId:r.goal.id,allocSource:id,desc:'Payday allocation · '+(tx.desc||tx.category)}));
    const next=S.transactions.concat(added);
    const e=C.checkTxs(S,next,added[0]);if(e)return e;
    S.goals.push(...newGoals); S.transactions=next; tx.allocatedAt=new Date().toISOString();
    closeSheet();save();
    toast('Allocated '+P(A.total),()=>{const ids=new Set(added.map(t=>t.id)); const next=S.transactions.filter(t=>!ids.has(t.id)); const e=C.checkTxs(S,next,null);if(e){toast(e);return;}S.transactions=next;const original=S.transactions.find(t=>t.id===id);if(original)delete original.allocatedAt;save();}); 
  },
  allocrules(fd) {
    const rules={};
    for(const p of Object.keys(C.ALLOC_PROFILES)){
      const r={};for(const k of ['phone','emergency','kit'])r[k]=Number(fd.get(p+'-'+k)||0);
      if(Object.values(r).some(v=>!Number.isFinite(v)||v<0||v>100)||Object.values(r).reduce((a,b)=>a+b,0)>100.000001)return 'Each preset must total 100% or less.';
      rules[p]=r;
    }
    S.settings.allocRates=rules;S.settings.allocKitDone=!!fd.get('kitdone');save();toast('Allocation defaults saved.');
  },
  quick(fd, f) {
    const text = String(fd.get('q') || '').trim(), now = Date.now();
    if (ui.lock || (ui.lastQ && ui.lastQ.t === text && now - ui.lastQ.at < 2500)) return;
    const p = C.quickParse(S, text); if (p.error) { toast(p.error); return; }
    ui.lock = true; setTimeout(() => { ui.lock = false; }, 600);
    const tx = C.makeTx(S, { type: p.type, amount: p.amount, desc: p.desc, orig: text, category: p.category, tag: p.tag });
    C.autoLink(S, tx);
    ui.lastQ = { t: text, at: now };
    const e = recordTx(tx, (p.type === 'income' ? 'Income ' : '') + P(p.amount) + ' \u00b7 ' + p.category);
    if (e) toast(e);
    const q = $('#qi'); if (q) { q.value = ''; if(p.type!=='income')q.focus(); }
  },
  tx(fd, f) {
    const id = fd.get('id'), type = fd.get('type'), amount = C.parseMoney(fd.get('amount')), date = fd.get('date'), time = fd.get('time') || '12:00';
    if (!(amount > 0)) return 'Enter an amount above zero.';
    if (!C.DATE_RE.test(date || '')) return 'Pick a valid date.';
    const sav = type === 'savings_in' || type === 'savings_out';
    const old = id ? S.transactions.find(t => t.id === id) : null;
    const tx = old ? Object.assign({}, old) : C.makeTx(S, {});
    const cat = sav ? '' : fd.get('category');
    if (!sav && !cat) return 'Choose a category.';
    if(old && old.type==='income' && S.transactions.some(t=>t.allocSource===id) && (type!==old.type||amount!==old.amount||cat!==old.category)) return 'Delete the linked payday savings transfers before changing this income amount, type or category.';
    if(old && old.type==='income' && (type!==old.type||amount!==old.amount||cat!==old.category)) delete tx.allocatedAt;
    Object.assign(tx, { type, amount, date, time, desc: String(fd.get('desc') || '').trim(), category: cat, tag: type === 'expense' ? (fd.get('tag') || '') : '', goalId: sav ? fd.get('goal') : '' });
    if (!tx.desc) tx.desc = sav ? (type === 'savings_in' ? 'Deposit' : 'Withdrawal') : cat;
    if (sav) { tx.planKey = ''; tx.planAmt = 0; tx.planEss = false; }
    else {
      const l = fd.get('link');
      if (l === 'auto') { tx.planKey = ''; tx.planAmt = 0; tx.planEss = false; C.autoLink(S, tx); }
      else if (!l) { tx.planKey = ''; tx.planAmt = 0; tx.planEss = false; }
      else if (!old || l !== old.planKey) { C.linkTx(S, tx, l); }
      else tx.planEss = !!(old.planEss && type === 'expense');
    }
    const next = old ? S.transactions.map(t => t.id === id ? tx : t) : S.transactions.concat([tx]);
    const err = C.checkTxs(S, next, tx); if (err) return err;
    S.transactions = next; closeSheet(); save(); toast(old ? 'Transaction updated' : 'Saved ' + P(amount)); if(!old && tx.type==='income')showPayday(tx.id);
  },
  item(fd) {
    const isNew = fd.get('isnew') === '1', id = fd.get('id'), date = fd.get('date'), kind = fd.get('kind'), title = String(fd.get('title') || '').trim();
    if (!title) return 'Give it a title.';
    const fields = { title };
    if (kind === 'block') Object.assign(fields, { type: fd.get('type'), start: fd.get('start') || '', end: fd.get('end') || '' });
    else {
      const amount = C.parseMoney(fd.get('amount')); if (!(amount > 0)) return 'Enter an amount above zero.';
      Object.assign(fields, { amount, essential: !!fd.get('essential'), tag: fd.get('tag') || '' });
      const flow = fd.get('flow'), cat = fd.get('category');
      if (flow !== null && cat !== null) {
        if (flow === 'income' && !S.settings.incomeCats.includes(cat)) return 'Pick an income category for income.';
        if (flow === 'expense' && !S.settings.expenseCats.includes(cat)) return 'Pick an expense category for an expense.';
        fields.category = cat;
      }
      if (flow) fields.flow = flow;
      fields.when = fd.get('when') || 'always';
      if (fields.flow === 'income') fields.work = S.settings.workCats.includes(fields.category);
    }
    if (isNew) {
      const it = Object.assign({ id: C.uid(), kind, enabled: true }, fields);
      if (kind === 'money') { it.flow = it.flow || 'expense'; it.ref = ''; }
      if (fd.get('repeat') === 'weekly') { it.weekdays = fd.getAll('wd').map(Number); if (!it.weekdays.length) return 'Pick at least one day.'; } else it.date = date;
      S.items.push(it);
    } else {
      const raw = S.items.find(i => i.id === id), scope = fd.get('scope');
      if (raw && (raw.date || scope === 'series')) Object.assign(raw, fields);
      else { S.overrides[date] = S.overrides[date] || {}; const keep = fields; delete keep.flow; delete keep.when; S.overrides[date][id] = Object.assign({}, S.overrides[date][id], keep); }
    }
    closeSheet(); save(); toast('Saved');
  },
  goal(fd) {
    const id = fd.get('id'), name = String(fd.get('name') || '').trim(); if (!name) return 'Give the goal a name.';
    const t = String(fd.get('target') || '').trim(), target = t ? C.parseMoney(t) : 0; if (isNaN(target)) return 'Target must be a number.';
    const dl = fd.get('deadline') || ''; const g = id ? S.goals.find(x => x.id === id) : { id: 'g-' + C.uid(), name: '', target: 0 };
    Object.assign(g, { name, target, deadline: dl, priority: +fd.get('pri') }); if (!id) S.goals.push(g);
    closeSheet(); save();
  },
  goalmove(fd) {
    const id = fd.get('id'), dir = fd.get('dir'), amt = C.parseMoney(fd.get('amount')); if (!(amt > 0)) return 'Enter an amount above zero.';
    const tx = C.makeTx(S, { type: dir === 'in' ? 'savings_in' : 'savings_out', amount: amt, goalId: id, desc: dir === 'in' ? 'Deposit' : 'Withdrawal' });
    const err = C.checkTxs(S, S.transactions.concat([tx]), tx); if (err) return err;
    S.transactions.push(tx); closeSheet(); save(); toast((dir === 'in' ? 'Saved ' : 'Withdrew ') + P(amt), () => { S.transactions = S.transactions.filter(t => t.id !== tx.id); save(); });
  },
  commute(fd) {
    const date = fd.get('date'), alt = C.parseMoney(fd.get('alt')), fare = fd.get('fare') === '' ? 0 : C.parseMoney(fd.get('fare'));
    if (!C.DATE_RE.test(date || '')) return 'Pick a valid date.'; if (isNaN(alt) || isNaN(fare)) return 'Enter both fares as numbers.'; if (alt < fare) return 'The alternative fare should be at least the commute fare.';
    const c = { id: C.uid(), date, alt, fare, avoided: alt - fare, txId: '', created: false };
    if (fd.get('rec') && fare > 0) {
      let tx = S.transactions.find(t => t.type === 'expense' && t.date === date && t.category === 'Transportation' && t.amount === fare && !t.commuteId);
      if (tx) tx.commuteId = c.id;
      else { tx = C.makeTx(S, { type: 'expense', amount: fare, date, time: date === C.todayStr() ? C.nowTime() : '12:00', desc: 'Commute', category: 'Transportation', commuteId: c.id }); C.autoLink(S, tx); S.transactions.push(tx); c.created = true; }
      c.txId = tx.id;
    }
    S.commutes.push(c); closeSheet(); save(); toast('Commute logged. ' + P(c.avoided) + ' avoided.');
  },
  commutexfer(fd) {
    const amt = C.parseMoney(fd.get('amount')); if (!(amt > 0)) return 'Enter an amount above zero.';
    const tx = C.makeTx(S, { type: 'savings_in', amount: amt, goalId: S.settings.mainGoalId, desc: 'Commute challenge transfer', src: 'commute' });
    const err = C.checkTxs(S, S.transactions.concat([tx]), tx); if (err) return err;
    S.transactions.push(tx); closeSheet(); save(); toast('Transferred ' + P(amt));
  },
  bazaar(fd) {
    const start = fd.get('start'), days = Math.max(1, Math.min(14, +fd.get('days') || 5)); if (!C.DATE_RE.test(start || '')) return 'Pick a start date.';
    let d = start, n = 0, guard = 0; const add = [];
    while (n < days && guard++ < 40) { const w = C.dow(d); if (w !== 0 && w !== 6) { add.push(d); n++; } d = C.addDays(d, 1); }
    add.forEach(x => { if (!S.bazaar.includes(x)) S.bazaar.push(x); }); S.bazaar.sort(); save(); ui.sheet = bazaarBuild; renderSheet();
  },
  paytithe(fd) {
    const amount = C.parseMoney(fd.get('amount')), owed = C.tithesOwed(S), B = C.balances(S);
    if (!(amount > 0) || amount > owed) return 'Enter an amount up to ' + P(owed) + '.';
    if (amount > B.total - B.protectedSavings) return 'There is not enough cash outside your savings goals to pay this amount.';
    const tx = C.makeTx(S, {type:'expense', amount, category:'Tithes', desc:'Tithes paid', tag:'essential'});
    closeSheet(); return recordTx(tx, 'Tithes paid: ' + P(amount));
  },
  funding(fd) {
    const d = fd.get('fd') || '';
    if (!C.DATE_RE.test(d) || d <= C.todayStr()) return 'Choose a date after today.';
    S.settings.fundingDate = d; closeSheet(); save(); toast('Budget period updated');
  },
  setavail(fd, f) {
    const v = C.parseMoney(fd.get('v')); if (isNaN(v)) return 'Enter the amount you have available right now.';
    const B = C.balances(S); S.settings.startBalance += v - B.available; save(); toast('Available money set to ' + P(v));
  },
  budget(fd) {
    const start = fd.get('start'); if (start && !C.DATE_RE.test(start)) return 'Choose a valid schedule start date.';
    const fdt = fd.get('fd') || ''; if (fdt && fdt <= C.todayStr()) return 'The funding date must be after today.';
    const sb = moneyIn(fd.get('sb'), true), mr = fd.get('mr') ? C.parseMoney(fd.get('mr')) : 0, buf = fd.get('buf') ? C.parseMoney(fd.get('buf')) : 0, tp = parseFloat(fd.get('tp'));
    if (isNaN(sb) && fd.get('sb')) return 'Starting balance must be a number.'; if (isNaN(mr) || isNaN(buf)) return 'Reserve and buffer must be numbers.'; if (isNaN(tp) || tp < 0 || tp > 100) return 'Tithe must be between 0 and 100.';
    if (start) S.meta.start = start;
    Object.assign(S.settings, { fundingDate: fdt, startBalance: isNaN(sb) ? 0 : sb, manualReserve: mr, buffer: buf, autoReserve: !!fd.get('ar'), tithePct: tp, titheExcludedCats: S.settings.incomeCats.filter(c => !fd.getAll('tc').includes(c)), mainGoalId: fd.get('mg') }); save(); toast('Budget settings saved');
  },
  defaults(fd) {
    const out = {}; for (const k of Object.keys(S.settings.refs)) { const v = fd.get(k) === '' ? 0 : C.parseMoney(fd.get(k)); if (isNaN(v)) return 'Every amount must be a number.'; out[k] = v; }
    Object.assign(S.settings.refs, out); S.items.forEach(i => { if (i.ref && out[i.ref] != null) i.amount = out[i.ref]; }); save(); toast('Defaults saved');
  },
  cats(fd) {
    const list = s => [...new Set(String(s).split(',').map(x => x.trim()).filter(Boolean))];
    const ic = list(fd.get('ic')), ec = list(fd.get('ec')); if (!ic.length || !ec.length) return 'Each category list needs at least one entry.';
    ['Tithes', 'Miscellaneous'].forEach(x => { if (!ec.includes(x)) ec.push(x); });
    const presets = []; for (const line of String(fd.get('pr')).split('\n').map(x => x.trim()).filter(Boolean)) { const p = line.split('|').map(x => x.trim()); const a = C.parseMoney(p[1]); if (p.length < 3 || !(a > 0) || !ec.includes(p[2])) return 'Preset "' + line + '" needs: Label | amount | an expense category.'; presets.push({ label: p[0], amount: a, category: p[2] }); }
    const kw = {}; for (const line of String(fd.get('kw')).split('\n').map(x => x.trim()).filter(Boolean)) { const i = line.indexOf(':'); if (i < 1) return 'Keyword line "' + line + '" needs: Category: word, word'; const c = line.slice(0, i).trim(); if (!ec.includes(c)) return '"' + c + '" is not an expense category.'; kw[c] = list(line.slice(i + 1)).map(x => x.toLowerCase()); }
    Object.assign(S.settings, { incomeCats: ic, expenseCats: ec, presets, keywords: kw }); save(); toast('Saved');
  }
};

/* ---------- bazaar manager ---------- */
function bazaarBuild() {
  const td = C.todayStr(), up = S.bazaar.filter(d => d >= C.addDays(td, -35));
  return { title: 'Bazaar dates', live: true, html: '<div class="note">Bazaar pay is ' + P(S.settings.refs.bazaarRate) + ' per working day. Transport is reimbursed and meals are provided. TikTok live is turned off on bazaar days. School is not cancelled automatically, so cancel it or adjust allowances on those days if needed.</div>' +
    '<form data-form="bazaar"><div class="grid2" style="margin:0"><label class="f">First day<input type="date" name="start" value="' + (ui.sel || td) + '"></label><label class="f">Working days<input name="days" inputmode="numeric" value="5"></label></div><p class="err"></p><button class="btn primary block" type="submit">Add working days (skips weekends)</button></form><h3 style="margin-top:18px">Scheduled</h3>' +
    (up.length ? up.map(d => '<div class="li"><div class="grow">' + fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + '</div><input type="date" style="width:150px;min-height:40px" data-bzmove="' + d + '" value="' + d + '" aria-label="Move to"><button class="chip" data-act="bzdel" data-d="' + d + '">Remove</button></div>').join('') : empty('No bazaar dates set. Add a five-day period above.')) };
}

/* ---------- actions ---------- */
function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'level-up', version: 1, exported: new Date().toISOString(), data: JSON.parse(JSON.stringify(S, (k, v) => k.startsWith('__') ? undefined : v)) }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'levelup-backup-' + C.todayStr() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  S.meta.lastBackup = C.todayStr(); save(); toast('Backup exported');
}
function act(a, d, el) {
  switch (a) {
    case 'dailysettings': openSheet(()=>({title:'Daily savings split',html:dailySettingsBuild()}));break;
    case 'dailysave': {
      const D=C.dailyPlan(S,C.todayStr()), rows=D.rows.filter(r=>r.amount>0);
      if(!D.valid||!rows.length){toast('No additional savings to set aside today.');break;}
      const added=rows.map(r=>C.makeTx(S,{type:'savings_in',amount:r.amount,goalId:r.goal.id,src:'daily-plan',desc:'Daily savings · '+r.goal.name}));
      const next=S.transactions.concat(added), err=C.checkTxs(S,next,added[0]);if(err){toast(err);break;}
      const fresh=rows.filter(r=>!S.goals.some(g=>g.id===r.goal.id)).map(r=>r.goal);
      S.goals.push(...fresh);S.transactions=next;save();
      toast('Saved '+P(D.total),()=>{const ids=new Set(added.map(t=>t.id)),next=S.transactions.filter(t=>!ids.has(t.id));const err=C.checkTxs(S,next,null);if(err){toast(err);return;}S.transactions=next;save();});break;
    }
    case 'payday': openSheet(paydayList); break;
    case 'allocate': showPayday(d.id); break;
    case 'paytithe': {
      const T = C.titheSummary(S);
      if (T.owed <= 0) break;
      openSheet(() => ({title:'Pay tithes', html:'<div class="tithe-total"><span class="small muted">Reserved and unpaid</span><h2>' + P(T.owed) + '</h2></div><p class="small muted">Record the amount you actually gave. This uses your existing tithe reserve, so your available money is not deducted twice.</p><form data-form="paytithe"><label class="f">Amount paid<input name="amount" inputmode="decimal" value="' + toIn(T.owed) + '"></label><p class="err"></p><button class="btn primary block" type="submit">Record payment</button></form><p class="small muted">Total set aside: ' + P(T.accrued) + ' · Paid: ' + P(T.paid) + '</p>'})); break;
    }
    case 'funding': openSheet(() => ({title:'Next allowance or payday',html:'<p class="small muted">We split your unreserved money across the days before this date.</p><form data-form="funding"><label class="f">Next funding date<input type="date" name="fd" min="' + C.addDays(C.todayStr(),1) + '" value="' + esc(S.settings.fundingDate) + '"></label><p class="err"></p><button class="btn primary block" type="submit">Update daily budget</button></form>'})); break;
    case 'nav': ui.route = d.r; render(); window.scrollTo(0, 0); break;
    case 'sub': if (d.go) ui.route = d.go; ui.sub[d.k] = d.v; render(); window.scrollTo(0, 0); break;
    case 'close': closeSheet(); break;
    case 'yes': { const f = ui.yes; ui.yes = null; ui.back = ui.afterYes; ui.afterYes = null; if (f) f(); closeSheet(); break; }
    case 'undo': { const u = ui.undo; ui.undo = null; $('#toast').hidden = true; if (u) u(); break; }
    case 'preset': { const p = S.settings.presets[+d.i]; if (!p || ui.lock) break; ui.lock = true; setTimeout(() => { ui.lock = false; }, 700); const tx = C.makeTx(S, { type: 'expense', amount: p.amount, desc: p.label, category: p.category }); C.autoLink(S, tx); const e = recordTx(tx, p.label + ' ' + P(p.amount)); if (e) toast(e); break; }
    case 'newtx': { const pre = { type: d.t }; if (d.d) pre.date = d.d; if (d.amt) pre.amount = +d.amt; openSheet(txBuild(null, pre), ui.sheet && !$('#sheet').hidden && ui.live ? ui.sheet : null); break; }
    case 'txedit': { const t = S.transactions.find(x => x.id === d.id); if (t) openSheet(txBuild(t), ui.sheet && !$('#sheet').hidden && ui.live ? ui.sheet : null); break; }
    case 'txdel': { const after = ui.back, id = d.id; if(S.transactions.some(t=>t.allocSource===id)){toast('Delete the linked payday transfers first.');break;} const next = S.transactions.filter(t => t.id !== id); const err = C.checkTxs(S, next, null); if (err) { toast(err); break; }
      confirmBox('Delete this transaction? Balances and summaries will be recalculated.', 'Delete', () => { S.commutes.forEach(c => { if (c.txId === id) c.txId = ''; }); const old=S.transactions.find(t=>t.id===id); S.transactions = S.transactions.filter(t => t.id !== id); if(old&&old.allocSource&&!S.transactions.some(t=>t.allocSource===old.allocSource)){const src=S.transactions.find(t=>t.id===old.allocSource);if(src)delete src.allocatedAt;} save(); toast('Deleted'); }, after); break; }
    case 'txtype': { const f = el.closest('form'), v = d.v; f.dataset.type = v; f.elements.type.value = v; f.querySelectorAll('#tseg button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
      const sav = v === 'savings_in' || v === 'savings_out'; f.querySelector('.sv').hidden = !sav; f.querySelector('.nsv').hidden = sav; f.querySelector('.ex').hidden = v !== 'expense';
      if (!sav) { f.elements.category.innerHTML = catOptions(v, ''); f.elements.link.innerHTML = linkOptions(f.elements.date.value, v, 'auto'); } break; }
    case 'more': ui.limit += 150; render(); break;
    case 'ftoggle': ui.fOpen = !ui.fOpen; render(); break;
    case 'fclear': ui.f = { q: '', type: '', cat: '', tag: '', from: '', to: '' }; render(); break;
    case 'anmode': ui.an = { mode: d.v, off: 0 }; render(); break;
    case 'annav': ui.an.off += +d.n; render(); break;
    case 'calmode': ui.calMode = d.v; render(); break;
    case 'calnav': ui.cal = C.addMonths(ui.cal, +d.n); render(); break;
    case 'caltoday': ui.cal = C.todayStr().slice(0, 7); ui.sel = C.todayStr(); render(); break;
    case 'day': ui.sel = d.d; if (ui.route === 'calendar') render(); openSheet(dayBuild(d.d)); break;
    case 'confirm': {
      const dt = d.key.split('@')[1], r = C.resolveDay(S, dt).find(x => x.key === d.key); if (!r || r.done || r.computed || !r.active) break;
      const tx = C.txFromPlan(S, r, C.nowTime()); const e = recordTx(tx, 'Recorded ' + r.title); if (e) toast(e); break; }
    case 'confirmall': {
      const L = C.resolveDay(S, d.d).filter(r => r.kind === 'money' && r.active && !r.done && !r.computed); const added = [];
      for (const r of L) { const tx = C.txFromPlan(S, r, C.nowTime()); const err = C.checkTxs(S, S.transactions.concat(added, [tx]), tx); if (err) { toast(err); break; } added.push(tx); }
      if (added.length) { S.transactions.push(...added); save(); toast('Recorded ' + added.length + ' planned items', () => { const ids = new Set(added.map(t => t.id)); if(S.transactions.some(t=>ids.has(t.allocSource))){toast('Undo or delete the linked savings transfers first.');return;} S.transactions = S.transactions.filter(t => !ids.has(t.id)); save(); }); const income=added.filter(t=>t.type==='income'); if(income.length===1)showPayday(income[0].id); else if(income.length>1)openSheet(paydayList, ui.sheet); } break; }
    case 'itemnew': openSheet(itemBuild({ date: d.d }), ui.sheet && !$('#sheet').hidden && ui.live ? ui.sheet : null); break;
    case 'itemedit': openSheet(itemBuild({ id: d.id, date: d.d || null }), ui.sheet && !$('#sheet').hidden && ui.live ? ui.sheet : null); break;
    case 'itemcancel': { S.overrides[d.d] = S.overrides[d.d] || {}; const o = S.overrides[d.d][d.id] = S.overrides[d.d][d.id] || {}; o.cancelled = !o.cancelled; if (!o.cancelled && Object.keys(o).length === 1) delete S.overrides[d.d][d.id]; save(); break; }
    case 'itemtoggle': { const it = S.items.find(i => i.id === d.id); if (it) { it.enabled = it.enabled === false; save(); } break; }
    case 'itemdel': { const after = ui.back, id = d.id, it = S.items.find(i => i.id === id); confirmBox(it && !it.date ? 'Delete this event for every occurrence? Recorded transactions are kept.' : 'Delete this event?', 'Delete', () => { S.items = S.items.filter(i => i.id !== id); for (const k in S.overrides) delete S.overrides[k][id]; save(); }, after); break; }
    case 'rep': { const f = el.closest('form'); f.elements.repeat.value = d.v; el.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); $('#wdays').hidden = d.v !== 'weekly'; break; }
    case 'bzday': { if (S.bazaar.includes(d.d)) S.bazaar = S.bazaar.filter(x => x !== d.d); else S.bazaar.push(d.d); S.bazaar.sort(); save(); break; }
    case 'bazaar': openSheet(bazaarBuild); break;
    case 'bzdel': S.bazaar = S.bazaar.filter(x => x !== d.d); save(); break;
    case 'goalnew': openSheet(goalBuild(null)); break;
    case 'goaledit': openSheet(goalBuild(d.id)); break;
    case 'goaldel': { const id = d.id; if (S.transactions.some(t => t.goalId === id)) { toast('This goal has savings history. Withdraw the money and delete those entries first, or keep the goal.'); break; } if (id === S.settings.mainGoalId) { toast('Choose another main goal in Settings first.'); break; }
      confirmBox('Delete this goal?', 'Delete', () => { S.goals = S.goals.filter(g => g.id !== id); S.items.forEach(i => { if (i.goalId === id) i.enabled = false; }); save(); }, null); break; }
    case 'goalmove': { const gl = S.goals.find(g => g.id === d.id), B = C.balances(S), dir = d.dir; openSheet(() => ({ title: (dir === 'in' ? 'Deposit to ' : 'Withdraw from ') + gl.name, html: '<form data-form="goalmove"><input type="hidden" name="id" value="' + gl.id + '"><input type="hidden" name="dir" value="' + dir + '"><div class="note">' + (dir === 'in' ? 'Available to transfer: <b>' + P(B.available) + '</b>' : 'Saved in this goal: <b>' + P(B.goals[gl.id] || 0) + '</b>') + '</div><label class="f">Amount<input name="amount" inputmode="decimal" placeholder="0" autocomplete="off"></label><p class="err"></p><button class="btn primary block" type="submit">' + (dir === 'in' ? 'Move to savings' : 'Move back to spending') + '</button></form>' })); break; }
    case 'goalhist': { const id = d.id; openSheet(() => { const L = S.transactions.filter(t => t.goalId === id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)); return { title: goalName(id) + ' history', live: true, html: L.length ? L.map(txRow).join('') : empty('No deposits or withdrawals yet.') }; }); break; }
    case 'commutelog': { const r = S.settings.refs; openSheet(() => ({ title: 'Log a commute', html: '<form data-form="commute"><label class="f">Date<input type="date" name="date" value="' + C.todayStr() + '"></label><div class="grid2" style="margin:0"><label class="f">Alternative fare<input name="alt" inputmode="decimal" value="' + toIn(r.joy) + '"></label><label class="f">Fare you paid<input name="fare" inputmode="decimal" value="' + toIn(r.fare) + '"></label></div><label class="ck"><input type="checkbox" name="rec" checked>Record the fare I paid as an expense (linked once, never duplicated)</label><p class="err"></p><button class="btn primary block" type="submit">Log commute</button></form>' })); break; }
    case 'commutexfer': { const g = S.goals.find(x => x.id === S.settings.mainGoalId), B = C.balances(S), tot = S.commutes.reduce((a, c) => a + c.avoided, 0), xf = S.transactions.filter(t => t.src === 'commute').reduce((a, t) => a + (t.type === 'savings_in' ? t.amount : -t.amount), 0);
      openSheet(() => ({ title: 'Transfer to ' + (g ? g.name : 'goal'), html: '<form data-form="commutexfer"><div class="note">This moves real money from your available balance (' + P(B.available) + ') into protected savings. Avoided so far: ' + P(tot) + '. Already transferred: ' + P(xf) + '.</div><label class="f">Amount<input name="amount" inputmode="decimal" value="' + toIn(Math.max(0, Math.min(tot - xf, B.available))) + '"></label><p class="err"></p><button class="btn primary block" type="submit">Transfer</button></form>' })); break; }
    case 'commutedel': { const id = d.id, c = S.commutes.find(x => x.id === id); confirmBox('Delete this commute log' + (c && c.created ? ' and the fare expense it created' : '') + '?', 'Delete', () => { if (c && c.created) S.transactions = S.transactions.filter(t => t.id !== c.txId); else S.transactions.forEach(t => { if (t.commuteId === id) delete t.commuteId; }); S.commutes = S.commutes.filter(x => x.id !== id); save(); }, null); break; }
    case 'export': exportData(); break;
    case 'importpick': $('#imp').click(); break;
    case 'reset': openSheet(() => ({ title: 'Reset all data', html: '<p>This permanently deletes every transaction, goal, setting and schedule on this device. Export a backup first if you might want it back.</p><form data-form="reset"><label class="f">Type RESET to confirm<input name="w" autocapitalize="characters" autocomplete="off"></label><p class="err"></p><button class="btn danger block" type="submit">Delete everything</button></form>' })); break;
  }
}
forms.reset = function (fd) { if (String(fd.get('w')).trim() !== 'RESET') return 'Type RESET exactly to confirm.'; S = C.defaultState(C.todayStr()); persist(); $('#sheet').hidden = true; ui.sheet = null; ui.back = null; render(); toast('Data reset'); };

/* ---------- events ---------- */
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; act(el.dataset.act, el.dataset, el); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.li[data-act]')) { e.preventDefault(); e.target.click(); } if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const fn = forms[f.dataset.form]; if (!fn) return; const r = fn(new FormData(f), f);
  if (typeof r === 'string') showErr(f, r);
});
document.addEventListener('input', e => {
  const t = e.target;
  const f=t.closest&&t.closest('form[data-form=allocate]');
  if(f && t.name!=='profile'){const tx=S.transactions.find(x=>x.id===f.dataset.income);const out=$('#alloc-preview');if(out)out.innerHTML=paydayPreview(tx,paydayOptions(new FormData(f)));return;}
  if (t.id === 'fq') { ui.f.q = t.value; ui.limit = 150; $('#txlist').innerHTML = txListHtml(); }
  else if (t.id === 'afp') { const v = C.parseMoney(t.value); $('#afr').innerHTML = affordResult(isNaN(v) ? 0 : v); }
});
document.addEventListener('change', e => {
  const t = e.target;
  const f=t.closest&&t.closest('form[data-form=allocate]');
  if(f){if(t.name==='profile'){const r=C.allocRates(S,t.value);for(const k of ['phone','emergency','kit'])f.elements[k].value=r[k];}const tx=S.transactions.find(x=>x.id===f.dataset.income);const out=$('#alloc-preview');if(out)out.innerHTML=paydayPreview(tx,paydayOptions(new FormData(f)));return;}
  if (t.dataset.f) { ui.f[t.dataset.f] = t.value; ui.limit = 150; render(); }
  else if (t.dataset.actChange === 'kind') { const f = t.closest('form'); f.dataset.kind = t.value; }
  else if (t.dataset.bzmove) { const from = t.dataset.bzmove, to = t.value; if (C.DATE_RE.test(to)) { S.bazaar = S.bazaar.filter(x => x !== from); if (!S.bazaar.includes(to)) S.bazaar.push(to); S.bazaar.sort(); save(); } }
  else if (t.name === 'date' && t.closest('form[data-form=tx]')) { const f = t.closest('form'), v = f.elements.type.value; if (v === 'income' || v === 'expense') f.elements.link.innerHTML = linkOptions(t.value, v, 'auto'); }
  else if (t.id === 'imp') {
    const file = t.files[0]; t.value = ''; if (!file) return; const err = $('#imperr'); err.textContent = '';
    const rd = new FileReader(); rd.onerror = () => { err.textContent = 'Could not read that file.'; };
    rd.onload = () => { let o; try { o = JSON.parse(rd.result); } catch (x) { err.textContent = 'That file is not valid JSON.'; return; } const data = o && o.app === 'level-up' && o.data ? o.data : o; const v = C.validateState(data); if (v) { err.textContent = v; return; }
      confirmBox('Replace everything on this device with this backup (' + data.transactions.length + ' transactions, ' + data.goals.length + ' goals)? This cannot be undone.', 'Replace data', () => { S = C.hydrate(data); persist(); render(); toast('Backup imported'); }, null); };
    rd.readAsText(file);
  }
});

/* ---------- render ---------- */
function render() {
  const v = { home: viewHome, calendar: viewCal, tx: viewTx, goals: viewGoals, settings: viewSettings }[ui.route];
  const q = $('#qi'), keep = q && document.activeElement === q ? q.value : null;
  $('#view').innerHTML = v();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.r === ui.route));
  if (keep != null && $('#qi')) { $('#qi').value = keep; }
  if (ui.sheet && !$('#sheet').hidden && ui.live) renderSheet();
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
render();
window.__LU = { get S() { return S; }, ui, act, forms, render };
})();
