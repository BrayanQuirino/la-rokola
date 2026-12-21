import json,glob,urllib.request,urllib.parse,concurrent.futures,time,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
tracks=[t for f in sorted((ROOT/'candidates').glob('*.json')) for t in json.loads(f.read_text(encoding='utf-8'))['tracks']]
CACHE=ROOT/'validation'/'source-cache'
CACHE.mkdir(parents=True,exist_ok=True)
ids=[t['identifiers']['wikidata_id'] for t in tracks]
prefix='''
PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX p: <http://www.wikidata.org/prop/>
PREFIX ps: <http://www.wikidata.org/prop/statement/>
PREFIX psv: <http://www.wikidata.org/prop/statement/value/>
PREFIX pr: <http://www.wikidata.org/prop/reference/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX prov: <http://www.w3.org/ns/prov#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
'''
def query(s,ids):
 values='VALUES ?song { '+' '.join('wd:'+i for i in ids)+' }'
 if s=='claims':
  q=prefix+'''SELECT DISTINCT ?song ?statement ?date ?precision ?rank ?source ?url ?reference WHERE { '''+values+'''
   ?song p:P577 ?statement .
   ?statement psv:P577 ?v; wikibase:rank ?rank .
   ?v wikibase:timeValue ?date; wikibase:timePrecision ?precision .
   OPTIONAL { ?statement prov:wasDerivedFrom ?reference .
    OPTIONAL { ?reference pr:P248 ?source . }
    OPTIONAL { ?reference pr:P854 ?url . }
   }
  }'''
 elif s=='context':
  q=prefix+'''SELECT DISTINCT ?song ?artist ?album ?albumDate ?mbid ?isrc WHERE { '''+values+'''
  OPTIONAL { ?song wdt:P175 ?artist . }
  OPTIONAL { ?album wdt:P658 ?song; wdt:P577 ?albumDate . }
  OPTIONAL { ?song wdt:P4404 ?mbid . }
  OPTIONAL { ?song wdt:P1243 ?isrc . }
  }'''
 endpoint='https://query-next.wikidata.org/sparql'
 req=urllib.request.Request(endpoint+'?'+urllib.parse.urlencode({'query':q,'format':'json'}),headers={'User-Agent':'LaRokola/0.4 (metadata validation; https://github.com/BrayanQuirino/la-rokola)','Accept':'application/sparql-results+json'})
 with urllib.request.urlopen(req,timeout=30) as r:return json.load(r)['results']['bindings']
def run(x):
 s,n,ids=x
 file=CACHE/f'{s}-{n:02}.json'
 if file.exists():return
 try:
  result=query(s,ids);file.write_text(json.dumps(result,ensure_ascii=False));print(s,n,len(result),flush=True)
 except Exception as e:print(s,n,'FAILED',repr(e),flush=True)
jobs=[(kind,n,ids[i:i+100]) for kind in ['claims','context'] for n,i in enumerate(range(0,len(ids),100))]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(run,jobs))
