// The diary itself: the day, adding food, scanning, own foods, meals and recipes, exercise.
import { h, $, $$, icon, sheet, ask, menu, toast, draw, options } from './ui.js';
import { db, newId } from './db.js';
import { S, at, day, macrosFor, carbs, carbName, dayName, mealAt, mealNow, save, today, us, mlOut, mlIn, mlUnit, weightOn, forecast, kgOut, kgIn, kgUnit, planNow } from './store.js';
import { NUTRIENTS, LABEL_ORDER, ORDER, byKey, num, scale, sum, show, addDays, burned, floorFor, doubtful, findIn, sameCode, checkDigitOk } from './nutri.js';
import { byBarcode, searchBasics, searchOnline, loadBasics } from './foods.js';
import { live, fromPhoto } from './scan.js';
import { EXERCISES } from './exercises.js';
import { refresh } from './app.js';

const kc = v => show(v, 'kcal'), many = (a, l) => +a === 1 ? l : `${+(+a).toFixed(2)} × ${l}`, size = i => i.serving ? many(i.amount, i.serving[0]) : i.name === 'Quick add' ? 'Calories only' : 'Quick add';
const pct = (v, of) => Math.max(0, Math.min(100, of ? v / of * 100 : 0));
export const macroBars = (n, goal) => h`<div class="macros num">${[[carbName(), carbs(n), goal.c, 'carb'], ['Fat', n.f, goal.f, 'fat'], ['Protein', n.p, goal.p, 'prot']].map(([t, v, g, c]) => h`<div>${t}<br><b>${Math.round(v || 0)}</b> / ${Math.round(g)} g<div class="bar"><i style="width:${pct(v || 0, g)}%;background:var(--${c})"></i></div></div>`)}</div>`;

export async function diary() {
  const d = await day(at.date), groups = S.meals.map((name, i) => ({ name, i, list: d.entries.filter(e => mealAt(e.meal) === i) }));
  return {
    html: h`<div class="head"><button class="round" data-a="back" aria-label="Day before">${icon('left')}</button><span class="day" style="display:grid;place-items:center">${dayName(d.date)}<input type="date" value="${d.date}" data-date aria-label="Choose a day"></span><button class="round" data-a="next" aria-label="Day after">${icon('right')}</button></div>
    <section class="panel label num" aria-label="Calories"><div class="big"><span>${d.left < 0 ? 'Calories over' : 'Calories left'}<small>${S.countExercise ? 'goal − food + exercise' : 'goal − food'}</small></span><b class="${d.left < 0 ? 'over' : ''}">${kc(Math.abs(d.left))}</b></div>
      <div class="sum"><div><b>${kc(d.goal)}</b>Goal</div><i>−</i><div><b>${kc(d.eaten)}</b>Food</div>${S.countExercise ? h`<i>+</i><div><b>${kc(d.burnt)}</b>Exercise</div>` : ''}</div>${macroBars(d.n, macrosFor(d.date))}</section>
    ${groups.map(g => h`<section class="panel meal"><header><h2>${g.name}</h2><span class="num">${g.list.length ? kc(sum(g.list.map(e => e.n)).kcal || 0) : ''}</span><button class="round" data-a="meal" data-i="${g.i}" aria-label="More for ${g.name}">${icon('more')}</button></header>
      ${g.list.map(e => h`<button class="row" data-a="entry" data-id="${e.id}"><span><strong>${e.name}</strong><small>${[e.brand, size(e)].filter(Boolean).join(' · ')}</small></span><span class="num">${kc(e.n.kcal)}</span></button>`)}<button class="add" data-a="add" data-i="${g.i}">${icon('plus')} Add food</button></section>`)}
    <section class="panel meal"><header><h2>Exercise</h2><span class="num" style="padding-right:8px;min-height:44px;display:grid;place-items:center">${d.moves.length ? kc(d.burnt) : ''}</span></header>${d.moves.map(m => h`<button class="row" data-a="move" data-id="${m.id}"><span><strong>${m.name}</strong><small>${m.sets ? `${m.sets} × ${m.reps || '–'}${m.kg ? ` at ${Math.round(kgOut(m.kg))} ${kgUnit()}` : ''}` : `${m.min} minutes`}</small></span><span class="num">${kc(m.kcal || 0)}</span></button>`)}<button class="add" data-a="move">${icon('plus')} Add exercise</button></section>
    <section class="panel stack"><div class="head num" style="margin:0"><h2 style="flex:1">Water</h2><b>${Math.round(mlOut(d.info.water || 0))}</b> / ${Math.round(mlOut(S.waterMl))} ${mlUnit()}</div><div class="bar" style="margin:0"><i style="width:${pct(d.info.water || 0, S.waterMl)}%;background:var(--carb)"></i></div>
      <div class="three">${(us() ? [8, 16, 24] : [250, 500, 750]).map(v => h`<button class="btn quiet" style="padding:0" data-a="water" data-v="${v}">+${v} ${mlUnit()}</button>`)}</div>${d.info.water ? h`<button class="add" style="justify-content:center;min-height:44px" data-a="waterset">Change the amount</button>` : ''}</section>
    <section class="panel stack"><label class="f">Notes for the day<textarea data-note rows="2">${d.info.note || ''}</textarea></label><div class="two"><button class="btn quiet" data-a="nutrition">Day's nutrition</button><button class="btn" data-a="finish">${d.info.done ? 'Day finished' : 'Finish the day'}</button></div></section>`,
    on: {
      back: () => { at.date = addDays(at.date, -1); return refresh(); }, next: () => { at.date = addDays(at.date, 1); return refresh(); },
      add: b => addFood({ date: d.date, meal: +b.dataset.i }), entry: b => editEntry(d.entries.find(e => e.id === b.dataset.id)), meal: b => mealMenu(d, +b.dataset.i),
      move: b => exercise(d.date, d.moves.find(m => m.id === b.dataset.id)),
      water: async b => { await setDay(d.date, { water: (d.info.water || 0) + mlIn(+b.dataset.v) }); return refresh(true); },
      waterset: async () => { const v = await askNumber('Water for the day', mlUnit(), Math.round(mlOut(d.info.water))); if (v != null) { await setDay(d.date, { water: mlIn(v) }); return refresh(true); } },
      nutrition: () => nutritionDay(d), finish: () => finish(d)
    },
    change: async t => { if (t.matches('[data-date]') && t.value) { at.date = t.value; return refresh(); } if (t.matches('[data-note]')) await setDay(d.date, { note: t.value }); }
  };
}
const setDay = async (date, change) => db.put('days', { id: date, water: 0, note: '', done: false, ...await db.get('days', date), ...change });
export async function askNumber(title, unit, value, hint) {
  let v = null; const s = sheet(title, h`<form class="stack"><label class="f">${unit}<input name="v" inputmode="decimal" value="${value ?? ''}" autocomplete="off"></label>${hint ? h`<p class="note">${hint}</p>` : ''}<button class="btn">Save</button></form>`, { low: true, focus: 'input', submit: f => { v = num(f.v.value); if (v == null || v < 0) { v = null; return toast('Please enter a number.'); } s.close(); } });
  await s.done; return v;
}
async function finish(d) {
  await setDay(d.date, { done: true }); const kg = await forecast(d), p = S.profile, low = p && d.eaten < floorFor(p.sex);
  sheet('Day finished', h`<div class="stack"><p>You logged <b class="num">${kc(d.eaten)}</b> calories${d.burnt ? h` and burned <b class="num">${kc(d.burnt)}</b> with exercise` : ''}.</p>${low ? h`<p class="warn">That is less than most adults need in a day. If something is missing, you can still add it.</p>` : kg ? h`<p>If every day were like this one, you would weigh about <b class="num">${kgOut(kg).toFixed(1)} ${kgUnit()}</b> in five weeks. This is a rough estimate.</p>` : h`<p class="note">Fill in your profile under More, and this shows where your weight is heading.</p>`}<button class="btn" data-a="x">Done</button></div>`, { low: true });
  return refresh(true);
}

function mealMenu(d, i) {
  const list = d.entries.filter(e => mealAt(e.meal) === i), name = S.meals[i];
  const copy = async (from, to) => { const have = (await db.on('entries', from)).filter(e => mealAt(e.meal) === i); if (!have.length) return toast(`${name} is empty on ${dayName(from).toLowerCase()}.`); const t = Date.now(); await db.putAll('entries', have.map((e, k) => ({ ...e, id: newId() + k, date: to, ts: t + k }))); toast(`Copied to ${dayName(to).toLowerCase()}.`); return refresh(true); };
  menu(name, [['Quick add calories', () => quick({ date: d.date, meal: i })], [`Copy ${name.toLowerCase()} from the day before`, () => copy(addDays(d.date, -1), d.date)],
    list.length && ['Copy to another day', async () => { const to = await askDate('Copy to which day?', addDays(d.date, 1)); if (to) return copy(d.date, to); }],
    ['Copy the whole day before', async () => { const all = await db.on('entries', addDays(d.date, -1)); if (!all.length) return toast('Nothing was logged the day before.'); const t = Date.now(); await db.putAll('entries', all.map((e, k) => ({ ...e, id: newId() + k, date: d.date, ts: t + k }))); return refresh(true); }],
    list.length && ['Save as a meal', () => mealEditor({ id: newId(), name: '', items: list.map(item) })],
    list.length && ['Remove everything here', async () => { if (await ask(`Empty ${name.toLowerCase()}?`, `${list.length} ${list.length === 1 ? 'food' : 'foods'} will be removed from this day.`, 'Remove', true)) { for (const e of list) await db.del('entries', e.id); return refresh(true); } }, true]]);
}
async function askDate(title, value) { let v = null; const s = sheet(title, h`<form class="stack"><label class="f">Day<input type="date" name="d" value="${value}" required></label><button class="btn">Copy</button></form>`, { low: true, submit: f => { v = f.d.value; s.close(); } }); await s.done; return v; }

const item = e => ({ name: e.name, brand: e.brand, food: e.food, serving: e.serving, amount: e.amount, n: e.n });
/** Writes items into the diary and remembers their foods, so that they come up under Recent. */
async function log(items, { date, meal }) {
  const t = Date.now(); await db.putAll('entries', items.map((x, k) => ({ ...x, id: newId() + k, date, meal, ts: t + k })));
  for (const x of items) if (x.food) { const old = await db.get('foods', x.food.id); await db.put('foods', { ...x.food, ...old, used: (old?.used || 0) + 1, last: Date.now(), lastServing: x.serving, lastAmount: x.amount }); }
  navigator.storage?.persist?.().catch(() => {});
}
const servingsOf = f => { const u = f.u || 'g'; const l = [...(f.servings || [])]; if (!f.noGrams) l.push(['100 ' + u, 100], ['1 ' + u, 1], u === 'ml' ? ['1 fl oz', 29.5735] : ['1 oz', 28.3495]); return l; };
const withAmount = (food, serving, amount) => ({ name: food.name, brand: food.brand || '', food: plain(food), serving, amount, n: scale(food.per100, serving[1] * amount) });
const plain = ({ used, last, lastServing, lastAmount, ...f }) => f;
const usual = f => { const l = servingsOf(f); return [f.lastServing || l[0], f.lastAmount || 1]; };

export function label(n, title, goalKcal) {
  const dv = k => byKey[k].dv && n[k] != null ? Math.round(n[k] / byKey[k].dv * 100) + '%' : '';
  return h`<div class="facts num"><h3>Nutrition facts</h3><p class="per">${title}</p><div class="cal"><span>Calories</span><b>${kc(n.kcal)}</b></div><table><tr><th></th><th>Amount</th><th>Daily value</th></tr>${LABEL_ORDER.map(k => h`<tr class="${byKey[k].indent ? 'in' : ''}"><td>${byKey[k].name}</td><td>${show(n[k], k)}${n[k] == null ? '' : ' ' + byKey[k].unit}</td><td>${dv(k)}</td></tr>`)}</table></div><p class="note" style="margin-top:8px">– means the source does not list it. Daily values are the general US ones for adults.</p>`;
}

/** Amount and serving of one food. done(item) gets the result instead of the diary when a recipe or meal is being built. */
function foodSheet(food, { date, meal, entry, done, from }) {
  const list = servingsOf(food); let [serving, amount] = entry ? [entry.serving, entry.amount] : usual(food), k = list.findIndex(l => l[0] === serving[0] && l[1] === serving[1]);
  if (k < 0) { list.unshift(serving); k = 0; } let fav = false; const odd = food.source === 'off' ? doubtful(food.per100) : '';
  const body = () => h`<form class="stack"><div style="display:flex;gap:12px;align-items:center">${food.img ? h`<img class="thumb" style="width:60px;height:60px" src="${food.img}" alt="" onerror="this.remove()">` : ''}<div><h2>${food.name}</h2><p class="note">${food.brand || ({ usda: 'Basic food, USDA', mine: 'Your food', recipe: 'Your recipe' })[food.source]}</p></div></div>
    ${odd ? h`<p class="warn">Check this against the pack: ${odd}. You can correct it with the pencil above.</p>` : ''}
    <div class="two" style="grid-template-columns:1fr 2fr"><label class="f">Amount<input name="amount" inputmode="decimal" value="${+(+amount).toFixed(2)}" autocomplete="off"></label><label class="f">Serving<select name="serving">${options(list.map(l => /\d\s*(g|ml)\b/i.test(l[0]) || food.noGrams ? l[0] : `${l[0]} (${+l[1].toFixed(0)} ${food.u || 'g'})`), k)}</select></label></div>
    ${done ? '' : h`<label class="f">Meal<select name="meal">${options(S.meals, mealAt(meal))}</select></label>`}
    <button class="btn">${entry ? 'Save changes' : done ? 'Add' : 'Add to diary'}</button>${entry ? h`<button type="button" class="btn bad" data-a="del">Remove from diary</button>` : ''}<div data-label></div></form>`;
  const now = () => { const f = $('form', s.el); amount = num(f.amount.value) ?? 0; serving = list[f.serving.value]; const x = withAmount(food, serving, amount); draw($('[data-label]', s.el), label(x.n, many(amount, serving[0]))); return x; };
  const tools = () => h`<button class="round" data-a="fav" aria-label="Favorite" aria-pressed="${String(fav)}">${icon('star', fav)}</button><button class="round" data-a="edit" aria-label="Correct this food">${icon('edit')}</button>`;
  const s = sheet(entry ? 'In your diary' : 'Add food', body(), {
    input: now, change: now,
    submit: async f => {
      const x = now(); if (!(amount > 0)) return toast('Please enter an amount above 0.');
      if (done) { await done(x); } else if (entry) { await db.put('entries', { ...entry, ...x, meal: +f.meal.value }); toast('Saved.'); } else { await log([x], { date, meal: +f.meal.value }); toast(`Added to ${S.meals[f.meal.value].toLowerCase()}.`); }
      s.close(); from?.close(); return refresh(true);
    },
    on: {
      del: async () => { await db.del('entries', entry.id); s.close(); toast('Removed.'); return refresh(true); },
      fav: async () => { fav = !fav; await db.put('foods', { ...food, ...await db.get('foods', food.id), fav }); s.tools(tools()); toast(fav ? 'Added to favorites.' : 'No longer a favorite.'); },
      edit: () => food.source === 'recipe' ? recipeEditor(food, r => { s.close(); foodSheet(r, { date, meal, entry, done, from }); }) : foodEditor(food, r => { s.close(); foodSheet(r, { date, meal, entry, done, from }); })
    }
  });
  now(); db.get('foods', food.id).then(f => { fav = !!f?.fav; s.tools(tools()); });
}
function editEntry(e) { return e.food ? foodSheet(e.food, { entry: e, date: e.date, meal: e.meal }) : quick({ date: e.date, meal: e.meal, entry: e }); }

function quick({ date, meal, entry, done, from }) {
  const n = entry?.n || {}, field = (k, t) => h`<label class="f">${t}<input name="${k}" inputmode="decimal" value="${n[k] ?? ''}" autocomplete="off"></label>`;
  const s = sheet('Quick add', h`<form class="stack"><label class="f">Name (optional)<input name="name" value="${entry?.name === 'Quick add' ? '' : entry?.name || ''}"></label>${field('kcal', 'Calories')}<div class="three">${field('c', 'Carbs, g')}${field('f', 'Fat, g')}${field('p', 'Protein, g')}</div>${done ? '' : h`<label class="f">Meal<select name="meal">${options(S.meals, mealAt(meal))}</select></label>`}<button class="btn">${entry ? 'Save changes' : 'Add'}</button>${entry ? h`<button type="button" class="btn bad" data-a="del">Remove from diary</button>` : ''}</form>`, {
    focus: '[name=kcal]', on: { del: async () => { await db.del('entries', entry.id); s.close(); return refresh(true); } },
    submit: async f => {
      const v = Object.fromEntries(ORDER.map(k => [k, ['kcal', 'c', 'f', 'p'].includes(k) ? num(f[k].value) : null])); if (v.kcal == null && [v.c, v.f, v.p].some(x => x != null)) v.kcal = 4 * (v.c || 0) + 9 * (v.f || 0) + 4 * (v.p || 0);
      if (!(v.kcal >= 0)) return toast('Please enter the calories.'); const x = { name: f.name.value.trim() || 'Quick add', brand: '', food: null, serving: null, amount: 1, n: v };
      if (done) await done(x); else if (entry) await db.put('entries', { ...entry, ...x, meal: +f.meal.value }); else { await log([x], { date, meal: +f.meal.value }); toast('Added.'); } s.close(); from?.close(); return refresh(true);
    }
  });
}

// ---- finding food
const foodRow = (f, i) => { const [sv, a] = usual(f), n = scale(f.per100, sv[1] * a); return h`<div class="row half"><button data-a="pick" data-i="${i}"><span><strong>${f.name}</strong><small>${[f.brand || (f.source === 'usda' ? 'Basic food' : ''), many(a, sv[0])].filter(Boolean).join(' · ')}</small></span><span class="num">${kc(n.kcal)}</span></button><button class="round" data-a="fast" data-i="${i}" aria-label="Add ${f.name} at once">${icon('plus')}</button></div>`; };
export function addFood({ date = at.date, meal = mealNow(), done } = {}) {
  let tab = 'recent', q = '', shown = [], meals = [], turn = 0, wait;
  const TABS = [['recent', 'Recent'], ['often', 'Frequent'], ['fav', 'Favorites'], !done && ['meals', 'Meals'], ['recipe', 'Recipes'], ['mine', 'My foods']].filter(Boolean);
  const target = () => ({ date, meal, done, from: s });
  const s = sheet(done ? 'Add an ingredient' : `Add to ${S.meals[mealAt(meal)].toLowerCase()}`, h`<label class="f" style="margin-bottom:10px"><span hidden>Search</span><input type="search" enterkeyhint="search" placeholder="Search foods and brands" autocomplete="off" autocorrect="off" data-q></label><div data-top></div><div data-list></div>`, {
    on: {
      scan: () => scanFood({ ...target() }), quick: () => quick(target()), make: () => foodEditor({}, f => foodSheet(f, target())), tab: b => { tab = b.dataset.t; return list(); },
      pick: b => foodSheet(shown[b.dataset.i], target()),
      fast: async b => { const f = shown[b.dataset.i], x = withAmount(f, ...usual(f)); if (done) { await done(x); s.close(); } else { await log([x], { date, meal }); toast(`${f.name} added.`); return refresh(true); } },
      meal: async b => { await log(meals[b.dataset.i].items, { date, meal }); s.close(); toast(`${meals[b.dataset.i].name} added.`); return refresh(true); }, online: () => online()
    },
    input: t => { if (!t.matches('[data-q]')) return; q = t.value.trim(); clearTimeout(wait); wait = setTimeout(() => list().catch(console.error), 180); }, change: async t => { if (t.matches('[data-q]')) { q = t.value.trim(); clearTimeout(wait); await list(true); } }
  });
  const top = () => draw($('[data-top]', s.el), q ? '' : h`<div class="three" style="margin-bottom:12px"><button class="tile" data-a="scan">${icon('scan')}Scan</button><button class="tile" data-a="quick">${icon('bolt')}Quick add</button><button class="tile" data-a="make">${icon('edit')}New food</button></div><div class="chips" role="group">${TABS.map(([k, t]) => h`<button data-a="tab" data-t="${k}" aria-pressed="${String(k === tab)}">${t}</button>`)}</div>`);
  const out = x => draw($('[data-list]', s.el), x), box = (x, t) => h`${t ? h`<h2 style="margin:14px 0 8px">${t}</h2>` : ''}<div class="panel list" style="padding:0">${x}</div>`;
  async function list(now) {
    const my = ++turn; top(); const known = await db.all('foods'); if (my !== turn) return;
    if (!q) {
      if (tab === 'meals') { meals = (await db.all('meals')).sort((a, b) => a.name.localeCompare(b.name)); return out(meals.length ? box(meals.map((m, i) => h`<button class="row" data-a="meal" data-i="${i}"><span><strong>${m.name}</strong><small>${m.items.map(x => x.name).join(', ')}</small></span><span class="num">${kc(sum(m.items.map(x => x.n)).kcal)}</span></button>`)) : h`<p class="empty">No saved meals yet. In the diary, open the three dots of a meal and choose “Save as a meal”.</p>`); }
      shown = { recent: known.filter(f => f.last).sort((a, b) => b.last - a.last), often: known.filter(f => f.used > 1).sort((a, b) => b.used - a.used), fav: known.filter(f => f.fav), recipe: known.filter(f => f.source === 'recipe'), mine: known.filter(f => f.source === 'mine') }[tab].slice(0, 60);
      return out(shown.length ? box(shown.map(foodRow)) : h`<p class="empty">${{ recent: 'Foods you log show up here. Search above, or scan a barcode.', often: 'Foods you log more than once show up here.', fav: 'Open a food and tap the star to keep it here.', recipe: 'Recipes are made under Foods.', mine: 'Foods you create or correct show up here.' }[tab]}</p>`);
    }
    if (/^\d{8,14}$/.test(q)) { shown = []; return out(h`<p class="empty">This looks like a barcode.</p><button class="btn" data-a="code">Look up ${q}</button>`); }
    const mine = findIn(known, q, f => f.name + ' ' + (f.brand || ''), 8), base = (await searchBasics(q)).filter(f => !mine.some(m => m.id === f.id)); if (my !== turn) return;
    shown = [...mine, ...base]; const m = mine.length;
    out(h`${m ? box(mine.map(foodRow), 'Yours') : ''}${base.length ? box(base.map((f, i) => foodRow(f, i + m)), 'Basic foods') : ''}<div data-net>${q.length > 2 ? h`<p class="empty">Looking for products…</p>` : ''}</div>`);
    if (q.length > 2) { clearTimeout(wait); if (now) return online(); wait = setTimeout(() => online().catch(console.error), 500); }
  }
  async function online() {
    const my = turn, box2 = $('[data-net]', s.el); if (!box2) return; let x;
    try { const found = (await searchOnline(q, S.onlyUS)).filter(f => !shown.some(k => k.id === f.id)); if (my !== turn) return; const from = shown.length; shown = [...shown, ...found]; x = found.length ? box(found.map((f, i) => foodRow(f, i + from)), 'Products') : h`<p class="empty">${shown.length ? 'No more products found.' : 'Nothing found.'}</p>`; }
    catch { if (my !== turn) return; x = h`<p class="empty">${navigator.onLine ? 'The product database does not answer right now.' : 'No internet. Products can only be searched online.'}</p><button class="btn quiet" data-a="online">Try again</button>`; }
    draw(box2, h`${x}<button class="btn quiet" style="margin-top:12px" data-a="make">Not there? Create the food</button>`);
  }
  s.opt.on.code = () => lookUp(q, '', target()); loadBasics(); list();
}

// ---- barcodes
async function lookUp(code, format, to) {
  const s = sheet('Barcode ' + code, h`<p class="empty">Looking it up…</p>`, { low: true, on: { make: () => { s.close(); foodEditor({ code }, f => foodSheet(f, to)); }, again: () => { s.close(); return lookUp(code, format, to); }, scan: () => { s.close(); scanFood(to); } } });
  const say = (t, more) => s.set(h`<div class="stack"><p>${t}</p>${more}<button class="btn quiet" data-a="scan">Scan again</button></div>`);
  try {
    const f = await byBarcode(code, format); if (!s.el.open) return;
    if (f && f.per100?.kcal != null && f.name) { s.close(); return foodSheet(f, to); }
    if (f) { s.close(); toast('The product is known, but its nutrition is missing. Please copy it from the pack.'); return foodEditor({ ...f, code: f.code || code }, x => foodSheet(x, to)); }
    say('Nobody has entered this product yet. Copy the numbers from the pack once, and the next scan finds it.', h`<button class="btn" data-a="make">Create this food</button>`);
  } catch { if (s.el.open) say(navigator.onLine ? 'The product database does not answer right now.' : 'No internet, and this product is not on your phone yet.', h`<button class="btn" data-a="again">Try again</button><button class="btn quiet" data-a="make">Create this food</button>`); }
}
export function scanFood(to = {}) {
  to = { date: at.date, meal: mealNow(), ...to }; let cam, gone = false, lamp = false;
  const got = r => { navigator.vibrate?.(40); s.close(); return lookUp(r.code, r.format, to); };
  const s = sheet('Scan a barcode', h`<div class="stack"><div class="cam"><video playsinline muted autoplay></video><p>Hold the barcode inside the frame</p></div><p class="warn" data-bad hidden></p><div class="two"><label class="btn quiet" style="cursor:pointer">${icon('camera')} Use a photo<input type="file" accept="image/*" hidden data-photo></label><button class="btn quiet" data-a="lamp" hidden>${icon('light')} Light</button></div>
    <form class="stack"><label class="f">Or type the number<input name="code" inputmode="numeric" autocomplete="off" placeholder="Digits under the barcode"></label><button class="btn">Look up</button></form></div>`, {
    closed: () => { gone = true; cam?.stop(); }, on: { lamp: async () => { lamp = !lamp; await cam.torch(lamp); } },
    submit: f => { const c = f.code.value.replace(/\D/g, ''); if (!checkDigitOk(c)) return toast('That number is not a complete barcode. Please check it.'); return got({ code: c, format: '' }); },
    change: async t => { if (!t.matches('[data-photo]') || !t.files[0]) return; const r = await fromPhoto(t.files[0]); t.value = ''; if (r) return got(r); toast('No barcode found in this photo.'); }
  });
  live($('video', s.el), got).then(c => { cam = c; if (gone) c.stop(); else if (c.torch) $('[data-a=lamp]', s.el).hidden = false; }).catch(e => { if (gone) return; $('.cam', s.el).remove(); const b = $('[data-bad]', s.el); b.hidden = false; b.textContent = e.name === 'NotAllowedError' ? 'The camera is not allowed. Allow it in the iPhone settings for this app or Safari, or use a photo.' : 'The camera cannot be used here. Take a photo of the barcode or type the number.'; });
}

// ---- own foods, meals, recipes
export function foodEditor(f, done) {
  const per = f.servings?.[0] || (f.per100 ? ['100 ' + (f.u || 'g'), 100] : ['1 serving', null]), n = f.per100 ? scale(f.per100, per[1]) : {};
  const field = k => { const b = byKey[k]; return h`<label class="f">${k === 'kcal' ? 'Calories' : `${b.name}, ${b.unit}`}<input name="${k}" inputmode="decimal" autocomplete="off" value="${n[k] == null ? '' : +n[k].toFixed(b.dec + 1)}"></label>`; };
  const s = sheet(f.name ? 'Correct this food' : 'New food', h`<form class="stack"><label class="f">Name<input name="name" value="${f.name || ''}" required></label><label class="f">Brand (optional)<input name="brand" value="${f.brand || ''}"></label>
    <div class="two"><label class="f">One serving is<input name="serving" value="${per[0]}" placeholder="1 bar"></label><label class="f">Its weight, g or ml<input name="grams" inputmode="decimal" autocomplete="off" value="${f.noGrams ? '' : per[1] ?? ''}" placeholder="Optional"></label></div>
    <p class="note">Enter the numbers for one serving, as on the pack.</p><div class="two">${['kcal', 'c', 'f', 'p'].map(field)}</div><details><summary>More nutrients</summary><div class="two">${ORDER.filter(k => !['kcal', 'c', 'f', 'p'].includes(k)).map(field)}</div></details>
    <label class="f">Barcode (optional)<input name="code" inputmode="numeric" autocomplete="off" value="${f.code || ''}"></label><button class="btn">Save food</button></form>`, {
    submit: async e => {
      const v = Object.fromEntries(ORDER.map(k => [k, num(e[k].value)])); if (v.kcal == null && v.c != null && v.f != null && v.p != null) v.kcal = 4 * v.c + 9 * v.f + 4 * v.p; if (!(v.kcal >= 0)) return toast('Please enter the calories.');
      const g = num(e.grams.value), w = g > 0 ? g : 100, code = e.code.value.replace(/\D/g, '');
      const x = { id: f.source === 'mine' ? f.id : 'mine:' + newId(), source: 'mine', name: e.name.value.trim(), brand: e.brand.value.trim(), code, img: f.img || '', u: f.u || 'g', noGrams: !(g > 0), servings: [[e.serving.value.trim() || '1 serving', w], ...(g > 0 ? (f.servings || []).slice(1) : [])], per100: Object.fromEntries(ORDER.map(k => [k, v[k] == null ? null : v[k] * 100 / w])) };
      const old = f.source === 'mine' ? await db.get('foods', f.id) : null; await db.put('foods', { ...(old && { used: old.used, last: old.last, fav: old.fav }), ...x }); s.close(); toast('Food saved.'); if (done) done(x); else return refresh(true);
    }
  });
}
const itemRows = items => items.length ? h`<div class="panel list" style="padding:0">${items.map((x, i) => h`<div class="row"><span><strong>${x.name}</strong><small>${size(x)}</small></span><span class="num">${kc(x.n.kcal)}</span><button type="button" class="round" data-a="out" data-i="${i}" aria-label="Remove ${x.name}">${icon('close')}</button></div>`)}</div>` : h`<p class="empty">Nothing in it yet.</p>`;
export function mealEditor(m) {
  const items = [...m.items], show2 = () => { draw($('[data-items]', s.el), itemRows(items)); $('[data-sum]', s.el).textContent = kc(sum(items.map(x => x.n)).kcal || 0) + ' calories'; };
  const s = sheet(m.name ? 'Edit meal' : 'Save as a meal', h`<form class="stack"><label class="f">Name<input name="name" value="${m.name}" required placeholder="Usual breakfast"></label><div data-items></div><b class="num" data-sum></b><button type="button" class="btn quiet" data-a="more">${icon('plus')} Add food</button><button class="btn">Save meal</button></form>`, {
    on: { out: b => { items.splice(b.dataset.i, 1); show2(); }, more: () => addFood({ done: x => { items.push(x); show2(); } }) },
    submit: async f => { if (!items.length) return toast('Please add at least one food.'); await db.put('meals', { id: m.id, name: f.name.value.trim(), items }); s.close(); toast('Meal saved.'); return refresh(true); }
  }); show2();
}
export function recipeEditor(r, done) {
  const items = [...(r.items || [])], f0 = () => $('form', s.el), total = () => sum(items.map(x => x.n)), portions = () => num(f0().portions.value) || 0;
  const show2 = () => { draw($('[data-items]', s.el), itemRows(items)); $('[data-sum]', s.el).textContent = portions() > 0 ? `${kc((total().kcal || 0) / portions())} calories a serving` : ''; };
  const s = sheet(r.name ? 'Edit recipe' : 'New recipe', h`<form class="stack"><label class="f">Name<input name="name" value="${r.name || ''}" required></label><label class="f">Makes how many servings?<input name="portions" inputmode="decimal" autocomplete="off" value="${r.portions || 4}"></label><div data-items></div><b class="num" data-sum></b><button type="button" class="btn quiet" data-a="more">${icon('plus')} Add an ingredient</button><label class="f">Steps or notes<textarea name="notes">${r.notes || ''}</textarea></label><button class="btn">Save recipe</button></form>`, {
    input: () => { $('[data-sum]', s.el).textContent = portions() > 0 ? `${kc((total().kcal || 0) / portions())} calories a serving` : ''; }, on: { out: b => { items.splice(b.dataset.i, 1); show2(); }, more: () => addFood({ done: x => { items.push(x); show2(); } }) },
    submit: async f => {
      const n = portions(); if (!items.length) return toast('Please add at least one ingredient.'); if (!(n > 0)) return toast('Please enter how many servings it makes.'); const t = total();
      const x = { id: r.id || 'recipe:' + newId(), source: 'recipe', name: f.name.value.trim(), brand: '', u: 'g', noGrams: true, servings: [['1 serving', 100]], per100: Object.fromEntries(ORDER.map(k => [k, t[k] == null ? null : t[k] / n])), items, portions: n, notes: f.notes.value };
      const old = await db.get('foods', x.id); await db.put('foods', { ...(old && { used: old.used, last: old.last, fav: old.fav }), ...x }); s.close(); toast('Recipe saved.'); if (done) done(x); else return refresh(true);
    }
  }); show2();
}
export async function foodsView() {
  const known = await db.all('foods'), meals = (await db.all('meals')).sort((a, b) => a.name.localeCompare(b.name)), mine = known.filter(f => f.source === 'mine').sort((a, b) => a.name.localeCompare(b.name)), rec = known.filter(f => f.source === 'recipe').sort((a, b) => a.name.localeCompare(b.name)), k = at.list;
  const rows = { mine: mine.map(f => [f.id, f.name, f.brand || 'Your food', scale(f.per100, f.servings[0][1]).kcal]), recipe: rec.map(f => [f.id, f.name, `${f.portions} ${f.portions === 1 ? 'serving' : 'servings'} · ${f.items.length} ${f.items.length === 1 ? 'ingredient' : 'ingredients'}`, f.per100.kcal]), meals: meals.map(m => [m.id, m.name, m.items.map(x => x.name).join(', '), sum(m.items.map(x => x.n)).kcal]) }[k];
  const TEXT = { mine: ['New food', 'Foods you create or correct are kept here.'], recipe: ['New recipe', 'Put ingredients together once, then log a serving with one tap.'], meals: ['New meal', 'Foods you often eat together can be logged as one meal.'] }[k];
  return {
    html: h`<div class="head"><h1>Foods</h1></div><div class="chips" role="group">${[['mine', 'My foods'], ['recipe', 'Recipes'], ['meals', 'Meals']].map(([v, t]) => h`<button data-a="list" data-v="${v}" aria-pressed="${String(v === k)}">${t}</button>`)}</div>${rows.length ? h`<div class="panel list" style="padding:0">${rows.map(r => h`<button class="row" data-a="open" data-id="${r[0]}"><span><strong>${r[1]}</strong><small>${r[2]}</small></span><span class="num">${kc(r[3])}</span></button>`)}</div>` : h`<p class="empty">${TEXT[1]}</p>`}<div class="stack"><button class="btn" data-a="make">${icon('plus')} ${TEXT[0]}</button><button class="btn quiet" data-a="shop">Shopping list from planned days</button></div>`,
    on: {
      list: b => { at.list = b.dataset.v; return refresh(true); }, make: () => ({ mine: () => foodEditor({}), recipe: () => recipeEditor({}), meals: () => mealEditor({ id: newId(), name: '', items: [] }) })[k](), shop: shopping,
      open: b => { const store = k === 'meals' ? 'meals' : 'foods', x = (k === 'meals' ? meals : known).find(f => f.id === b.dataset.id); menu(x.name, [['Add to diary', async () => { if (k !== 'meals') return foodSheet(x, { date: at.date, meal: mealNow() }); await log(x.items, { date: at.date, meal: mealNow() }); toast(`Added to ${S.meals[mealNow()].toLowerCase()}, ${dayName(at.date).toLowerCase()}.`); }], ['Edit', () => ({ mine: foodEditor, recipe: recipeEditor, meals: mealEditor })[k](x)], ['Delete', async () => { if (await ask(`Delete ${x.name}?`, 'Days on which you already logged it stay as they are.', 'Delete', true)) { await db.del(store, x.id); return refresh(true); } }, true]]); }
    }
  };
}
async function shopping() {
  const a = today(), b = addDays(a, 6), all = (await db.between('entries', a, b)).flatMap(e => e.food?.source === 'recipe' ? e.food.items.map(x => ({ ...x, amount: x.amount * e.amount / e.food.portions })) : e.food ? [e] : []), sums = {};
  for (const x of all) { const s = sums[x.name] ||= { g: 0, n: 0, u: x.food?.u || 'g', loose: false }; if (!x.serving || x.food?.noGrams) { s.loose = true; s.n += x.amount || 1; } else s.g += x.serving[1] * x.amount; }
  const list = Object.entries(sums).sort((x, y) => x[0].localeCompare(y[0]));
  sheet('Shopping list', list.length ? h`<p class="note" style="margin-bottom:10px">Everything logged for today and the next six days.</p><div class="panel">${list.map(([t, s]) => h`<label class="check"><input type="checkbox"><span>${t}</span><small class="num">${s.g ? Math.round(s.g) + ' ' + s.u : ''}${s.loose ? ` ${+s.n.toFixed(1)} ×` : ''}</small></label>`)}</div>` : h`<p class="empty">Plan ahead: go to a coming day in the diary and add food. It is collected here for a week.</p>`);
}

// ---- exercise
async function exercise(date, m) {
  const kg = await weightOn(date) || 75, met = () => EXERCISES.find(x => x.name === form().name.value), form = () => $('form', s.el); let own = !!m, strong = !!m?.sets;
  const s = sheet(m ? 'Exercise' : 'Add exercise', h`<form class="stack"><label class="f">What did you do?<input name="name" list="moves" value="${m?.name || ''}" placeholder="Walking, brisk" autocomplete="off" required><datalist id="moves">${EXERCISES.map(x => h`<option value="${x.name}">`)}</datalist></label><div class="chips" data-hits></div>
    <label class="check"><span>Strength training (sets and reps)</span><input type="checkbox" name="strong" ${strong ? 'checked' : ''}></label><div class="three" data-sets ${strong ? '' : 'hidden'}><label class="f">Sets<input name="sets" inputmode="numeric" value="${m?.sets ?? ''}"></label><label class="f">Reps<input name="reps" inputmode="numeric" value="${m?.reps ?? ''}"></label><label class="f">Weight, ${kgUnit()}<input name="kg" inputmode="decimal" value="${m?.kg ? Math.round(kgOut(m.kg)) : ''}"></label></div>
    <div class="two"><label class="f">Minutes<input name="min" inputmode="decimal" value="${m?.min ?? 30}"></label><label class="f">Calories burned<input name="kcal" inputmode="decimal" value="${m?.kcal ?? ''}"></label></div><p class="note">The estimate uses your body weight (${Math.round(kgOut(kg))} ${kgUnit()}). Use the number from your watch if you have one.</p><button class="btn">${m ? 'Save changes' : 'Add'}</button>${m ? h`<button type="button" class="btn bad" data-a="del">Remove</button>` : ''}</form>`, {
    focus: m ? null : '[name=name]', on: { del: async () => { await db.del('exercise', m.id); s.close(); return refresh(true); }, take: b => { form().name.value = b.textContent; hits(); guess(); } },
    input: t => { if (t.name === 'kcal') own = t.value !== ''; if (t.name === 'name') { own = false; hits(); } if (t.name === 'strong') $('[data-sets]', s.el).hidden = !t.checked; if (t.name !== 'kcal') guess(); },
    submit: async f => { const v = { id: m?.id || newId(), date, name: f.name.value.trim(), min: num(f.min.value) || 0, kcal: num(f.kcal.value) || 0 }; if (f.strong.checked) Object.assign(v, { sets: num(f.sets.value) || 1, reps: num(f.reps.value), kg: num(f.kg.value) ? kgIn(num(f.kg.value)) : null }); await db.put('exercise', v); s.close(); return refresh(true); }
  });
  const guess = () => { const x = met(), min = num(form().min.value); if (!own && x && min) form().kcal.value = burned(x.met, kg, min); };
  const hits = () => { const q = form().name.value, l = q ? findIn(EXERCISES, q, x => x.name, 6) : EXERCISES.slice(0, 6); draw($('[data-hits]', s.el), l.length === 1 && l[0].name === q ? '' : l.map(x => h`<button type="button" data-a="take">${x.name}</button>`)); }; if (!m) hits();
}

// ---- the day's nutrition
export function nutritionDay(d) {
  const g = macrosFor(d.date), c = carbs(d.n) || 0, e = 4 * c + 9 * (d.n.f || 0) + 4 * (d.n.p || 0), share = v => e ? Math.round(v / e * 100) + '%' : '–', per = S.meals.map((m, i) => [m, sum(d.entries.filter(x => mealAt(x.meal) === i).map(x => x.n))]);
  const top = k => [...d.entries].sort((a, b) => (b.n[k] || 0) - (a.n[k] || 0)).filter(x => x.n[k] > 0).slice(0, 5); const limits = [['fib', 'at least'], ['sug', 'at most'], ['sat', 'at most'], ['na', 'at most']].filter(([k]) => S.limits[k]);
  sheet(dayName(d.date, true), h`<div class="stack"><div class="panel stack" style="margin:0"><h2>Where the calories come from</h2><table class="data num"><tr><th></th><th>Eaten</th><th>Goal</th><th>Share</th></tr>${[[carbName(), c, g.c, 4, S.split.c], ['Fat', d.n.f || 0, g.f, 9, S.split.f], ['Protein', d.n.p || 0, g.p, 4, S.split.p]].map(([t, v, goal, k, s]) => h`<tr><td>${t}</td><td>${Math.round(v)} g</td><td>${Math.round(goal)} g</td><td>${share(v * k)} of ${s}%</td></tr>`)}</table></div>
    <div class="panel" style="margin:0"><h2>By meal</h2><table class="data num"><tr><th></th><th>Calories</th><th>Carbs</th><th>Fat</th><th>Protein</th></tr>${per.map(([m, n]) => h`<tr><td>${m}</td><td>${kc(n.kcal || 0)}</td><td>${Math.round(carbs(n) || 0)}</td><td>${Math.round(n.f || 0)}</td><td>${Math.round(n.p || 0)}</td></tr>`)}</table></div>
    ${limits.length ? h`<div class="panel stack num" style="margin:0"><h2>Your limits</h2>${limits.map(([k, t]) => h`<div>${byKey[k].name}: <b>${show(d.n[k] || 0, k)}</b> of ${t} ${S.limits[k]} ${byKey[k].unit}<div class="bar"><i style="width:${pct(d.n[k] || 0, S.limits[k])}%;background:var(--ink)"></i></div></div>`)}</div>` : ''}
    ${label(d.n, 'Everything on this day')}${top('kcal').length ? h`<div class="panel" style="margin:0"><h2>Highest in calories</h2>${top('kcal').map(x => h`<div class="row" style="padding:8px 0"><span>${x.name}</span><span class="num">${kc(x.n.kcal)}</span></div>`)}</div>` : ''}</div>`);
}
