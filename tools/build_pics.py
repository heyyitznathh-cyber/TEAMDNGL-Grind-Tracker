import json,re
raw=json.load(open('wiki-raw.json'))
sps=json.load(open('tools/species.json'))
import unicodedata
def up(x): return re.sub(r'[^A-Z]','',unicodedata.normalize('NFD',x).upper().replace('PSUEDO','PSEUDO')).replace('GREY','GRAY')
def key(x):
    x=re.sub(r'\(.*?\)','',x); x=re.sub(r'(?i)^fabled\s+','',x); x=re.sub(r'(?i)\bvariation\s*\d+','',x)
    k=up(x); return k[:-1] if k.endswith('S') and len(k)>3 else k
NOISE=r'(FEMALE|MALE|RIGHTSIDE|LEFTSIDE|RIGHT|LEFT|SIDE|FRONT|BACK|VARIATION\d*|MUTATIONS?|FABLED|GREATONE|QUESTEXCLUSIVE|VERSION\d*|NEW|OLD|\d+)'
BAD=re.compile(r'ICON|SHOTSCHEME|SCHEME|NEEDZONE|ZONE|DISTRIBUTION|TRACK|CALLER|CALL|SOUND|LOGO|BADGE|LODGE|PELT|TROPHY|SCENT|INGAME|USAGE|CLOSEUP|HALLOWEEN')
def capparse(c):
    m=re.match(r'^(.*?)(?:\s+Variation\s+(\d+))?\s*-\s*(Right|Left|Front|Back)(?:\s+Side)?',c,re.I)
    return (m.group(1) if m else c).strip(),(int(m.group(2)) if m and m.group(2) else 1),(m.group(3).lower() if m else 'right')
def prefixes(sp,rec,aliases):
    w=re.sub(r"['’]",'',sp).replace('-',' ').split()
    names=[sp]+aliases+([rec['page']] if rec['page'] else [])
    return sorted({up(n) for n in names if up(n)},key=len,reverse=True)
def furfiles(rec,pres):
    out=[]
    for f in rec['files']:
        n=re.sub(r'\.(png|jpe?g|webp|gif)$','',f['name'],flags=re.I);N=up(n.replace('(Quest Exclusive)','').replace('(QuestExclusive)',''))
        p=next((p for p in pres if N.startswith(p)),None)
        if p is None: continue
        rest=N[len(p):]
        if BAD.search(rest) or not rest: continue
        out.append(dict(f,N=N,rest=rest,go=bool(re.search('FABLED|GREATONE',rest)),fem='FEMALE' in rest,fur=re.sub(NOISE,'',rest)))
    return out
def main_pic(rec,pres,go=False):
    best=None
    for f in rec['files']:
        n=re.sub(r'\.(png|jpe?g|webp|gif)$','',f['name'],flags=re.I);N=up(n)
        for p in pres:
            if go and N in (p+'GO',p+'GREATONE'): return f['u']
            if not go and N==p and best is None: best=f['u']
    if not go:
        for i in rec['imgs']:
            if not i['h2'] or i['h2']==rec['page']: return i['u']
    return best
res={};miss=[];stand=[]
for d in sps:
    sp=d['sp'];rec=raw[sp];pres=prefixes(sp,rec,d['aliases']);ff=furfiles(rec,pres)
    rare=d['rare'] or ['Albino','Melanistic','Leucistic','Piebald']
    if rec['page'] and not any(len(t)>=3 and up(t) not in ('DEER','BEAR','THE') and up(t) in up(rec['page']) for t in re.split(r"[\s\-']+",sp+' '+' '.join(d['aliases']))): rec=dict(rec,page=None,imgs=[],files=[]); pres=prefixes(sp,rec,d['aliases']); ff=furfiles(rec,pres)
    R={'page':rec['page'],'main':main_pic(rec,pres),'gomain':main_pic(rec,pres,True),'rare':{},'go':{}}
    for go,lst in ((False,rare),(True,d['go'])):
        for fur in lst:
            fk=key(fur);gal=[]
            for im in rec['imgs']:
                h2=im['h2'].lower();h=im['h'].lower();cap=im['cap']
                if not cap or 'rarity' in h2: continue
                f,v,side=capparse(cap);isgo=('great one' in h2) or ('great one' in h) or f.lower().startswith('fabled')
                if isgo!=go or key(f)!=fk: continue
                fem='female' in h or 'female' in cap.lower()
                gal.append(((0 if fem else 4)+(2 if side in('right','front') else 0)+(1 if v==1 else 0),im['u']))
            gal.sort(key=lambda x:-x[0])
            fl=[x for x in ff if x['go']==go and (x['fur']==fk or x['fur']==fk+'S' or (x['fur'][:-1]==fk and x['fur'].endswith('S')))]
            fl.sort(key=lambda x:(x['fem'],'LEFT' in x['rest'],len(x['N'])))
            urls=[]
            for u in [u for s,u in gal if s>=4]+[x['u'] for x in fl if not x['fem']]+[u for s,u in gal]+[x['u'] for x in fl]:
                if u not in urls: urls.append(u)
            stand=False
            if not urls:
                fb=(R['gomain'] or R['main']) if go else R['main']
                if fb: urls=[fb];stand=True
                else: miss.append(f"{sp}: {'GO ' if go else ''}{fur}")
            (R['go'] if go else R['rare'])[fur]={'u':urls[:4],'stand':stand}
    res[sp]=R
json.dump(res,open('wiki-pics.json','w'),separators=(',',':'))
tot=sum(len(v['rare'])+len(v['go']) for v in res.values())
print(tot,'tiles,',len(miss),'with no wiki picture of that fur');print(miss)
print('no main:',[k for k,v in res.items() if not v['main']])
