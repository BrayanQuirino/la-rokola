#!/usr/bin/env python3
"""Resume a catalog ID audit using iTunes Mexico. Stores metadata only."""
import argparse, collections, datetime, json, pathlib, re, time, unicodedata, urllib.request, urllib.parse, urllib.error
parser=argparse.ArgumentParser()
parser.add_argument('--max-requests',type=int,default=0,help='0 means no request limit for this run')
parser.add_argument('--seconds',type=int,default=0,help='stop cleanly after this many seconds')
args=parser.parse_args()
ROOT=pathlib.Path(__file__).resolve().parents[1]
INDEX=ROOT/'catalog/session-index.json'
OUT=ROOT/'catalog/itunes-mx-mapping.json'
tracks=json.loads(INDEX.read_text())
byid={t['id']:t for t in tracks}
state=json.loads(OUT.read_text()) if OUT.exists() else {'schema_version':'1.0.0','storefront':'MX','records':{},'artist_queries_completed':[],'pilot_checked':False,'total_requests':0}
records=state['records']
start=time.monotonic(); last=0.; requests=0
class StopBatch(Exception):pass
def utc():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def save():
    counts=collections.Counter(r['status'] for r in records.values())
    state['updated_at']=utc()
    state['summary']={'catalog_tracks':len(tracks),'mapped_with_preview':counts['matched'],'no_preview':counts['no_preview'],'no_exact_match':counts['no_match'],'pending':len(tracks)-len(records),'requests':state['total_requests']}
    tmp=OUT.with_suffix('.tmp');tmp.write_text(json.dumps(state,ensure_ascii=False,indent=2)+'\n');tmp.replace(OUT)
def query(kind,params):
    global last,requests
    if (args.max_requests and requests>=args.max_requests) or (args.seconds and time.monotonic()-start>=args.seconds):raise StopBatch()
    time.sleep(max(0,3.25-(time.monotonic()-last)))
    last=time.monotonic();requests+=1;state['total_requests']+=1
    url='https://itunes.apple.com/'+kind+'?'+urllib.parse.urlencode({'country':'MX',**params})
    req=urllib.request.Request(url,headers={'User-Agent':'LaRokolaCatalogAudit/1.0','Accept':'application/json'})
    try:
        with urllib.request.urlopen(req,timeout=15) as r: data=json.load(r)
        if not isinstance(data.get('results'),list):raise ValueError('invalid API result')
        return data['results']
    except urllib.error.HTTPError as e:
        print(f'API HTTP {e.code}; checkpoint saved, resume later',flush=True);raise StopBatch()
    except (OSError,ValueError) as e:
        print(f'API failure {e}; checkpoint saved, resume later',flush=True);raise StopBatch()
def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s or '').casefold() if unicodedata.category(c)[0] in 'LN')
def title(s):
    return norm(re.sub(r'\s*[\[(](?:feat\.?|ft\.?|remaster(?:ed)?|single version|album version)[^\])]*[\])]|\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?.*$','',s or '',flags=re.I))
def artist_match(t,r):
    expected=[t['artist'],(t.get('localized') or {}).get('artist_ja')]
    actual=r.get('artistName','')
    pieces=[actual]+re.split(r',| & | and | feat\.? | featuring | with ',actual,flags=re.I)
    return any(norm(a)==norm(b) for a in expected if a for b in pieces if b)
def match(t,r):
    if r.get('kind')!='song' or not isinstance(r.get('trackId'),int):return False
    if re.search(r'karaoke|tribute|backing track',r.get('collectionName',''),re.I):return False
    titles=[t['title'],(t.get('localized') or {}).get('title_ja')]
    return any(title(a)==title(r.get('trackName','')) for a in titles if a) and artist_match(t,r)
def preview(r):
    u=urllib.parse.urlparse(r.get('previewUrl') or '')
    return u.scheme=='https' and (u.hostname in ('audio-ssl.itunes.apple.com','audio.itunes.apple.com') or (u.hostname or '').endswith('.mzstatic.com'))
def choose(t,rs):
    matches=[r for r in rs if match(t,r)]
    if not matches:return None
    def score(r):
        try: yr=int(r.get('releaseDate','')[:4])
        except ValueError:yr=9999
        return (not preview(r),abs(yr-t['year']),yr,r['trackId'])
    return min(matches,key=score)
def put(t,r,method):
    if r is None:
        records[t['id']]={'status':'no_match','checked_at':utc(),'method':method}
        return
    records[t['id']]={'status':'matched' if preview(r) else 'no_preview','track_id':r['trackId'],'provider_title':r.get('trackName'),'provider_artist':r.get('artistName'),'album':r.get('collectionName'),'provider_release_date':r.get('releaseDate'),'store_url':r.get('trackViewUrl'),'preview_available':preview(r),'checked_at':utc(),'method':method}
def report():
    save();s=state['summary'];print(f"requests={requests} mapped={s['mapped_with_preview']} no_preview={s['no_preview']} no_match={s['no_exact_match']} pending={s['pending']}",flush=True)
try:
    if not state['pilot_checked']:
        pilot=[t for t in tracks if (t.get('provider') or {}).get('track_id')]
        rs=query('lookup',{'id':','.join(str(t['provider']['track_id']) for t in pilot),'entity':'song'})
        lookup={r.get('trackId'):r for r in rs}
        for t in pilot:
            r=lookup.get(t['provider']['track_id'])
            if r and r.get('kind')=='song':put(t,r,'verified_pilot_lookup')
        state['pilot_checked']=True;report()
    groups=collections.defaultdict(list)
    for t in tracks:groups[t['artist']].append(t)
    done=set(state['artist_queries_completed'])
    # Look up artists with multiple songs first; recover several IDs using one search.
    for artist,group in sorted(groups.items(),key=lambda x:(-len(x[1]),x[0])):
        pending=[t for t in group if t['id'] not in records]
        if len(pending)<2 or artist in done:continue
        rs=query('search',{'term':artist,'media':'music','entity':'song','attribute':'artistTerm','limit':200})
        for t in pending:
            r=choose(t,rs)
            if r and preview(r):put(t,r,'artist_batch')
        state['artist_queries_completed'].append(artist);report()
    for t in tracks:
        if t['id'] in records:continue
        loc=t.get('localized') or {}
        terms=[t['title']+' '+t['artist']]
        if t['region']=='japan' and loc.get('title_ja') and loc.get('artist_ja'):terms.insert(0,loc['title_ja']+' '+loc['artist_ja'])
        best=None
        for term in dict.fromkeys(terms):
            rs=query('search',{'term':term,'media':'music','entity':'song','limit':30})
            found=choose(t,rs)
            if found:best=found
            if found and preview(found):break
        put(t,best,'track_search');report()
except StopBatch:pass
finally:report()
