#!/usr/bin/env python3
"""Fill catalog gaps with curated tracks, preserving the original audit."""
import argparse, collections, datetime, json, pathlib, random, re, time, unicodedata, urllib.request, urllib.parse, urllib.error
p=argparse.ArgumentParser();p.add_argument('--seconds',type=int,default=240);a=p.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]
def read(name):return json.loads((root/name).read_text())
def write(name,value):
    dst=root/name; tmp=dst.with_suffix('.tmp')
    tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n');tmp.replace(dst)
original=read('catalog/session-index.json')
mapping=read('catalog/itunes-mx-mapping.json')['records']
curated=read('catalog/replacement-candidates.json')
out='catalog/replacement-audit.json';playable='catalog/playable-tracks.json'
state=read(out) if (root/out).exists() else {'schema_version':'1.0.0','storefront':'MX','replacements':[],'artist_groups_checked':[],'track_queries_checked':[],'requests':0,'exhausted':False}
target={'mexico':300,'japan':200,'latin_spain':200,'international':300}
matched=[t for t in original if mapping.get(t['id'],{}).get('status')=='matched']
counts=collections.Counter(t['region'] for t in matched)
used_ids={mapping[t['id']]['track_id'] for t in matched}
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKD',s or '').casefold() if unicodedata.category(c)[0] in 'LN')
def core(s):
    return norm(re.sub(r'\s*[\[(](?:feat\.?|ft\.?|remaster(?:ed)?|single version|album version)[^\])]*[\])]|\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?.*$','',s or '',flags=re.I))
alias=curated['artist_aliases']
canonical={}
for k,v in alias.items():
    for n in [k]+v:canonical[norm(n)]=norm(k)
def artistkey(s):return canonical.get(norm(s),norm(s))
def key(t,a):return core(t)+'|'+artistkey(a)
used_keys=set()
for t in original:
    # A replacement must be a different song, including the candidates that failed earlier.
    used_keys.add(key(t['title'],t['artist']))
    r=mapping.get(t['id'],{})
    if r.get('provider_title') and r.get('provider_artist'):used_keys.add(key(r['provider_title'],r['provider_artist']))
for r in state['replacements']:
    counts[r['region']]+=1;used_ids.add(r['provider']['track_id']);used_keys.add(key(r['title'],r['artist']))
def missing(region):return max(0,target[region]-counts[region])
def save():
    state['updated_at']=datetime.datetime.now(datetime.timezone.utc).isoformat()
    state['summary']={'original_playable':len(matched),'replacements':len(state['replacements']),'total_playable':sum(counts.values()),'remaining':sum(missing(r) for r in target),'by_region':{r:{'available':counts[r],'target':n,'remaining':missing(r)} for r,n in target.items()},'requests':state['requests']}
    write(out,state)
    print(json.dumps(state['summary'],ensure_ascii=False),flush=True)
def preview(r):
    u=urllib.parse.urlparse(r.get('previewUrl') or '')
    return u.scheme=='https' and (u.hostname in ('audio-ssl.itunes.apple.com','audio.itunes.apple.com') or (u.hostname or '').endswith('.mzstatic.com'))
def match(c,r):
    if r.get('kind')!='song' or not isinstance(r.get('trackId'),int) or r['trackId'] in used_ids or not preview(r) or not r.get('trackViewUrl'):return False
    if core(c['title'])!=core(r.get('trackName')):return False
    if re.search(r'karaoke|tribute|backing track|instrumental|live at|en vivo',r.get('collectionName',''),re.I):return False
    actual=r.get('artistName','')
    pieces=[actual]+re.split(r',| & | and | feat\.? | featuring | with ',actual,flags=re.I)
    if not any(artistkey(c['artist'])==artistkey(v) for v in pieces):return False
    try:year=int(r.get('releaseDate','')[:4])
    except ValueError:return False
    return 1900<=year<=datetime.datetime.now(datetime.timezone.utc).year and key(r.get('trackName'),actual) not in used_keys
def choose(c,rs):
    if not missing(c['region']) or key(c['title'],c['artist']) in used_keys:return False
    possible=[r for r in rs if match(c,r)]
    if not possible:return False
    # Prefer earlier provider editions. Store date as provisional, never as verified original release.
    r=min(possible,key=lambda x:(x['releaseDate'],x['trackId']))
    item={'id':'itunes-'+str(r['trackId']),'title':r['trackName'],'artist':c['artist'],'region':c['region'],'year':int(r['releaseDate'][:4]),'verifiedYear':False,'year_source':'provider_release_date_unverified','provider':{'name':'iTunes','track_id':r['trackId'],'store_url':r['trackViewUrl'],'provider_title':r['trackName'],'provider_artist':r['artistName'],'provider_release_date':r['releaseDate'],'album':r.get('collectionName'),'preview_available':True}}
    state['replacements'].append(item);counts[c['region']]+=1;used_ids.add(r['trackId']);used_keys.add(key(c['title'],c['artist']));used_keys.add(key(r['trackName'],r['artistName']));return True
start=time.monotonic();last=0.
class Stop(Exception):pass
def search(params):
    global last
    if time.monotonic()-start>=a.seconds:raise Stop()
    time.sleep(max(0,3.25-(time.monotonic()-last)));last=time.monotonic()
    state['requests']+=1
    url='https://itunes.apple.com/search?'+urllib.parse.urlencode({'country':'MX','media':'music','entity':'song',**params})
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'LaRokolaCatalogAudit/1.0','Accept':'application/json'})
        with urllib.request.urlopen(req,timeout=15) as r:result=json.load(r)['results']
        if not isinstance(result,list):raise ValueError('invalid results')
        return result
    except (OSError,ValueError,KeyError) as e:
        print('API failure: '+str(e),flush=True);raise Stop()
def make_playable():
    rows=[]
    for t in matched:
        r=mapping[t['id']]
        rows.append({**t,'provider':{'name':'iTunes','track_id':r['track_id'],'store_url':r['store_url'],'provider_release_date':r.get('provider_release_date'),'preview_available':True}})
    rows.extend(state['replacements'])
    if len(rows)!=1000 or len({t['provider']['track_id'] for t in rows})!=1000:raise ValueError('Playable catalog is not 1000 unique track IDs')
    if collections.Counter(t['region'] for t in rows)!=target:raise ValueError('Region quotas do not match')
    write(playable,{'schema_version':'1.0.0','storefront':'MX','count':1000,'tracks':rows,'note':'Original audit preserved; replacement years are provisional provider edition dates, not independently verified original years.'})
try:
    groups=collections.defaultdict(list)
    for c in curated['candidates']:groups[(c['region'],c['artist'])].append(c)
    order=list(groups);random.Random(42).shuffle(order)
    checked=set(state['artist_groups_checked'])
    for region,artist in order:
        g=region+'|'+artist
        if not missing(region) or g in checked:continue
        term=alias.get(artist,[artist])[0] if alias.get(artist) else artist
        rs=search({'term':term,'attribute':'artistTerm','limit':200})
        added=0
        for c in groups[(region,artist)]:
            if choose(c,rs):added+=1
            if added>=3 or not missing(region):break
        state['artist_groups_checked'].append(g);save()
    checked_tracks=set(state['track_queries_checked'])
    candidates=list(curated['candidates']);random.Random(43).shuffle(candidates)
    for c in candidates:
        k=c['region']+'|'+key(c['title'],c['artist'])
        if not missing(c['region']) or k in checked_tracks or key(c['title'],c['artist']) in used_keys:continue
        terms=[c['title']+' '+c['artist']]
        if alias.get(c['artist']):terms.insert(0,c['title']+' '+alias[c['artist']][0])
        for term in dict.fromkeys(terms):
            if choose(c,search({'term':term,'limit':30})):break
        state['track_queries_checked'].append(k);save()
    state['exhausted']=any(missing(r) for r in target)
except Stop:pass
finally:
    save()
    if not state['summary']['remaining']:make_playable()
