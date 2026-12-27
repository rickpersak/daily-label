# Daily Label

A private food diary for the iPhone Home Screen: scan a barcode, set the serving, done. No account, no server; the diary stays on the phone.

- `app/` is the whole app. It needs no build step: put the folder on any `https` address.
- `python tools/build_basics.py` makes the basic foods from the USDA survey foods; the script says which file it needs.
- `node tests/run.mjs` checks the sums. `node tests/browser.mjs <empty folder>` drives the app in a hidden Edge (serve `app/` on port 8137 first).
- After any change in `app/`, raise `VERSION` in `app/sw.js`, or phones keep the old one.

Product data: [Open Food Facts](https://world.openfoodfacts.org), Open Database License. Basic foods: USDA FoodData Central. Barcode reader: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), MIT License.

Online: https://rickpersak.github.io/daily-label/ comes from the branch `gh-pages`, a copy of `app/`. To publish a change:
`git branch -D gh-pages; git subtree split --prefix app -b gh-pages; git push origin main gh-pages`
