"""One-time, resumable metadata corroboration. No audio or preview retrieval.
Run locally from repository root:
 python catalog/acquisition/verify_musicbrainz.py --limit 10
 python catalog/acquisition/verify_musicbrainz.py
The API is limited to one request per second. The default cache is outside docs/.
"""
import argparse, glob, json, pathlib, re, time, unicodedata, urllib.parse, urllib.request, urllib.error
ROOT=pathlib.Path(__file__).resolve().parents[1]
def normalized(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold()) if c.isalnum())
def qphrase(s):
    return '"'+s.replace('\\','\\\\').replace('"','\\"')+'"'
def alternate(title, localized):
    return list(dict.fromkeys(s for s in (title,localized) if s))
def atomic(path,data):
    tmp=path.with_suffix('.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');tmp.replace(path)
def request(query):
    u='https://musicbrainz.org/ws/2/recording?'+urllib.parse.urlencode({'query':query,'fmt':'json','limit':100})
    r=urllib.request.Request(u,headers={'User-Agent':'LaRokola/0.4 (metadata verification; https://github.com/BrayanQuirino/la-rokola)','Accept':'application/json'})
    with urllib.request.urlopen(r,timeout=40) as response:return json.load(response)
def verify(track):
    titles=alternate(track['title'],track['localized'].get('title_ja'))
    artists=alternate(track['artist']['name'],track['localized'].get('artist_ja'))
    query='('+' OR '.join('recording:'+qphrase(t) for t in titles)+') AND ('+' OR '.join('artistname:'+qphrase(a) for a in artists)+')'
    d=request(query);results=[]
    for r in d.get('recordings',[]):
        credit=[a for a in r.get('artist-credit',[]) if isinstance(a,dict)]
        names=[a.get('name','') for a in credit]+[a.get('artist',{}).get('name','') for a in credit]
        if normalized(r.get('title','')) not in {normalized(t) for t in titles}:continue
        if not ({normalized(n) for n in names}&{normalized(a) for a in artists}):continue
        if re.search(r'\b(live|remix|instrumental|karaoke|demo|edit|alternate|acoustic|re-recorded)\b',r.get('disambiguation',''),re.I):continue
        date=r.get('first-release-date','')
        if not re.match(r'^\d{4}',date):continue
        official=[{'id':rel.get('id'),'title':rel.get('title'),'date':rel.get('date'),'status':rel.get('status')} for rel in r.get('releases',[]) if rel.get('status','').lower()=='official']
        results.append({'recording_id':r['id'],'title':r['title'],'artist_credit':[a.get('name') for a in credit],'first_release_date':date,'url':'https://musicbrainz.org/recording/'+r['id'],'official_releases':official[:8]})
    years=sorted({int(x['first_release_date'][:4]) for x in results})
    # No automatic choice when multiple possible recordings or truncated search.
    if not results:status='no_exact_match'
    elif d.get('count',0)>100:status='truncated_search'
    elif len(years)>1:status='ambiguous_recording_year'
    elif years[0]!=track['release']['candidate_year']:status='year_differs'
    elif not any(x['official_releases'] for x in results):status='year_agrees_official_release_not_returned'
    else:status='year_corroborated'
    return {'id':track['id'],'query':query,'status':status,'wikidata_candidate_year':track['release']['candidate_year'],'musicbrainz_years':years,'matching_recordings':results,'result_count':d.get('count',0),'note':'Metadata corroboration only. Exact edition, popularity, region and authorized playback still require review.'}
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--limit',type=int);ap.add_argument('--output',type=pathlib.Path,default=ROOT/'validation'/'musicbrainz-local.json');args=ap.parse_args()
    tracks=[t for f in sorted((ROOT/'candidates').glob('*.json')) for t in json.loads(f.read_text(encoding='utf-8'))['tracks']]
    args.output.parent.mkdir(parents=True,exist_ok=True)
    results=json.loads(args.output.read_text(encoding='utf-8')) if args.output.exists() else {}
    remaining=[t for t in tracks if t['id'] not in results]
    if args.limit is not None:remaining=remaining[:args.limit]
    for i,t in enumerate(remaining,1):
        try:r=verify(t)
        except urllib.error.HTTPError as e:
            print(f'Stopped on HTTP {e.code}; previous results saved. Retry later.');return
        except Exception as e:
            print(f'Stopped on {type(e).__name__}; previous results saved. Retry later.');return
        results[t['id']]=r;atomic(args.output,results)
        print(f'{len(results)}/{len(tracks)} {t["title"]}: {r["status"]}',flush=True)
        time.sleep(1.15)
if __name__=='__main__':main()
