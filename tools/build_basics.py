"""Builds app/data/basics.json from the USDA answers in tools/raw. Values are per 100 g; portions are household measures in grams."""
import glob, json, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
KEYS = ['208', '203', '205', '204', '291', '269', '606', '601', '307', '306', '301', '303', '401', '320', '328', '645', '646']   # same order as ORDER in app/js/nutri.js
STAPLES = ['Banana, raw', 'Apple, raw', 'Egg, whole, raw', 'Milk, whole', 'Rice, white, cooked', 'Olive oil', 'Chicken breast', 'Potato', 'Salmon', 'Broccoli', 'Bread, white', 'Oatmeal', 'Butter', 'Cheese, Cheddar',
           'Yogurt', 'Pizza', 'Coffee', 'Beer', 'Peanut butter', 'Avocado', 'Orange', 'Strawberries', 'Carrots', 'Tomatoes', 'Ground beef', 'Bacon', 'Tuna', 'Shrimp', 'Almonds', 'Pasta', 'Cookie', 'Ice cream', 'Chocolate', 'Potato chips', 'Onions', 'Spinach', 'Tofu', 'Honey', 'Sugar', 'Ketchup']
foods = {}
for f in sorted(glob.glob('tools/raw/q*.json')):
    try: found = json.load(open(f, encoding='utf-8'))['foods']
    except (KeyError, ValueError): print('missing:', f); continue
    for x in found:
        n = {a['nutrientNumber']: a.get('value') for a in x['foodNutrients']}
        if n.get('208') is None: continue
        portions = []
        for m in sorted(x.get('foodMeasures') or [], key=lambda m: m.get('rank', 99)):
            t = re.sub(r', NS as to .*', '', m.get('disseminationText') or '').strip()
            if t and t != 'Quantity not specified' and m.get('gramWeight') and t not in [p[0] for p in portions]: portions.append([t, round(m['gramWeight'], 1)])
        name = re.sub(r',? NFS$', '', x['description'].strip())
        if 'NS as to' in name or name in foods and not x['description'].endswith('NFS'): continue      # NS: the survey did not know more; the plain food is there as well
        foods[name] = [name, [None if n.get(k) is None else round(n[k], 2) for k in KEYS], portions[:7]]
rows = sorted(foods.values(), key=lambda r: (len(r[0]), r[0]))
json.dump(rows, open('app/data/basics.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'foods,', os.path.getsize('app/data/basics.json') // 1000, 'KB; staples not found:', [s for s in STAPLES if not any(r[0].lower().startswith(s.lower()) for r in rows)])
