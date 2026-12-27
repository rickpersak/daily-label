"""Builds app/data/basics.json from the survey foods of the USDA. Values are per 100 g; portions are household measures in grams.
Put FoodData_Central_survey_food_json_<date>.zip from https://fdc.nal.usda.gov/download-datasets/ into tools/raw/survey/survey.zip first."""
import json, os, re, zipfile
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
KEYS = ['208', '203', '205', '204', '291', '269', '606', '601', '307', '306', '301', '303', '401', '320', '328', '645', '646']   # same order as ORDER in app/js/nutri.js
UNKNOWN = r',?\s*(NFS|NS as to [^,;]*)'      # NFS, NS: whoever was asked did not know more
with zipfile.ZipFile('tools/raw/survey/survey.zip') as z: found = json.loads(z.read(z.infolist()[0]))['SurveyFoods']
foods = {}
for x in sorted(found, key=lambda x: (len(re.findall(UNKNOWN, x['description'])), len(x['description']))):
    name = re.sub(r'\s+', ' ', re.sub(UNKNOWN, '', x['description'])).strip(' ,;')
    name = re.sub(r'^Soybean curd', 'Tofu (soybean curd)', name)
    n = {a['nutrient']['number']: a.get('amount') for a in x['foodNutrients']}
    if not name or name.lower() in foods or n.get('208') is None: continue
    portions, usual = [], next((m['gramWeight'] for m in x.get('foodPortions') or [] if m.get('portionDescription') == 'Quantity not specified'), None)
    for m in sorted(x.get('foodPortions') or [], key=lambda m: m.get('sequenceNumber', 99)):
        t = re.sub(UNKNOWN, '', m.get('portionDescription') or '').strip(' ,')
        if t and t != 'Quantity not specified' and not t.startswith('Guideline') and m.get('gramWeight') and t not in [p[0] for p in portions]: portions.append([t, round(m['gramWeight'], 1)])
    if usual:      # first the measure that comes closest to what people usually eat, or the app would offer a cup of butter
        near = min(portions, key=lambda p: abs(p[1] - usual), default=None)
        if near and abs(near[1] - usual) <= usual * .25: portions.remove(near); portions.insert(0, near)
        else: portions.insert(0, ['Usual portion', round(usual, 1)])
    foods[name.lower()] = [name, [None if n.get(k) is None else round(n[k], 2) for k in KEYS], portions[:8]]
rows = sorted(foods.values(), key=lambda r: (len(r[0]), r[0]))
json.dump(rows, open('app/data/basics.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(found), 'in the file,', len(rows), 'kept,', os.path.getsize('app/data/basics.json') // 1000, 'KB')
