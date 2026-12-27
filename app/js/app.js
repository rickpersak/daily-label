// Starts the app and shows one of the four sections.
import { $, h, icon, wire, draw, toast } from './ui.js';
import { loadSettings, at, today } from './store.js';
import { diary, foodsView, scanFood } from './log.js';
import { progress } from './progress.js';
import { more } from './more.js';
const VIEWS = { diary, progress, foods: foodsView, more }, TABS = [['diary', 'Diary', 'diary'], ['progress', 'Progress', 'chart'], ['scan', 'Scan', 'scan'], ['foods', 'Foods', 'food'], ['more', 'More', 'gear']];
let current = {}, turn = 0, born = today();
/** Draws the open section again. keep: stay at the same place on the page. */
export async function refresh(keep) {
  const my = ++turn, v = await VIEWS[at.tab](); if (my !== turn) return; const y = scrollY; current = v; draw($('#view'), v.html);
  draw($('#tabs'), h`${TABS.map(([k, t, i]) => h`<button data-a="${k}" class="${k === 'scan' ? 'scan' : ''}" ${k === at.tab ? h`aria-current="page"` : ''}>${icon(i)}${t}</button>`)}`); scrollTo(0, keep ? y : 0);
}
const go = tab => () => { if (tab === 'diary' && at.tab === 'diary') at.date = today(); at.tab = tab; return refresh(); };
wire($('#view'), () => current); wire($('#tabs'), () => ({ on: { diary: go('diary'), progress: go('progress'), foods: go('foods'), more: go('more'), scan: () => scanFood({ date: at.tab === 'diary' ? at.date : today() }) } }));
// Left open overnight, the diary moves on to the new day.
document.addEventListener('visibilitychange', () => { if (!document.hidden && born !== today()) { if (at.date === born) at.date = today(); born = today(); if (!document.querySelector('dialog[open]')) refresh(); } });
try { await loadSettings(); await refresh(); } catch (e) { console.error(e); draw($('#view'), h`<p class="empty">The diary could not be opened. Close the app and open it again. Private browsing windows cannot keep a diary.</p>`); }
if ('serviceWorker' in navigator && !/[?&]nosw/.test(location.search)) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
