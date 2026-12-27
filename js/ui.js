// Small helpers for the page: safe HTML, sheets, messages, icons and charts.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const put = v => v == null || v === false || v === true ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : esc(v);
/** Everything put into h`…` is escaped, unless it came out of h itself. */
export const h = (s, ...v) => new Safe(s.reduce((a, t, i) => a + t + (i < v.length ? put(v[i]) : ''), ''));
export const $ = (q, r = document) => r.querySelector(q);
export const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const PATHS = { left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', more: 'M5 12h.01M12 12h.01M19 12h.01', diary: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5', chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', food: 'M12 8c-2-3-7-2-7 3 0 4 3 9 5 9 1 0 1-.6 2-.6s1 .6 2 .6c2 0 5-5 5-9 0-5-5-6-7-3zM12 8c0-2 1-4 3-5', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M13.5 9v6M16 9v6', star: 'M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.500L4 9.700l5.6-.7z', light: 'M13 3L6 13h5l-1 8 7-10h-5z', bolt: 'M13 3L6 13h5l-1 8 7-10h-5z', camera: 'M4 8h4l1.5-2h5L16 8h4v11H4zM12 16a3 3 0 100-6 3 3 0 000 6z', edit: 'M5 19l1-4L16 5l3 3L9 18z', run: 'M3 12h4l3-7 4 14 3-7h4', drop: 'M12 4c3 4 6 7 6 10a6 6 0 01-12 0c0-3 3-6 6-10z', check: 'M5 13l4 4L19 7', pot: 'M5 10h14v6a3 3 0 01-3 3H8a3 3 0 01-3-3zM3 10h18M9 6h6' };
export const icon = (n, fill) => h`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${fill ? h`style="fill:currentColor"` : ''}><path d="${PATHS[n]}"/></svg>`;

let hush;
export function toast(text) { const t = $('#toast'); t.textContent = text; try { t.popover = 'manual'; t.hidePopover(); t.showPopover(); } catch { /* older phones: it lies under an open sheet */ } t.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => { t.classList.remove('on'); setTimeout(() => { try { if (!t.classList.contains('on')) t.hidePopover(); } catch { /* as above */ } }, 200); }, 2600); }
const guard = async f => { try { await f(); } catch (e) { console.error(e); toast(e?.name === 'QuotaExceededError' ? 'The phone is out of space. Nothing was saved.' : 'That did not work. Please try again.'); } };
/** Clicks on [data-a] go to on[a]. The same button cannot run twice at once. */
export function wire(root, get) {
  const busy = new Set();
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); const f = b && root.contains(b) && get().on?.[b.dataset.a]; if (!f || busy.has(b)) return; busy.add(b); guard(() => f(b, e)).finally(() => busy.delete(b)); });
  for (const t of ['input', 'change']) root.addEventListener(t, e => { const f = get()[t]; if (f) guard(() => f(e.target, e)); });
  root.addEventListener('submit', e => { e.preventDefault(); const f = get().submit; if (f) guard(() => f(e.target, e)); });
}
export function sheet(title, body, opt = {}) {
  const d = document.createElement('dialog'); if (opt.low) d.className = 'low'; d.setAttribute('aria-label', title);
  d.innerHTML = put(h`<header><h2>${title}</h2>${opt.tools}<button class="round" data-a="x" aria-label="Close">${icon('close')}</button></header><div class="body">${body}</div>`);
  const s = { el: d, body: $('.body', d), opt, close: v => d.open && d.close(v), set: x => { s.body.innerHTML = put(x); }, tools: x => { $$('header>:not(h2):not([data-a=x])', d).forEach(e => e.remove()); $('header h2', d).insertAdjacentHTML('afterend', put(x)); } };
  opt.on = { x: () => s.close(), ...opt.on }; wire(d, () => opt);
  d.addEventListener('click', e => { if (e.target === d && opt.low) s.close(); });
  s.done = new Promise(ok => d.addEventListener('close', () => { opt.closed?.(); d.remove(); ok(d.returnValue); }));
  document.body.append(d); d.showModal(); if (!opt.focus) { s.body.tabIndex = -1; s.body.style.outline = 'none'; s.body.focus(); } else $(opt.focus, d)?.focus();
  return s;
}
export const ask = (title, text, yes, bad) => { const s = sheet(title, h`<div class="stack"><p>${text}</p><button class="btn ${bad ? 'bad' : ''}" data-a="yes">${yes}</button><button class="btn quiet" data-a="x">Cancel</button></div>`, { low: true, on: { yes: () => s.close('yes') } }); return s.done.then(v => v === 'yes'); };
export const menu = (title, items) => { const s = sheet(title, h`<div class="panel list" style="padding:0">${items.filter(Boolean).map(([t, , bad], i) => h`<button class="row ${bad ? 'over' : ''}" data-a="go" data-i="${i}"><span>${t}</span></button>`)}</div>`, { low: true, on: { go: async b => { const f = items.filter(Boolean)[b.dataset.i][1]; s.close(); await f(); } } }); };
export const draw = (el, x) => { el.innerHTML = put(x); };
export const options = (list, at) => list.map((t, i) => h`<option value="${i}" ${i === at ? 'selected' : ''}>${t}</option>`);

/** One chart: bars or a line over days. points: { x: text, long: text, y: number|null }. A tap names the day. */
export function chart(points, { kind = 'bar', goal = null, unit = '', color = 'var(--act)', dec = 0, zero = kind === 'bar' } = {}) {
  const W = 340, H = 170, L = 38, B = 20, T = 8, w = W - L, hh = H - B - T, ys = points.map(p => p.y).filter(v => v != null);
  if (!ys.length) return h`<p class="empty">Nothing recorded in this time yet.</p>`;
  let lo = zero ? 0 : Math.min(...ys, ...(goal != null ? [goal] : [])), hi = Math.max(...ys, ...(goal != null ? [goal] : [])); if (!zero) { const m = Math.max((hi - lo) * 0.15, 0.5); lo -= m; hi += m; }
  const raw = (hi - lo) / 3 || 1, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step - 1e-9) * step;
  const X = i => L + w * (i + 0.5) / points.length, Y = v => T + hh * (1 - (v - lo) / (hi - lo)), ticks = []; for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
  const bw = Math.min(24, w / points.length - 2), every = Math.ceil(points.length / 7), known = points.map((p, i) => [i, p.y]).filter(p => p[1] != null);
  const marks = kind === 'bar' ? known.map(([i, y]) => { const top = Y(y), r = Math.min(4, bw / 2, Y(lo) - top); return h`<path fill="${color}" d="M${X(i) - bw / 2} ${Y(lo)}V${top + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${Y(lo)}z"/>`; })
    : h`<path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" d="M${known.map(([i, y]) => X(i).toFixed(1) + ' ' + Y(y).toFixed(1)).join('L')}"/>${known.length < 32 ? known.map(([i, y]) => h`<circle cx="${X(i)}" cy="${Y(y)}" r="4" fill="${color}" stroke="var(--panel)" stroke-width="2"/>`) : ''}`;
  const last = known.at(-1)[0], say = p => `${p.long}: ${p.y == null ? 'nothing recorded' : (+p.y.toFixed(dec)).toLocaleString() + ' ' + unit}`;
  return h`<p class="read num" data-read>${say(points[last])}</p><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${kind === 'bar' ? 'Bars' : 'Line'} by day, ${known.length} days recorded">
    ${ticks.map(v => h`<line class="grid" x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${(+v.toFixed(2)).toLocaleString()}</text>`)}${marks}
    ${goal != null ? h`<line class="goal" x1="${L}" x2="${W}" y1="${Y(goal)}" y2="${Y(goal)}"/>` : ''}${points.map((p, i) => i % every === 0 ? h`<text x="${X(i)}" y="${H - 5}" text-anchor="middle">${p.x}</text>` : '')}
    ${points.map((p, i) => h`<rect x="${L + w * i / points.length}" y="0" width="${w / points.length}" height="${H}" fill="transparent" data-say="${say(p)}"/>`)}</svg>${goal != null ? h`<p class="note">Dashed line: your goal, ${(+goal.toFixed(dec)).toLocaleString()} ${unit}</p>` : ''}`;
}
document.addEventListener('pointerdown', e => tell(e)); document.addEventListener('pointermove', e => tell(e));
function tell(e) { const r = e.target.closest?.('[data-say]'); if (r) r.closest('svg').previousElementSibling.textContent = r.dataset.say; }
export const table = (head, rows) => h`<details><summary>Show as a table</summary><table class="data num"><tr>${head.map(t => h`<th>${t}</th>`)}</tr>${rows.map(r => h`<tr>${r.map(t => h`<td>${t}</td>`)}</tr>`)}</table></details>`;
export async function hand(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
