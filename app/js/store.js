// Settings, goals and the sums that several screens need.
import { db } from './db.js';
import { ymd, toDate, addDays, sum, plan, macroGrams, inFiveWeeks } from './nutri.js';
export const DEFAULTS = { meals: ['Breakfast', 'Lunch', 'Dinner', 'Snacks'], units: 'us', countExercise: true, netCarbs: false, onlyUS: true, profile: null, kcal: 2000, split: { c: 50, f: 30, p: 20 }, byDay: {}, limits: { fib: 28, na: 2300, sat: 20, sug: null }, waterMl: 2000, fastHours: 16, targetKg: null, lastBackup: null };
export const S = { ...DEFAULTS };
export const at = { tab: 'diary', date: ymd(new Date()), days: 7, what: 'weight', list: 'mine' };
export const today = () => ymd(new Date());
export async function loadSettings() { Object.assign(S, structuredClone(DEFAULTS), await db.kv('settings', {})); }
export async function save(change) { Object.assign(S, change); await db.setKv('settings', { ...S }); }
export const us = () => S.units === 'us';
export const kgOut = kg => us() ? kg * 2.20462262 : kg, kgIn = v => us() ? v / 2.20462262 : v, kgUnit = () => us() ? 'lb' : 'kg';
export const cmOut = cm => us() ? cm / 2.54 : cm, cmIn = v => us() ? v * 2.54 : v, cmUnit = () => us() ? 'in' : 'cm';
export const mlOut = ml => us() ? ml / 29.5735 : ml, mlIn = v => us() ? v * 29.5735 : v, mlUnit = () => us() ? 'fl oz' : 'ml';
export const kcalFor = date => S.byDay[toDate(date).getDay()] || S.kcal;
export const macrosFor = date => macroGrams(kcalFor(date), S.split);
export const carbs = n => S.netCarbs && n.c != null ? Math.max(0, n.c - (n.fib || 0)) : n.c;
export const carbName = () => S.netCarbs ? 'Net carbs' : 'Carbs';
export const mealAt = i => Math.min(i, S.meals.length - 1);
export function dayName(date, long) {
  const t = today(); if (!long && date === t) return 'Today'; if (!long && date === addDays(t, -1)) return 'Yesterday'; if (!long && date === addDays(t, 1)) return 'Tomorrow';
  return toDate(date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
export const mealNow = () => { const t = new Date().getHours(), n = S.meals.length; return n === 4 ? (t < 11 ? 0 : t < 15 ? 1 : t >= 17 && t < 22 ? 2 : 3) : Math.min(n - 1, Math.floor(t / 24 * n)); };
export async function weightOn(date) { const w = (await db.all('measures')).filter(m => m.type === 'weight' && m.date <= date).sort((a, b) => a.date < b.date ? 1 : -1)[0]; return w?.value ?? S.profile?.kg ?? null; }
export async function planNow() { const p = S.profile; return p ? plan({ ...p, age: new Date().getFullYear() - p.born, kg: await weightOn(today()) }) : null; }
export async function day(date) {
  const [entries, moves, info] = await Promise.all([db.on('entries', date), db.on('exercise', date), db.get('days', date)]);
  entries.sort((a, b) => a.ts - b.ts); const n = sum(entries.map(e => e.n)), burnt = moves.reduce((a, m) => a + (m.kcal || 0), 0), goal = kcalFor(date);
  return { date, entries, moves, info: info || { id: date, water: 0, note: '', done: false }, n, eaten: n.kcal || 0, burnt, goal, left: goal - (n.kcal || 0) + (S.countExercise ? burnt : 0) };
}
/** Weight in five weeks if every day were like this one; null without a profile. */
export async function forecast(d) { const p = await planNow(), kg = await weightOn(d.date); return p && kg ? inFiveWeeks(kg, d.eaten, p.keep + d.burnt) : null; }
