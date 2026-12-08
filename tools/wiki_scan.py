# Collects every animal's fur pictures from theHunter: COTW Wiki (CC BY-SA) into wiki-raw.json
import json, re, time, urllib.request, urllib.parse
from bs4 import BeautifulSoup
API = 'https://thehuntercotw.fandom.com/api.php'
UA = {'User-Agent': 'TEAMDNGL-Grind-Tracker/1.0 (github.com/heyyitznathh-cyber)'}
def get(params):
    params = dict(params, format='json', formatversion='2')
    for k in range(4):
        try:
            req = urllib.request.Request(API + '?' + urllib.parse.urlencode(params), headers=UA)
            return json.load(urllib.request.urlopen(req, timeout=30))
        except Exception:
            time.sleep(2 + k * 3)
    return {}
def hires(u):
    return re.sub(r'/revision/latest/(scale-to-width-down|smart|thumbnail|zoom-crop|top-crop|fixed-aspect-ratio)[^?]*', '/revision/latest', u or '')
sp_list = json.load(open('tools/species.json'))
out = {}
for d in sp_list:
    sp = d['sp']
    words = re.sub(r"['’]", '', sp).split()
    names = [sp] + d['aliases'] + [' '.join(words[k:]) for k in range(1, len(words))]
    page = None
    for nm in names:
        r = get({'action': 'parse', 'prop': 'text', 'page': nm, 'redirects': 1})
        if r.get('parse'):
            page = r['parse']; break
    if not page:
        r = get({'action': 'opensearch', 'search': sp, 'limit': 1})
        if isinstance(r, list) and len(r) > 1 and r[1]:
            page = get({'action': 'parse', 'prop': 'text', 'page': r[1][0], 'redirects': 1}).get('parse')
    rec = {'page': page['title'] if page else None, 'imgs': [], 'files': []}
    if page:
        html = page['text'] if isinstance(page['text'], str) else page['text'].get('*', '')
        soup = BeautifulSoup(html, 'html.parser')
        h2 = h = ''
        for el in soup.find_all(['h2', 'h3', 'h4', 'img']):
            if el.name != 'img':
                t = ' '.join(el.get_text(' ').split())
                if el.name == 'h2': h2, h = t, ''
                else: h = t
                continue
            if el.find_parent('noscript'): continue
            u = el.get('data-src') or el.get('src') or ''
            if not u or u.startswith('data:'): continue
            cap = ''
            n = el
            for _ in range(6):
                n = n.parent
                if n is None: break
                c = n.select_one('.lightbox-caption, .gallerytext, figcaption, .thumbcaption')
                if c: cap = ' '.join(c.get_text(' ').split()); break
            rec['imgs'].append({'h2': h2, 'h': h, 'cap': cap, 'name': el.get('data-image-name') or el.get('alt') or '', 'u': hires(u)})
    seen = set()
    for nm in names + ([rec['page']] if rec['page'] else []):
        w = re.sub(r"['’]", '', nm).replace('-', ' ').split()
        if not w: continue
        for pre in {'_'.join(w), ''.join(w), w[0] + ''.join(x.lower() for x in w[1:]), '_'.join([w[0]] + [x.lower() for x in w[1:]])}:
            if pre in seen: continue
            seen.add(pre)
            r = get({'action': 'query', 'list': 'allimages', 'aiprefix': pre, 'ailimit': 500, 'aiprop': 'url|size'})
            for im in (r.get('query') or {}).get('allimages', []):
                if not any(f['name'] == im['name'] for f in rec['files']):
                    rec['files'].append({'name': im['name'], 'u': im['url'], 'w': im.get('width'), 'h': im.get('height')})
    out[sp] = rec
    print(sp, rec['page'], len(rec['imgs']), len(rec['files']), flush=True)
    time.sleep(0.3)
json.dump(out, open('wiki-raw.json', 'w'), indent=0)
