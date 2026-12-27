// Pure sums: nutrients, goals, dates and barcodes. No page, no storage, so tests/run.mjs can check it.
export const NUTRIENTS = [
  // key, name, unit, decimals, daily value (US label, adults), indent on the label
  ['kcal', 'Calories', '', 0, 2000, 0], ['p', 'Protein', 'g', 1, 50, 0], ['c', 'Total carbs', 'g', 1, 275, 0], ['f', 'Total fat', 'g', 1, 78, 0],
  ['fib', 'Fiber', 'g', 1, 28, 1], ['sug', 'Total sugars', 'g', 1, null, 1], ['sat', 'Saturated fat', 'g', 1, 20, 1], ['chol', 'Cholesterol', 'mg', 0, 300, 0],
  ['na', 'Sodium', 'mg', 0, 2300, 0], ['k', 'Potassium', 'mg', 0, 4700, 0], ['ca', 'Calcium', 'mg', 0, 1300, 0], ['fe', 'Iron', 'mg', 1, 18, 0],
  ['vc', 'Vitamin C', 'mg', 0, 90, 0], ['va', 'Vitamin A', 'µg', 0, 900, 0], ['vd', 'Vitamin D', 'µg', 1, 20, 0], ['mono', 'Monounsaturated fat', 'g', 1, null, 1], ['poly', 'Polyunsaturated fat', 'g', 1, null, 1]];
export const ORDER = NUTRIENTS.map(n => n[0]);
export const LABEL_ORDER = ['f', 'sat', 'poly', 'mono', 'chol', 'na', 'c', 'fib', 'sug', 'p', 'vd', 'ca', 'fe', 'k', 'va', 'vc'];
export const byKey = Object.fromEntries(NUTRIENTS.map(([key, name, unit, dec, dv, indent]) => [key, { key, name, unit, dec, dv, indent }]));

export const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
export const scale = (per100, grams) => Object.fromEntries(ORDER.map(k => [k, per100?.[k] == null ? null : per100[k] * grams / 100]));
export function sum(list) {
  const out = Object.fromEntries(ORDER.map(k => [k, null]));
  for (const n of list) for (const k of ORDER) if (n?.[k] != null) out[k] = (out[k] ?? 0) + n[k];
  return out;
}
export const show = (v, key) => v == null ? '–' : (+v.toFixed(byKey[key]?.dec ?? 0)).toLocaleString();

// ---- dates, always local
const two = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export function streak(dates, today) {
  const have = new Set(dates); let n = 0, d = have.has(today) ? today : addDays(today, -1);
  while (have.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

// ---- goals
export const ACTIVITY = [['Mostly sitting', 1.2], ['Lightly active', 1.375], ['Active', 1.55], ['Very active', 1.725]];
export const KCAL_PER_KG = 7700;
export const floorFor = sex => sex === 'm' ? 1500 : 1200;
/** Calories a day from the profile (Mifflin-St Jeor). rate: kilograms a week, negative to lose. */
export function plan({ sex, age, cm, kg, activity, rate }) {
  if (![age, cm, kg].every(v => v > 0)) return null;
  const rest = 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : sex === 'f' ? -161 : -78);
  const keep = rest * (activity || 1.2); const wanted = keep + (age < 18 ? 0 : rate || 0) * KCAL_PER_KG / 7;
  const floor = floorFor(sex); const kcal = Math.round(Math.max(wanted, Math.min(floor, keep)) / 10) * 10;
  return { rest: Math.round(rest), keep: Math.round(keep), kcal, floored: wanted < floor };
}
export const macroGrams = (kcal, split) => ({ c: kcal * split.c / 400, f: kcal * split.f / 900, p: kcal * split.p / 400 });
export const inFiveWeeks = (kg, eaten, burned) => kg + (eaten - burned) * 35 / KCAL_PER_KG;
export const burned = (met, kg, minutes) => Math.round(met * kg * minutes / 60);

// ---- barcodes
export function checkDigitOk(code) {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  let s = 0; const d = [...code].map(Number), last = d.pop();
  d.reverse().forEach((n, i) => { s += n * (i % 2 ? 1 : 3); });
  return (10 - s % 10) % 10 === last;
}
/** The short code on small American packs, written out in full. */
export function expandUpcE(code) {
  if (!/^[01]\d{7}$/.test(code)) return null;
  const [n, a, b, c, d, e, f, x] = code;
  const body = f <= '2' ? a + b + f + '0000' + c + d + e : f === '3' ? a + b + c + '00000' + d + e : f === '4' ? a + b + c + d + '00000' + e : a + b + c + d + e + '0000' + f;
  const full = n + body + x; return checkDigitOk(full) ? full : null;
}
/** The ways one code may be written, the likeliest first. */
export function codeForms(raw, format = '') {
  const code = String(raw).replace(/\D/g, ''); const out = [];
  if (/upc-?e/i.test(format)) { const full = expandUpcE(code); if (full) out.push('0' + full, full); }
  if (code.length === 12) out.push('0' + code, code);
  else if (code.length === 13 && code[0] === '0') out.push(code, code.slice(1));
  else out.push(code);
  if (code.length === 8 && !out.some(c => c.length > 8)) { const full = expandUpcE(code); if (full) out.push('0' + full); }
  return [...new Set(out)];
}
export const sameCode = (a, b) => !!a && !!b && String(a).replace(/^0+/, '') === String(b).replace(/^0+/, '');

// ---- a product of Open Food Facts as a food of this app
const OFF = { p: 'proteins', c: 'carbohydrates', f: 'fat', fib: 'fiber', sug: 'sugars', sat: 'saturated-fat', mono: 'monounsaturated-fat', poly: 'polyunsaturated-fat' };
const OFF_MG = { chol: 'cholesterol', na: 'sodium', k: 'potassium', ca: 'calcium', fe: 'iron', vc: 'vitamin-c' }; const OFF_UG = { va: 'vitamin-a', vd: 'vitamin-d' };
export function fromOFF(p) {
  if (!p) return null;
  const n = p.nutriments || {}, read = end => {
    const v = k => num(n[k + end]), o = {};
    for (const k in OFF) o[k] = v(OFF[k]);
    for (const k in OFF_MG) o[k] = v(OFF_MG[k]) == null ? null : v(OFF_MG[k]) * 1e3;
    for (const k in OFF_UG) o[k] = v(OFF_UG[k]) == null ? null : v(OFF_UG[k]) * 1e6;
    if (o.na == null && v('salt') != null) o.na = v('salt') * 400;
    const kj = v('energy-kj') ?? v('energy');
    o.kcal = v('energy-kcal') ?? (kj != null ? kj / 4.184 : null);
    if (o.kcal == null && o.p != null && o.c != null && o.f != null) o.kcal = 4 * o.p + 4 * o.c + 9 * o.f;
    return o;
  };
  let per100 = read('_100g'), servings = [], noGrams = false;
  const q = num(p.serving_quantity), text = String(p.serving_size || '').trim(), u = /\d\s*(ml|cl|l|fl)\b/i.test(text) ? 'ml' : 'g';
  if (q > 0) servings.push([text && !/^[\d.,]+\s*(g|ml)$/i.test(text) ? text : `1 serving (${+q.toFixed(1)} ${u})`, q]);
  if (per100.kcal == null) { const s = read('_serving'); if (s.kcal != null) { if (q > 0) per100 = Object.fromEntries(ORDER.map(k => [k, s[k] == null ? null : s[k] * 100 / q])); else { per100 = s; servings = [['1 serving', 100]]; noGrams = true; } } }
  const brands = (Array.isArray(p.brands) ? p.brands : String(p.brands || '').split(',')).map(b => b.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ').trim()).filter(Boolean);
  const brand = (brands[0] || '').replace(/(^|\s)\S/g, c => c.toUpperCase());
  return { id: 'off:' + p.code, code: String(p.code || ''), source: 'off', name: (p.product_name || p.product_name_en || '').trim(), brand: brand.toLowerCase() === (p.product_name || '').trim().toLowerCase() ? '' : brand, per100, servings, u, noGrams, img: p.image_front_small_url || '' };
}
/** Something in a product's numbers that cannot be right: these entries are written by volunteers. */
export function doubtful(per100) {
  const { kcal, p, c, f } = per100; if (kcal == null) return 'no calories are listed';
  if (kcal > 905 || [p, c, f].some(v => v > 100.5) || (p || 0) + (c || 0) + (f || 0) > 105) return 'the numbers add up to more than the food weighs';
  if (p != null && c != null && f != null) { const made = 4 * p + 4 * c + 9 * f; if (Math.abs(made - kcal) > Math.max(60, kcal * 0.35)) return 'calories do not fit the carbs, fat and protein'; }
  return '';
}

/** Foods whose words all begin with what was typed; short, plain names first. */
export function findIn(list, query, nameOf = f => f.name, limit = 25) {
  const words = query.toLowerCase().split(/[^a-z0-9%]+/i).filter(Boolean); if (!words.length) return [];
  const one = w => w.length > 3 ? w.replace(/(ies|es|s)$/, '') : w, hits = [];
  for (const f of list) {
    const name = nameOf(f).toLowerCase(), parts = []; let score = name.length / 40, ok = true;
    // The databases write "Fish, salmon, raw": a word that opens such a part counts almost like the first one.
    name.split(',').forEach((seg, i) => seg.split(/[^a-z0-9%]+/i).filter(Boolean).forEach((p, j, all) => parts.push([p, i * 0.35 + j, all.length === 1])));
    for (const w of words) {
      let best = null; for (const [p, at, alone] of parts) if (p.startsWith(one(w))) { const v = at + (one(p) === one(w) ? 0 : 1.5) - (alone && p !== name ? 0.3 : 0); if (best == null || v < best) best = v; }
      if (best == null) { ok = false; break; } score += best;
    }
    if (ok) hits.push([score - (/\b(raw|cooked|whole)$/.test(name) ? 0.4 : 0) - (words.length > 1 && name.startsWith(words.join(' ')) ? 0.5 : 0) - (parts.length === words.length ? 0.6 : 0), f]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(h => h[1]);
}
