// Where foods come from: the phone, the built-in basic foods, and Open Food Facts.
import { fromOFF, codeForms, sameCode, findIn, ORDER } from './nutri.js';
import { db } from './db.js';
const FIELDS = 'code,product_name,product_name_en,brands,serving_size,serving_quantity,nutriments,image_front_small_url';
let basics;
export const loadBasics = () => basics ||= fetch('data/basics.json').then(r => r.json()).then(rows => rows.map(([name, v, servings]) => ({ id: 'usda:' + name, source: 'usda', name, brand: '', per100: Object.fromEntries(ORDER.map((k, i) => [k, v[i]])), servings, u: 'g' }))).catch(() => { basics = null; return []; });
async function ask(url, ms = 12000) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms);
  try { const r = await fetch(url, { signal: stop.signal }); if (r.status === 404) return null; if (!r.ok) throw new Error('busy ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
/** Own corrections win over the internet. Returns null if nobody knows the code; throws if there is no answer. */
export async function byBarcode(raw, format) {
  const forms = codeForms(raw, format), mine = (await db.all('foods')).filter(f => forms.some(c => sameCode(c, f.code))).sort((a, b) => (b.source === 'mine') - (a.source === 'mine'))[0];
  if (mine) return mine;
  for (const code of forms) { const a = await ask(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`); if (a?.product) return fromOFF({ ...a.product, code: a.product.code || code }); }
  return null;
}
export const searchBasics = async q => findIn(await loadBasics(), q, f => f.name, 8);
export async function searchOnline(q, us = true) {
  const words = q.replace(/[^\p{L}\p{N}%' ]/gu, ' ').trim(); if (!words) return [];
  const hits = (await ask(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(words)}&page_size=60&langs=en&fields=${FIELDS}`))?.hits || [];
  // The search knows no countries, but American and Canadian barcodes begin with 0 when written with 13 digits.
  if (us) { const local = f => /^0\d{12}$/.test(f.code) ? 0 : 1; hits.sort((x, y) => local(x) - local(y)); }
  const seen = new Set();
  return hits.map(fromOFF).filter(f => { const k = (f.name + f.brand + Math.round(f.per100.kcal ?? -1)).toLowerCase(); return f.name && f.per100.kcal != null && !seen.has(k) && seen.add(k); }).slice(0, 30);
}
