// node tests/staples.mjs : what the search shows first for everyday words.
import fs from 'node:fs'; import { findIn } from '../app/js/nutri.js';
const L = JSON.parse(fs.readFileSync(new URL('../app/data/basics.json', import.meta.url))).map(r => ({ name: r[0], kcal: r[1][0], s: r[2][0] }));
for (const q of process.argv[2] ? process.argv.slice(2) : ['banana', 'apple', 'egg', 'eggs', 'milk', 'whole milk', 'butter', 'olive oil', 'salmon', 'avocado', 'orange', 'strawberries', 'tomato', 'ground beef', 'almonds', 'ice cream', 'potato', 'onion', 'tofu', 'sugar', 'white bread', 'chicken breast', 'rice', 'white rice', 'coffee', 'bacon', 'cheese', 'cheddar', 'pasta', 'broccoli', 'peanut butter', 'beer', 'pizza', 'oatmeal', 'carrot', 'steak', 'shrimp', 'yogurt', 'chips', 'cookie'])
  console.log(q.padEnd(15), findIn(L, q, f => f.name, 4).map(f => `${f.name} ${Math.round(f.kcal)}${f.s ? ' (' + f.s.join(' ') + ')' : ''}`).join(' | '));
