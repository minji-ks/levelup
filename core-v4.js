/* Level Up core: pure logic. All money is integer centavos. All dates are Asia/Manila YYYY-MM-DD. */
(function (g) {
'use strict';
const TZ = 'Asia/Manila';
const dF = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const tF = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const todayStr = n => dF.format(n || new Date());
const nowTime = n => tF.format(n || new Date());
const pD = s => { const a = s.split('-').map(Number); return new Date(Date.UTC(a[0], a[1] - 1, a[2])); };
const fD = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = pD(s); d.setUTCDate(d.getUTCDate() + n); return fD(d); };
const diffDays = (a, b) => Math.round((pD(b) - pD(a)) / 864e5);
const dow = s => pD(s).getUTCDay();
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addMonths = (ym, n) => { let [y, m] = ym.split('-').map(Number); m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return y + '-' + String(m).padStart(2, '0'); };
const weekStart = s => addDays(s, -((dow(s) + 6) % 7)); // Monday
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function peso(c) {
  const neg = c < 0; c = Math.abs(Math.round(c));
  const w = Math.floor(c / 100), f = c % 100;
  return (neg ? '-' : '') + '₱' + w.toLocaleString('en-US') + (f ? '.' + String(f).padStart(2, '0') : '');
}
function parseMoney(s) {
  const t = String(s == null ? '' : s).replace(/₱|php|,|\s/gi, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
  const v = Math.round(parseFloat(t) * 100);
  return v > 1e11 ? NaN : v;
}

const INCOME_CATS = ['Allowance', 'Bazaar', 'TikTok live', 'Gifts', 'Extra income', 'Other'];
const EXPENSE_CATS = ['Transportation', 'Food', 'Coffee', 'Groceries', 'Beauty', 'School', 'Tithes', 'Shopping', 'Subscriptions', 'Miscellaneous'];
const TAGS = ['essential', 'planned want', 'impulse', 'convenience', 'unexpected'];
const BLOCK_TYPES = { school: 'School', live: 'TikTok live', bazaar: 'Bazaar', church: 'Church', other: 'Other' };
const WHEN = { always: 'Always', school: 'When school is on', live: 'When live is on', school_live: 'School and live both on', school_nolive: 'School on, live off', live_noschool: 'Live on, school off' };

function defaultState(today) {
  const refs = { food: 15000, coffee: 4000, fare: 5000, joy: 12500, marikina: 6500, moto: 15000, allowHi: 50000, allowLo: 40000, work: 50000, bazaarRate: 69500, emergency: 100000 };
  const items = [];
  const B = (id, wd, type, title, start, end) => items.push({ id, kind: 'block', type, title, weekdays: wd, start: start || '', end: end || '', enabled: true });
  const M = (id, wd, flow, title, ref, cat, o) => items.push(Object.assign({ id, kind: 'money', weekdays: wd, flow, title, ref, amount: refs[ref], category: cat, essential: false, when: 'always', tag: '', enabled: true }, o || {}));
  // Monday
  B('mon-school', [1], 'school', 'School', '07:00', '17:00');
  M('mon-allow', [1], 'income', 'Allowance', 'allowHi', 'Allowance', { when: 'school' });
  M('mon-joy', [1], 'expense', 'JoyRide to school', 'joy', 'Transportation', { when: 'school', essential: true });
  M('mon-home', [1], 'expense', 'Commute home', 'fare', 'Transportation', { when: 'school', essential: true });
  // Tuesday
  B('tue-chores', [2], 'other', 'Assignments, laundry, errands');
  B('tue-live', [2], 'live', 'TikTok live', '14:00', '18:00');
  M('tue-work', [2], 'income', 'Live work income', 'work', 'TikTok live', { when: 'live', work: true });
  M('tue-mk', [2], 'expense', 'Commute to Marikina', 'marikina', 'Transportation', { when: 'live', essential: true });
  M('tue-moto', [2], 'expense', 'Motorcycle taxi home', 'moto', 'Transportation', { when: 'live', essential: true });
  // Wednesday + Thursday
  B('wt-school', [3, 4], 'school', 'School', '07:00', '17:00');
  M('wt-allow', [3, 4], 'income', 'Allowance', 'allowHi', 'Allowance', { when: 'school' });
  M('wt-to', [3, 4], 'expense', 'Commute to school', 'fare', 'Transportation', { when: 'school', essential: true });
  M('wt-home', [3, 4], 'expense', 'Commute home', 'fare', 'Transportation', { when: 'school', essential: true });
  // Friday
  B('fri-school', [5], 'school', 'School', '10:00', '12:40');
  B('fri-live', [5], 'live', 'TikTok live', '14:00', '18:00');
  M('fri-allow', [5], 'income', 'Allowance', 'allowLo', 'Allowance', { when: 'school' });
  M('fri-work', [5], 'income', 'Live work income', 'work', 'TikTok live', { when: 'live', work: true });
  M('fri-to', [5], 'expense', 'Commute to school', 'fare', 'Transportation', { when: 'school', essential: true });
  M('fri-mk', [5], 'expense', 'School directly to Marikina', 'marikina', 'Transportation', { when: 'school_live', essential: true });
  M('fri-mk2', [5], 'expense', 'Commute to Marikina', 'marikina', 'Transportation', { when: 'live_noschool', essential: true });
  M('fri-moto', [5], 'expense', 'Motorcycle taxi home', 'moto', 'Transportation', { when: 'live', essential: true });
  M('fri-home', [5], 'expense', 'School to home commute', 'fare', 'Transportation', { when: 'school_nolive', essential: true });
  // Saturday
  B('sat-school', [6], 'school', 'School', '15:00', '17:00');
  M('sat-allow', [6], 'income', 'Allowance', 'allowLo', 'Allowance', { when: 'school' });
  M('sat-to', [6], 'expense', 'Commute to school', 'fare', 'Transportation', { when: 'school', essential: true });
  M('sat-home', [6], 'expense', 'Commute home', 'fare', 'Transportation', { when: 'school', essential: true });
  // Sunday
  B('sun-church', [0], 'church', 'Church');
  M('sun-moto', [0], 'expense', 'Motorcycle taxi home', 'moto', 'Transportation', { essential: true });
  M('sun-moto2', [0], 'expense', 'Motorcycle taxi to church (if needed)', 'moto', 'Transportation', { enabled: false });
  // Daily
  M('food', [1, 3, 4, 5, 6], 'expense', 'School food', 'food', 'Food', { when: 'school', essential: true });
  M('coffee', [0, 1, 2, 3, 4, 5, 6], 'expense', 'Homemade coffee', 'coffee', 'Coffee', { tag: 'planned want' });
  M('emergency', null, 'savings', 'Emergency fund allocation', 'emergency', '', { monthDay: 1, goalId: 'g-emergency', essential: true });
  return {
    v: 1, __rev: 0,
    meta: { start: today < '2027-01-04' ? '2027-01-04' : today, lastBackup: null },
    settings: {
      startBalance: 0, fundingDate: '', manualReserve: 0, buffer: 0, autoReserve: true, tithePct: 10, titheExcludedCats: [], allocRates: JSON.parse(JSON.stringify(ALLOC_DEFAULTS)), allocKitDone: false, dailyRules: Object.assign({}, DAILY_DEFAULTS), mainGoalId: 'g-iphone',
      refs, workCats: ['Bazaar', 'TikTok live'], incomeCats: INCOME_CATS.slice(), expenseCats: EXPENSE_CATS.slice(),
      presets: [
        { label: 'Commute', amount: 5000, category: 'Transportation' }, { label: 'JoyRide', amount: 12500, category: 'Transportation' },
        { label: 'Moto taxi', amount: 15000, category: 'Transportation' }, { label: 'Food', amount: 15000, category: 'Food' },
        { label: 'Coffee', amount: 4000, category: 'Coffee' }, { label: 'Marikina', amount: 6500, category: 'Transportation' }],
      keywords: {
        Transportation: ['commute', 'joyride', 'grab', 'angkas', 'jeep', 'tricycle', 'trike', 'fare', 'mrt', 'lrt', 'bus', 'moto', 'pamasahe', 'sakay'],
        Food: ['food', 'lunch', 'dinner', 'ulam', 'kain', 'merienda', 'meryenda', 'snack', 'almusal', 'rice', 'jollibee', 'mcdo', 'milk tea', 'pagkain'],
        Coffee: ['kape', 'coffee', 'latte', 'cafe', 'starbucks'],
        Groceries: ['grocery', 'groceries', 'palengke', 'market', 'supermarket'],
        Beauty: ['makeup', 'skincare', 'salon', 'nails', 'lipstick', 'hair', 'beauty', 'perfume'],
        School: ['school', 'project', 'print', 'xerox', 'notebook', 'tuition', 'thesis', 'ballpen'],
        Tithes: ['tithe', 'tithes', 'ikapu'],
        Shopping: ['shopping', 'shirt', 'bag', 'shoes', 'clothes', 'shopee', 'lazada', 'dress'],
        Subscriptions: ['netflix', 'spotify', 'subscription', 'canva', 'capcut', 'icloud', 'youtube']
      },
      tagKeywords: { unexpected: ['biglaan', 'biglaang', 'unexpected', 'emergency'], convenience: ['tinamad', 'convenience', 'nagpadeliver', 'delivery'], impulse: ['impulse', 'naimpulse', 'trip lang', 'nagcrave', 'crave'] },
      incomeKeywords: { Allowance: ['allowance', 'baon'], Bazaar: ['bazaar'], 'TikTok live': ['live', 'tiktok'], Gifts: ['gift', 'regalo', 'aguinaldo', 'christmas'], 'Extra income': ['extra', 'freelance', 'project'] }
    },
    items, overrides: {}, bazaar: [], transactions: [], commutes: [],
    goals: [
      { id: 'g-iphone', name: 'iPhone Before 22', target: 3000000, deadline: '2027-07-06', priority: 1 },
      { id: 'g-emergency', name: 'Emergency Fund', target: 0, deadline: '', priority: 1 },
      { id: 'g-braces', name: 'Braces', target: 0, deadline: '', priority: 2 },
      { id: 'g-beauty', name: 'Beauty Appointments', target: 0, deadline: '', priority: 3 },
      { id: 'g-travel', name: 'International Travel', target: 0, deadline: '', priority: 3 },
      { id: 'g-camera', name: 'Vlog Camera', target: 0, deadline: '', priority: 3 }
    ]
  };
}

function validateState(o) {
  if (!o || typeof o !== 'object') return 'This is not a valid Level Up backup.';
  for (const k of ['transactions', 'goals', 'items', 'bazaar', 'commutes']) if (!Array.isArray(o[k])) return 'Backup is missing "' + k + '".';
  if (!o.settings || typeof o.settings !== 'object') return 'Backup is missing settings.';
  if (!Number.isInteger(o.settings.startBalance || 0)) return 'Backup has an invalid starting balance.';
  const ids = new Set(o.goals.map(x => x && x.id));
  for (const gl of o.goals) if (!gl || typeof gl.id !== 'string' || typeof gl.name !== 'string' || !Number.isInteger(gl.target || 0)) return 'A goal in the backup is invalid.';
  for (const t of o.transactions) {
    if (!t || !['income', 'expense', 'savings_in', 'savings_out'].includes(t.type) || !Number.isInteger(t.amount) || t.amount <= 0 || !DATE_RE.test(t.date || '')) return 'A transaction in the backup is invalid.';
    if ((t.type === 'savings_in' || t.type === 'savings_out') && !ids.has(t.goalId)) return 'A savings transfer points to a missing goal.';
  }
  for (const c of o.commutes) if (!c || !DATE_RE.test(c.date || '') || !Number.isInteger(c.alt) || !Number.isInteger(c.fare)) return 'A commute log in the backup is invalid.';
  for (const b of o.bazaar) if (!DATE_RE.test(b)) return 'A bazaar date in the backup is invalid.';
  for (const it of o.items) if (!it || typeof it.id !== 'string' || !['block', 'money'].includes(it.kind)) return 'A schedule item in the backup is invalid.';
  return null;
}
function hydrate(o) {
  const d = defaultState(o.meta && o.meta.start || todayStr());
  const s = Object.assign({}, d, o);
  s.settings = Object.assign({}, d.settings, o.settings);
  s.settings.allocRates = Object.fromEntries(Object.keys(ALLOC_DEFAULTS).map(k => [k, Object.assign({}, ALLOC_DEFAULTS[k], ((o.settings||{}).allocRates||{})[k]||{})]));
  s.settings.refs = Object.assign({}, d.settings.refs, (o.settings || {}).refs);
  s.meta = Object.assign({}, d.meta, o.meta);
  s.overrides = o.overrides || {};
  s.__rev = 0;
  return s;
}
const touch = S => { S.__rev = (S.__rev || 0) + 1; };

function idx(S) {
  if (S.__ix && S.__ixr === S.__rev) return S.__ix;
  const pm = {}, bd = {};
  for (const t of S.transactions) { if (t.planKey) pm[t.planKey] = t; (bd[t.date] = bd[t.date] || []).push(t); }
  S.__ix = { pm, bd }; S.__ixr = S.__rev;
  return S.__ix;
}
function balances(S) {
  let inc = 0, exp = 0; const goals = {}; let prot = 0;
  for (const t of S.transactions) {
    if (t.type === 'income') inc += t.amount;
    else if (t.type === 'expense') exp += t.amount;
    else if (t.type === 'savings_in') { prot += t.amount; goals[t.goalId] = (goals[t.goalId] || 0) + t.amount; }
    else if (t.type === 'savings_out') { prot -= t.amount; goals[t.goalId] = (goals[t.goalId] || 0) - t.amount; }
  }
  const total = S.settings.startBalance + inc - exp;
  const reservedTithes = tithesOwed(S);
  return { income: inc, expense: exp, protectedSavings: prot, reservedTithes, total, available: total - prot - reservedTithes, goals };
}
const essPart = t => (t.tag === 'essential' || t.category === 'Tithes') ? t.amount : (t.planEss ? Math.min(t.amount, t.planAmt || 0) : 0);
const discPart = t => t.type === 'expense' ? t.amount - essPart(t) : 0;
const isWork = (S, c) => S.settings.workCats.includes(c);
const titheEligible = (S, c) => !(S.settings.titheExcludedCats || []).includes(c);
const titheFor = (S, amount, cat) => titheEligible(S, cat) ? Math.round(amount * S.settings.tithePct / 100) : 0;
function titheSummary(S) {
  let accrued = 0, paid = 0;
  for (const t of S.transactions) {
    if (t.type === 'income') accrued += titheFor(S, t.amount, t.category);
    else if (t.type === 'expense' && t.category === 'Tithes') paid += t.amount;
  }
  return { accrued, paid, owed: Math.max(0, accrued - paid) };
}
const tithesOwed = S => titheSummary(S).owed;

function cond(c, sch, lv) {
  switch (c) { case 'school': return sch; case 'live': return lv; case 'school_live': return sch && lv; case 'school_nolive': return sch && !lv; case 'live_noschool': return lv && !sch; default: return true; }
}
/* Resolve everything planned for a date: recurring items + one-offs + bazaar + per-date overrides. */
function resolveDay(S, date, pm) {
  pm = pm || idx(S).pm;
  const ov = (S.overrides && S.overrides[date]) || {};
  const bz = S.bazaar.includes(date);
  const wd = dow(date), dom = +date.slice(8, 10), dm = dim(+date.slice(0, 4), +date.slice(5, 7));
  const recurringOk = date >= S.meta.start;
  const raw = [];
  for (const it of S.items) {
    if (it.enabled === false) continue;
    if (it.date) { if (it.date === date) raw.push(it); }
    else if (!recurringOk) continue;
    else if (it.monthDay) { if (Math.min(it.monthDay, dm) === dom) raw.push(it); }
    else if (it.weekdays && it.weekdays.includes(wd)) raw.push(it);
  }
  if (bz) {
    raw.push({ id: 'bz-block', kind: 'block', type: 'bazaar', title: 'Bazaar', start: '', end: '', virtual: true });
    raw.push({ id: 'bz-inc', kind: 'money', flow: 'income', title: 'Bazaar pay', amount: S.settings.refs.bazaarRate, category: 'Bazaar', work: true, essential: false, when: 'always', virtual: true });
  }
  const list = raw.map(it => {
    const o = ov[it.id] || {};
    const r = Object.assign({}, it, o);
    r.srcId = it.id; r.key = it.id + '@' + date; r.date = date; r.cancelled = !!o.cancelled; r.edited = !!ov[it.id] && Object.keys(o).some(k => k !== 'cancelled');
    return r;
  });
  const sch = list.some(r => r.kind === 'block' && r.type === 'school' && !r.cancelled);
  const lv = list.some(r => r.kind === 'block' && r.type === 'live' && !r.cancelled) && !bz;
  for (const r of list) {
    r.off = false; r.offReason = '';
    if (r.kind === 'block') { if (r.type === 'live' && bz) { r.off = true; r.offReason = 'Off: bazaar day'; } }
    else if (!cond(r.when || 'always', sch, lv)) { r.off = true; r.offReason = 'Not needed today'; }
    r.active = !r.cancelled && !r.off;
  }
  const rate = S.settings.tithePct;
  if (rate > 0) {
    for (const r of list.slice()) {
      if (r.kind === 'money' && r.flow === 'income' && r.active && titheEligible(S, r.category)) {
        const id = 'tithe:' + r.srcId, o = ov[id] || {};
        const t = Object.assign({ id, srcId: id, kind: 'money', flow: 'expense', title: 'Tithe set-aside (' + rate + '%)', amount: Math.round(r.amount * rate / 100), category: 'Tithes', essential: true, computed: 'tithe', when: 'always', virtual: true, date, key: id + '@' + date }, o);
        t.cancelled = !!o.cancelled; t.off = false; t.active = !t.cancelled; list.push(t);
      }
    }
  }
  for (const r of list) if (r.kind === 'money') { const t = pm[r.key]; r.tx = t || null; r.done = !!t; }
  const ord = { income: 0, expense: 1, savings: 2 };
  list.sort((a, b) => (a.kind === b.kind ? (a.kind === 'block' ? (a.start || '99').localeCompare(b.start || '99') : (ord[a.flow] - ord[b.flow])) : (a.kind === 'block' ? -1 : 1)));
  return list;
}
function dayTotals(S, date, ix) {
  ix = ix || idx(S);
  const L = resolveDay(S, date, ix.pm);
  let pIn = 0, pOut = 0, aIn = 0, aOut = 0, aSav = 0, has = false;
  const types = [];
  for (const r of L) {
    if (r.kind === 'block' && r.active && !types.includes(r.type)) types.push(r.type);
    if (r.kind === 'money' && r.active) { if (r.flow === 'income') pIn += r.amount; else if (r.flow === 'expense') pOut += r.amount; }
  }
  for (const t of (ix.bd[date] || [])) { has = true; if (t.type === 'income') aIn += t.amount; else if (t.type === 'expense') aOut += t.amount; else aSav += t.type === 'savings_in' ? t.amount : -t.amount; }
  return { list: L, types, pIn, pOut, pNet: pIn - pOut, aIn, aOut, aNet: aIn - aOut, aSav, has };
}

function budget(S, today) {
  const ix = idx(S), b = balances(S), st = S.settings;
  const fd = st.fundingDate, valid = !!fd && DATE_RE.test(fd) && fd > today;
  const days = valid ? diffDays(today, fd) : 1;
  let reserved = 0; const upcoming = [];
  const last = valid ? addDays(fd, -1) : today;
  for (let d = today, n = 0; d <= last && n < 366; d = addDays(d, 1), n++) {
    for (const r of resolveDay(S, d, ix.pm)) {
      if (r.kind === 'money' && r.active && !r.done && r.essential && !r.computed && (r.flow === 'expense' || r.flow === 'savings')) {
        reserved += r.amount;
        if (diffDays(today, d) < 7) upcoming.push(r);
      }
    }
  }
  if (!st.autoReserve) reserved = 0;
  const owed = b.reservedTithes;
  const manual = st.manualReserve || 0, buffer = st.buffer || 0;
  let spentToday = 0;
  for (const t of (ix.bd[today] || [])) spentToday += discPart(t);
  const poolNow = b.available - reserved - manual - buffer;
  const startPool = poolNow + spentToday;
  const original = Math.floor(Math.max(startPool, 0) / days);
  const remaining = original - spentToday;
  const safe = Math.max(0, Math.min(remaining, poolNow));
  const tomorrow = days > 1 ? Math.floor(Math.max(poolNow, 0) / (days - 1)) : null;
  return { bal: b, available: b.available, protectedSavings: b.protectedSavings, reserved, manual, owed, buffer, poolNow, days, valid, fundingMissing: !valid,
    spentToday, original, remaining, safe, tomorrow, shortfall: poolNow < 0 ? -poolNow : 0, upcoming };
}
/* Payday planning is a preview only. Income has already been recorded, and
   allocation creates internal goal transfers, never extra income or spending. */
const ALLOC_PROFILES = {gift:'Gifts / Christmas money', work:'Work income', allowance:'School allowance'};
const ALLOC_DEFAULTS = {
  gift:{phone:55.56, emergency:11.11, kit:33.33},
  work:{phone:33.33, emergency:11.11, kit:0},
  allowance:{phone:0, emergency:0, kit:0}
};
function allocProfile(tx) {
  return tx.category==='Allowance' ? 'allowance' : tx.category==='Gifts' || /christmas|aguinaldo|regalo|gift/i.test(tx.desc||'') ? 'gift' : 'work';
}
function allocRates(S, profile) {
  return Object.assign({}, ALLOC_DEFAULTS[profile] || ALLOC_DEFAULTS.work, (S.settings.allocRates||{})[profile]||{});
}
function allocationGoals(S) {
  const get=(id,names,def)=>S.goals.find(g=>g.id===id)||S.goals.find(g=>names.includes(g.name.trim().toLowerCase()))||def;
  const phone=S.goals.find(g=>g.id==='g-iphone')||S.goals.find(g=>/iphone/i.test(g.name))||{id:'g-iphone', name:'iPhone Before 22', target:3000000, deadline:'2027-07-06',priority:1};
  return {
    phone,
    emergency:get('g-emergency',['emergency fund','emergency'],{id:'g-emergency',name:'Emergency Fund',target:0,deadline:'',priority:1}),
    kit:get('g-commuter',['commuter kit','commuter essentials','commuter starter kit'],{id:'g-commuter',name:'Commuter Kit',target:110000,deadline:'',priority:2}),
    business:get('g-business',['la galeria capital','business capital','la galeria'],{id:'g-business',name:'La Galeria Capital',target:0,deadline:'',priority:1})
  };
}
function allocPlan(S, tx, options, today) {
  if (!tx || tx.type!=='income') return {error:'Select a recorded income.'};
  if (tx.allocatedAt || S.transactions.some(t=>t.allocSource===tx.id)) return {error:'This income has already been allocated.'};
  if (tx.date>today) return {error:'Allocate income only after receiving it.'};
  const {business=0, rates={}, extraId='', extraPct=0}=options;
  const pcts=[rates.phone,rates.emergency,rates.kit,extraPct];
  if (pcts.some(v=>!Number.isFinite(v)||v<0||v>100)||pcts.reduce((s,v)=>s+v,0)>100.000001) return {error:'Savings percentages must add up to 100% or less.'};
  const B=budget(S,today), tithe=titheFor(S,tx.amount,tx.category), net=tx.amount-tithe;
  const cap=Math.min(net,Math.max(0,B.poolNow)), goals=allocationGoals(S);
  if (!Number.isInteger(business)||business<0||business>cap) return {error:'Business capital must fit the unreserved amount: '+peso(cap)+'.'};
  const base=cap-business, netAfter=net-business;
  const saved=g=>Math.max(0,B.bal.goals[g.id]||0);
  const remaining=g=>g.target>0?Math.max(0,g.target-saved(g)):Infinity;
  // For everyday transfers, suggest whole pesos on larger amounts. Keep
  // exact centavos for smaller amounts and ensure the total never exceeds cash.
  const unit=base>=10000?100:1;
  const requests=pcts.map(p=>Math.round(base*p/100/unit)*unit);
  let delta=base-requests.reduce((s,v)=>s+v,0);
  if (delta<0) {
    for(let i=requests.length-1;i>=0&&delta<0;i--){const cut=Math.min(requests[i],-delta);requests[i]-=cut;delta+=cut;}
  }
  if (Math.abs(pcts.reduce((s,v)=>s+v,0)-100)<0.000001 && delta>0) {
    const j=pcts.map((v,i)=>v>0?i:-1).reduce((a,b)=>Math.max(a,b),-1); if(j>=0)requests[j]+=delta;
  }
  let [phone, emergency, kit, extra]=requests;
  const maxKit=S.settings.allocKitDone?0:remaining(goals.kit);
  const redirected=Math.max(0,kit-maxKit);
  kit=Math.min(kit,maxKit);
  phone+=redirected;
  const emCap=remaining(goals.emergency);
  phone+=Math.max(0,emergency-emCap); emergency=Math.min(emergency,emCap);
  phone=Math.min(phone,remaining(goals.phone));
  const excluded=Object.values(goals).map(g=>g.id);
  const extraGoal=S.goals.find(g=>g.id===extraId && !excluded.includes(g.id));
  if (extra>0&&!extraGoal) return {error:'Choose an additional savings goal, or set its percentage to zero.'};
  if(extraGoal)extra=Math.min(extra,remaining(extraGoal));
  const rows=[{key:'business',goal:goals.business,amount:business},{key:'phone',goal:goals.phone,amount:phone},{key:'emergency',goal:goals.emergency,amount:emergency},{key:'kit',goal:goals.kit,amount:kit}];
  if(extraGoal)rows.push({key:'extra',goal:extraGoal,amount:extra});
  const total=rows.reduce((s,r)=>s+r.amount,0);
  const spending=net-total, remainingPool=Math.max(0,B.poolNow-total);
  const dailyAfter=Math.max(0,Math.min(remainingPool,Math.floor(Math.max(0,B.poolNow-total+B.spentToday)/B.days)-B.spentToday));
  const dailyNeed=goalStats(S,goals.phone,today);
  const targetLeft=Math.max(0,dailyNeed.remaining-phone);
  const days=goals.phone.deadline?diffDays(today,goals.phone.deadline):0;
  const required=goals.phone.target&&goals.phone.deadline?(days>0?Math.ceil(targetLeft/(days/30.4375)):targetLeft):null;
  return {tithe,net,cap,base,netAfter,rows,total,spending,remainingPool,dailyAfter,redirected,required,shortfall:B.shortfall,obligations:B.reserved+B.manual+B.buffer,fundingMissing:B.fundingMissing};
}

/* Daily guidance uses only real unprotected cash. Payday transfers are upfront
   allocations; daily-plan transfers are included in today's spending envelope
   so confirming a recommendation does not repeatedly recommend the same amount. */
const DAILY_DEFAULTS={phone:40,emergency:10,kit:0,extraId:'',extraPct:0};
function dailyRules(S){
  const r=Object.assign({},DAILY_DEFAULTS,S.settings.dailyRules||{});
  const keys=['phone','emergency','kit','extraPct'];
  if(keys.some(k=>!Number.isFinite(r[k])||r[k]<0||r[k]>100)||keys.reduce((a,k)=>a+r[k],0)>100.000001)return Object.assign({},DAILY_DEFAULTS);
  return r;
}
function dailyPlan(S,today){
  const B=budget(S,today), rules=dailyRules(S), goals=allocationGoals(S), net={}, daily={}, scheduled={};
  const extra=S.goals.find(g=>g.id===rules.extraId&&!Object.values(goals).some(x=>x.id===g.id));
  for(const t of idx(S).bd[today]||[]){
    if(t.type!=='savings_in'&&t.type!=='savings_out')continue;
    const v=t.type==='savings_in'?t.amount:-t.amount;
    net[t.goalId]=(net[t.goalId]||0)+v;
    if(t.src==='daily-plan')daily[t.goalId]=(daily[t.goalId]||0)+v;
  }
  for(const p of resolveDay(S,today))if(p.kind==='money'&&p.flow==='savings'&&p.active&&!p.done&&p.goalId)scheduled[p.goalId]=(scheduled[p.goalId]||0)+p.amount;
  const savedDaily=Object.entries(daily).reduce((n,[id,v])=>n+Math.max(0,Math.min(v,net[id]||0)),0);
  const totalEnvelope=Math.floor(Math.max(0,B.poolNow+B.spentToday+savedDaily)/B.days);
  const freeToday=Math.max(0,Math.min(B.poolNow,totalEnvelope-B.spentToday-savedDaily));
  const paid=g=>Math.max(0,net[g.id]||0);
  const left=g=>g.target>0?Math.max(0,g.target-(B.bal.goals[g.id]||0)):Infinity;
  const phone=goals.phone, daysTo=phone.deadline?diffDays(today,phone.deadline)+1:0;
  // Credit today's existing deposits against today's deadline pace.
  const remainingAtStart=phone.target?Math.max(0,phone.target-(B.bal.goals[phone.id]||0)+(net[phone.id]||0)):0;
  const pace=phone.target&&phone.deadline?(daysTo>0?Math.ceil(remainingAtStart/daysTo):remainingAtStart):null;
  const definitions=[{key:'phone',goal:phone,pct:rules.phone},{key:'emergency',goal:goals.emergency,pct:rules.emergency},{key:'kit',goal:goals.kit,pct:rules.kit}];
  if(extra)definitions.push({key:'extra',goal:extra,pct:rules.extraPct});
  let remaining=freeToday, total=0;
  const rows=definitions.map(r=>{
    const credit=paid(r.goal), due=scheduled[r.goal.id]||0;
    // Existing transfers and scheduled goal obligations count toward this day's
    // recommended amount. A scheduled transfer is not created again here.
    let target=Math.floor(totalEnvelope*r.pct/100);
    if(r.key==='phone'&&pace!==null)target=Math.min(target,pace);
    if(r.key==='kit'&&S.settings.allocKitDone)target=0;
    const suggested=B.valid?Math.max(0,Math.min(remaining,left(r.goal),target-credit-due)):0;
    remaining-=suggested; total+=suggested;
    return {...r,target,credit,due,amount:suggested};
  });
  const phoneRow=rows[0], paceGap=pace===null?null:Math.max(0,pace-phoneRow.credit-phoneRow.due-phoneRow.amount);
  // Without a known next funding date, do not suggest new savings. Existing
  // one-day budget estimate stays visible but is labeled an estimate.
  const safe=Math.max(0,freeToday-total);
  return {B,rules,rows,total,freeToday,safe,savedDaily,spent:B.spentToday,totalEnvelope,spendLimit:B.spentToday+safe,pace,paceGap,valid:B.valid};
}

function afford(S, today, price) {
  const B = budget(S, today);
  const dailyNow = Math.floor(Math.max(B.poolNow + B.spentToday, 0) / B.days);
  const dailyAfter = Math.floor(Math.max(B.poolNow + B.spentToday - price, 0) / B.days);
  return { B, enough: price <= B.available, fitsPool: price <= B.poolNow, fitsToday: price <= B.safe, leftover: B.available - price, dailyNow, dailyAfter, poolAfter: B.poolNow - price };
}

function goalStats(S, g, today) {
  const b = balances(S), saved = b.goals[g.id] || 0, tgt = g.target || 0;
  const remaining = Math.max(0, tgt - saved), pct = tgt ? Math.min(100, saved / tgt * 100) : 0;
  let required = null;
  if (tgt && g.deadline) { const d = diffDays(today, g.deadline); required = remaining === 0 ? 0 : d <= 0 ? remaining : Math.ceil(remaining / (d / 30.4375)); }
  const ins = S.transactions.filter(t => t.goalId === g.id && t.type === 'savings_in').sort((a, b) => a.date.localeCompare(b.date));
  let est = null, status = 'nohistory', rate = 0;
  if (ins.length >= 2) {
    const span = diffDays(ins[0].date, today) + 1;
    if (span >= 14 && saved > 0) { rate = saved / span; if (remaining > 0) { est = addDays(today, Math.ceil(remaining / rate)); status = g.deadline ? (est <= g.deadline ? 'on' : 'behind') : 'est'; } }
  }
  if (tgt && remaining === 0) status = 'done';
  return { saved, tgt, remaining, pct, required, est, status, rate };
}

function periodStats(S, from, to, today) {
  const ix = idx(S);
  const o = { income: 0, expense: 0, ess: 0, disc: 0, byCat: {}, byTag: {}, coffee: 0, transport: 0, goal: 0, planned: 0, avoided: 0, days: [] };
  for (let d = from; d <= to; d = addDays(d, 1)) {
    let dd = 0, de = 0;
    for (const t of (ix.bd[d] || [])) {
      if (t.type === 'income') o.income += t.amount;
      else if (t.type === 'expense') {
        o.expense += t.amount; const e = essPart(t); o.ess += e; o.disc += t.amount - e; dd += t.amount - e; de += e;
        o.byCat[t.category] = (o.byCat[t.category] || 0) + t.amount;
        const tg = t.tag || 'untagged'; o.byTag[tg] = (o.byTag[tg] || 0) + t.amount;
        if (t.category === 'Coffee') o.coffee += t.amount;
        if (t.category === 'Transportation') o.transport += t.amount;
      } else if (t.type === 'savings_in') o.goal += t.amount; else o.goal -= t.amount;
    }
    o.days.push({ d, disc: dd, ess: de });
    if (d <= today) for (const r of resolveDay(S, d, ix.pm)) if (r.kind === 'money' && r.flow === 'expense' && r.active) o.planned += r.amount;
  }
  for (const c of S.commutes) if (c.date >= from && c.date <= to) o.avoided += c.alt - c.fare;
  o.net = o.income - o.expense;
  return o;
}
function streak(S, today) {
  const ix = idx(S); let d = today, n = 0;
  const start = [S.meta.start, ...S.transactions.map(t => t.date)].sort()[0];
  while (d >= start) { if ((ix.bd[d] || []).some(t => discPart(t) > 0)) break; n++; d = addDays(d, -1); }
  return n;
}

/* Quick capture */
function kwMatch(text, kw) {
  kw = kw.toLowerCase().trim(); if (!kw) return false;
  if (kw.length <= 3) return new RegExp('(^|[^a-z])' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z])').test(text);
  return text.includes(kw);
}
function bestCat(dict, text, fallback) {
  let best = fallback, len = 0;
  for (const c in dict) for (const kw of dict[c]) if (kwMatch(text, kw) && kw.length > len) { best = c; len = kw.length; }
  return best;
}
function quickParse(S, text) {
  let t = String(text || '').trim();
  const bad = { error: 'Start with an amount, e.g. "150 food".' };
  if (!t) return bad;
  let type = 'expense';
  if (t[0] === '+') { type = 'income'; t = t.slice(1).trim(); }
  let amt = null, desc = '';
  let m = t.match(/^(?:₱|php\s*)?(\d[\d,]*(?:\.\d{1,2})?)(?:\s+(.*))?$/i);
  if (m) { amt = m[1]; desc = m[2] || ''; }
  else { m = t.match(/^(.*?)\s*(?:₱|php\s*)?(\d[\d,]*(?:\.\d{1,2})?)$/i); if (m) { desc = m[1]; amt = m[2]; } }
  if (amt == null) return bad;
  const c = parseMoney(amt);
  if (!(c > 0)) return { error: 'Amount must be more than zero.' };
  desc = desc.trim();
  const low = desc.toLowerCase();
  if (type === 'income') return { type, amount: c, desc: desc || 'Income', category: bestCat(S.settings.incomeKeywords, low, 'Other'), tag: '' };
  const category = bestCat(S.settings.keywords, low, 'Miscellaneous');
  let tag = '';
  for (const k in S.settings.tagKeywords) if (S.settings.tagKeywords[k].some(w => kwMatch(low, w))) { tag = k; break; }
  return { type, amount: c, desc: desc || category, category, tag };
}

function makeTx(S, o) {
  return Object.assign({ id: uid(), type: 'expense', amount: 0, date: todayStr(), time: nowTime(), desc: '', category: '', tag: '', goalId: '', planKey: '', planAmt: 0, planEss: false }, o);
}
function linkTx(S, tx, key) { // key: planKey string
  const d = key.split('@')[1];
  const r = resolveDay(S, d).find(x => x.key === key);
  if (!r) return;
  tx.planKey = key; tx.planAmt = r.amount; tx.planEss = !!(r.essential && tx.type === 'expense');
}
function autoLink(S, tx) {
  if (tx.planKey || (tx.type !== 'expense' && tx.type !== 'income')) return;
  let best = null, bd = Infinity;
  for (const r of resolveDay(S, tx.date)) {
    if (r.kind !== 'money' || !r.active || r.done || r.computed || r.flow !== tx.type || r.category !== tx.category) continue;
    if (tx.type === 'expense' && !r.essential && tx.amount !== r.amount) continue;
    const d = Math.abs(r.amount - tx.amount);
    if (d < bd) { bd = d; best = r; }
  }
  if (best) { tx.planKey = best.key; tx.planAmt = best.amount; tx.planEss = !!(best.essential && tx.type === 'expense'); }
}
function txFromPlan(S, r, time) {
  const type = r.flow === 'income' ? 'income' : r.flow === 'savings' ? 'savings_in' : 'expense';
  return makeTx(S, { type, amount: r.amount, date: r.date, time: r.date === todayStr() ? time : '12:00', desc: r.title, category: type === 'savings_in' ? '' : r.category, tag: r.tag || '', goalId: r.goalId || '', planKey: r.key, planAmt: r.amount, planEss: !!(r.essential && type === 'expense') });
}
function checkTxs(S, next, tx) {
  const b = balances(Object.assign({}, S, { transactions: next }));
  for (const k in b.goals) if (b.goals[k] < 0) return 'That would leave a savings goal with a negative balance.';
  if (tx && tx.type === 'savings_in' && b.available < 0) return 'Not enough unprotected money for this transfer. Tithes are reserved separately.';
  return null;
}

g.LU = { TZ, todayStr, nowTime, pD, addDays, diffDays, dow, dim, addMonths, weekStart, uid, DATE_RE, peso, parseMoney, INCOME_CATS, EXPENSE_CATS, TAGS, BLOCK_TYPES, WHEN,
  defaultState, validateState, hydrate, touch, idx, balances, essPart, discPart, tithesOwed, resolveDay, dayTotals, budget, afford, goalStats, periodStats, streak,
  quickParse, makeTx, linkTx, autoLink, txFromPlan, checkTxs, isWork, titheEligible, titheFor, titheSummary, ALLOC_PROFILES, ALLOC_DEFAULTS, allocProfile, allocRates, allocationGoals, allocPlan, DAILY_DEFAULTS, dailyRules, dailyPlan };
if (typeof module !== 'undefined' && module.exports) module.exports = g.LU;
})(typeof window !== 'undefined' ? window : globalThis);
