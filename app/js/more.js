// More: profile, goals, settings, backup.
import { h, $, $$, icon, sheet, ask, toast, options, hand, draw } from './ui.js';
import { db } from './db.js';
import { S, save, loadSettings, today, us, kgOut, kgIn, kgUnit, mlOut, mlIn, mlUnit, cmOut, cmIn, planNow, weightOn, macrosFor, DEFAULTS } from './store.js';
import { ACTIVITY, NUTRIENTS, num, plan, show, ymd, daysBetween, addDays } from './nutri.js';
import { refresh } from './app.js';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const line = (a, t, v) => h`<button class="row" data-a="${a}"><span>${t}</span><span class="num" style="color:var(--soft);font-weight:500">${v}</span>${icon('right')}</button>`;
export async function more() {
  const since = S.lastBackup ? daysBetween(S.lastBackup, today()) : null, any = (await db.all('entries')).length > 0;
  return {
    html: h`<div class="head"><h1>More</h1></div>${any && (since == null || since > 13) ? h`<p class="warn" style="margin-bottom:14px">${since == null ? 'You have no backup yet.' : `Your last backup is ${since} days old.`} The diary is only on this phone, so save a copy now and then.</p>` : ''}
    <div class="panel list" style="padding:0">${line('profile', 'Profile and weight goal', S.profile ? '' : 'Not filled in')}${line('goals', 'Calories and macros', `${show(S.kcal, 'kcal')} · ${S.split.c}/${S.split.f}/${S.split.p}`)}${line('week', 'Different goals by weekday', Object.values(S.byDay).some(Boolean) ? 'On' : 'Off')}${line('limits', 'Fiber, sugar, sodium, water', '')}</div>
    <div class="panel list" style="padding:0">${line('meals', 'Meals of the day', S.meals.length)}${line('settings', 'Units and options', us() ? 'US' : 'Metric')}</div>
    <div class="panel list" style="padding:0">${line('backup', 'Save a backup', S.lastBackup || 'Never')}${line('restore', 'Restore a backup', '')}${line('csv', 'Export the diary as a table', 'CSV')}</div>
    <div class="panel list" style="padding:0">${line('about', 'About and sources', '')}</div><input type="file" accept=".json,application/json" hidden data-file>`,
    on: { profile, goals, week, limits, meals, settings, about, csv, backup, restore: () => $('[data-file]').click() },
    change: async t => { if (t.matches('[data-file]') && t.files[0]) { const f = t.files[0]; t.value = ''; await restore(f); } }
  };
}
export function profile() {
  const p = S.profile || {}, kg0 = weightOn(today()), RATES = us() ? [[-0.907, 'Lose 2 lb a week'], [-0.68, 'Lose 1.5 lb a week'], [-0.454, 'Lose 1 lb a week'], [-0.227, 'Lose half a pound a week'], [0, 'Keep my weight'], [0.227, 'Gain half a pound a week'], [0.454, 'Gain 1 lb a week']] : [[-0.9, 'Lose 0.9 kg a week'], [-0.7, 'Lose 0.7 kg a week'], [-0.5, 'Lose 0.5 kg a week'], [-0.25, 'Lose 0.25 kg a week'], [0, 'Keep my weight'], [0.25, 'Gain 0.25 kg a week'], [0.5, 'Gain 0.5 kg a week']];
  const near = r => RATES.reduce((a, x, i) => Math.abs(x[0] - r) < Math.abs(RATES[a][0] - r) ? i : a, 0), inch = p.cm ? Math.round(p.cm / 2.54) : null; let kg = null;
  const read = f => ({ sex: f.sex.value, born: num(f.born.value), cm: us() ? (num(f.ft.value) || 0) * 30.48 + (num(f.inch.value) || 0) * 2.54 : num(f.cm.value), activity: ACTIVITY[f.activity.value][1], rate: RATES[f.rate.value][0], kg: num(f.kg.value) ? kgIn(num(f.kg.value)) : null });
  const calc = () => { const v = read($('form', s.el)), age = new Date().getFullYear() - v.born, r = v.born > 1900 && age > 0 ? plan({ ...v, age }) : null; draw($('[data-plan]', s.el), r ? h`<div class="panel label num" style="margin:0"><div class="big"><span>Calories a day<small>about ${show(r.keep, 'kcal')} keep your weight</small></span><b>${show(r.kcal, 'kcal')}</b></div>${age < 18 ? h`<p class="note">Under 18 this app only works out the calories that keep your weight. For anything else, ask a doctor.</p>` : r.floored ? h`<p class="note">Your goal would need less than is sensible without a doctor, so this is the lowest the app suggests. It will take a little longer.</p>` : h`<p class="note">An estimate. Adjust it when your weight tells you more.</p>`}</div>` : ''); return r; };
  const s = sheet('Profile and weight goal', h`<form class="stack"><label class="f">Sex, for the energy formula<select name="sex"><option value="f" ${p.sex === 'f' ? 'selected' : ''}>Female</option><option value="m" ${p.sex === 'm' ? 'selected' : ''}>Male</option><option value="x" ${!p.sex || p.sex === 'x' ? 'selected' : ''}>Average of both</option></select></label>
    <div class="two"><label class="f">Year of birth<input name="born" inputmode="numeric" value="${p.born || ''}" placeholder="1990"></label><label class="f">Weight now, ${kgUnit()}<input name="kg" inputmode="decimal"></label></div>${us() ? h`<div class="two"><label class="f">Height, feet<input name="ft" inputmode="numeric" value="${inch ? Math.floor(inch / 12) : ''}"></label><label class="f">and inches<input name="inch" inputmode="numeric" value="${inch ? inch % 12 : ''}"></label></div>` : h`<label class="f">Height, cm<input name="cm" inputmode="decimal" value="${p.cm ? Math.round(p.cm) : ''}"></label>`}
    <label class="f">Your normal day, without exercise<select name="activity">${options(ACTIVITY.map(a => a[0]), Math.max(0, ACTIVITY.findIndex(a => a[1] === p.activity)))}</select></label><label class="f">Goal<select name="rate">${options(RATES.map(r => r[1]), near(p.rate ?? 0))}</select></label><label class="f">Goal weight, ${kgUnit()} (optional)<input name="target" inputmode="decimal" value="${S.targetKg ? kgOut(S.targetKg).toFixed(1).replace('.0', '') : ''}"></label><div data-plan></div><button class="btn">Use this goal</button></form>`, {
    input: calc, change: calc, submit: async f => { const v = read(f), r = calc(); if (!r || v.born > new Date().getFullYear() - 5 || v.cm < 90 || v.cm > 250 || v.kg < 25 || v.kg > 400) return toast('Please check year of birth, height and weight.'); const t = num(f.target.value); await db.put('measures', { id: 'weight:' + today(), type: 'weight', date: today(), value: v.kg }); await save({ profile: v, kcal: r.kcal, targetKg: t ? kgIn(t) : null }); s.close(); toast(`Your goal is ${show(r.kcal, 'kcal')} calories a day.`); return refresh(true); }
  });
  kg0.then(v => { if (v) $('[name=kg]', s.el).value = kgOut(v).toFixed(1).replace('.0', ''); calc(); });
}
function goals() {
  const PRE = [['Balanced', 50, 30, 20], ['More protein', 40, 30, 30], ['Low carb', 25, 45, 30], ['Keto', 5, 70, 25]];
  const now = () => { const f = $('form', s.el), k = num(f.kcal.value) || 0, v = ['c', 'f', 'p'].map(x => num(f[x].value) || 0), t = v[0] + v[1] + v[2]; $('[data-sum]', s.el).textContent = t === 100 ? `${Math.round(k * v[0] / 400)} g carbs, ${Math.round(k * v[1] / 900)} g fat, ${Math.round(k * v[2] / 400)} g protein` : `Together ${t}%. It has to be 100%.`; return { k, v, ok: t === 100 }; };
  const s = sheet('Calories and macros', h`<form class="stack"><label class="f">Calories a day<input name="kcal" inputmode="numeric" value="${S.kcal}"></label><div class="chips">${PRE.map((p, i) => h`<button type="button" data-a="pre" data-i="${i}">${p[0]}</button>`)}</div><div class="three"><label class="f">Carbs, %<input name="c" inputmode="numeric" value="${S.split.c}"></label><label class="f">Fat, %<input name="f" inputmode="numeric" value="${S.split.f}"></label><label class="f">Protein, %<input name="p" inputmode="numeric" value="${S.split.p}"></label></div><b class="num" data-sum></b><button class="btn">Save</button></form>`, {
    input: now, on: { pre: b => { const f = $('form', s.el), p = PRE[b.dataset.i]; [f.c.value, f.f.value, f.p.value] = p.slice(1); now(); } },
    submit: async () => { const { k, v, ok } = now(); if (!ok) return toast('Carbs, fat and protein have to make 100%.'); if (k < 1000 || k > 8000) return toast('Please choose between 1,000 and 8,000 calories.'); await save({ kcal: Math.round(k), split: { c: v[0], f: v[1], p: v[2] } }); s.close(); return refresh(true); }
  }); now();
}
function week() {
  const s = sheet('Goals by weekday', h`<form class="stack"><p class="note">Leave a day empty to use your normal goal of ${show(S.kcal, 'kcal')}.</p>${[1, 2, 3, 4, 5, 6, 0].map(d => h`<label class="f">${DAYS[d]}<input name="d${d}" inputmode="numeric" value="${S.byDay[d] || ''}" placeholder="${S.kcal}"></label>`)}<button class="btn">Save</button></form>`, { submit: async f => { const v = {}; for (let d = 0; d < 7; d++) { const k = num(f['d' + d].value); if (k != null) { if (k < 1000 || k > 8000) return toast(`${DAYS[d]}: please choose between 1,000 and 8,000.`); v[d] = Math.round(k); } } await save({ byDay: v }); s.close(); return refresh(true); } });
}
function limits() {
  const F = [['fib', 'Fiber, at least, g'], ['sug', 'Sugars, at most, g'], ['sat', 'Saturated fat, at most, g'], ['na', 'Sodium, at most, mg']];
  const s = sheet('Other daily goals', h`<form class="stack">${F.map(([k, t]) => h`<label class="f">${t}<input name="${k}" inputmode="decimal" value="${S.limits[k] ?? ''}"></label>`)}<label class="f">Water, ${mlUnit()}<input name="w" inputmode="decimal" value="${Math.round(mlOut(S.waterMl))}"></label><button class="btn">Save</button></form>`, { submit: async f => { await save({ limits: Object.fromEntries(F.map(([k]) => [k, num(f[k].value) || null])), waterMl: num(f.w.value) > 0 ? mlIn(num(f.w.value)) : S.waterMl }); s.close(); return refresh(true); } });
}
function meals() {
  const s = sheet('Meals of the day', h`<form class="stack"><p class="note">Three to six meals. Leave a name empty to drop it; its foods move to the last meal.</p>${Array.from({ length: 6 }, (_, i) => h`<label class="f">Meal ${i + 1}<input name="m${i}" maxlength="24" value="${S.meals[i] || ''}"></label>`)}<button class="btn">Save</button></form>`, { submit: async f => { const v = Array.from({ length: 6 }, (_, i) => f['m' + i].value.trim()).filter(Boolean); if (v.length < 3) return toast('Please keep at least three meals.'); await save({ meals: v }); s.close(); return refresh(true); } });
}
function settings() {
  const box = (k, t) => h`<label class="check"><span>${t}</span><input type="checkbox" name="${k}" ${S[k] ? 'checked' : ''}></label>`;
  const s = sheet('Units and options', h`<form class="stack"><label class="f">Units<select name="units"><option value="us" ${us() ? 'selected' : ''}>Pounds, inches, fluid ounces</option><option value="metric" ${us() ? '' : 'selected'}>Kilograms, centimeters, milliliters</option></select></label>${box('countExercise', 'Add calories burned with exercise to what is left')}${box('netCarbs', 'Show net carbs (carbs without fiber)')}${box('onlyUS', 'Show products sold in the US first')}</form>`, { change: async () => { const f = $('form', s.el); await save({ units: f.units.value, countExercise: f.countExercise.checked, netCarbs: f.netCarbs.checked, onlyUS: f.onlyUS.checked }); return refresh(true); } });
}
async function backup() {
  const data = {}; for (const k of db.stores) data[k] = await db.all(k);
  if (await hand(`daily-label-${today()}.json`, 'application/json', JSON.stringify({ app: 'daily-label', version: 1, saved: new Date().toISOString(), data }))) { await save({ lastBackup: today() }); toast('Backup handed over. Keep it in Files or iCloud.'); return refresh(true); }
}
async function restore(file) {
  let d; try { d = JSON.parse(await file.text()); } catch { return toast('This file cannot be read.'); }
  if (d?.app !== 'daily-label' || !Array.isArray(d.data?.entries) || Object.entries(d.data).some(([k, l]) => db.stores.includes(k) && (!Array.isArray(l) || l.some(x => !x || x.id == null)))) return toast('This is not a backup of this app.');
  if (!await ask('Replace everything on this phone?', `The backup of ${new Date(d.saved).toLocaleDateString()} holds ${d.data.entries.length} diary entries. What is in the app now will be gone.`, 'Replace', true)) return;
  await db.replace(d.data); await loadSettings(); toast('Backup restored.'); return refresh();
}
async function csv() {
  const all = (await db.all('entries')).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.meal - b.meal || a.ts - b.ts); if (!all.length) return toast('The diary is still empty.');
  const cell = v => { let t = String(v ?? ''); if (/^[=+\-@]/.test(t) && !/^-?[\d.]+$/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const rows = [['Date', 'Meal', 'Food', 'Brand', 'Amount', 'Serving', ...NUTRIENTS.map(n => n[1] + (n[2] ? ` (${n[2]})` : ''))], ...all.map(e => [e.date, S.meals[Math.min(e.meal, S.meals.length - 1)], e.name, e.brand, e.amount, e.serving?.[0], ...NUTRIENTS.map(n => e.n[n[0]] == null ? '' : +e.n[n[0]].toFixed(2))])];
  await hand(`diary-${today()}.csv`, 'text/csv', '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'));
}
function about() {
  sheet('About', h`<div class="stack"><p>Daily Label is a private food diary. Everything you enter stays on this phone. Only search words and barcodes go out, to look up products.</p><p>Products and their pictures come from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener" style="color:var(--act)">Open Food Facts</a>, written by volunteers (data: Open Database License, pictures: CC BY-SA). Compare with the pack when a number looks odd.</p><p>Basic foods come from USDA FoodData Central. The barcode reader is zxing-wasm (MIT License).</p><p class="note">Calories, goals and forecasts are estimates and no medical advice.</p></div>`, { low: true });
}
