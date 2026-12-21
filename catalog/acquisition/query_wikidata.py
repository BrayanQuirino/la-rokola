import urllib.request, urllib.parse,json,concurrent.futures
regions={'mx2':['Q96'],'jp2':['Q17'],'lat2':['Q29','Q414','Q739','Q77','Q241','Q717','Q730','Q419','Q298','Q736','Q774','Q800','Q804','Q786','Q811','Q733','Q242','Q783','Q792','Q1183','Q155'],'int2':['Q30','Q145','Q16','Q408','Q142','Q183','Q38','Q34','Q31','Q55','Q39','Q20','Q35','Q668','Q884','Q159','Q148','Q258','Q40','Q33','Q36','Q45','Q213','Q28','Q41','Q403']}
prefix='''PREFIX wd: <http://www.wikidata.org/entity/>
PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
'''
def run(item):
 key,countries=item
 minlinks=1 if key=='mx2' else 2
 # broad genre subclasses capture songs classified as e.g. folk songs or compositions
 q=prefix+'''SELECT ?song ?artist ?date ?links ?country ?chart ?mbid ?sja ?sen ?ses ?aen ?aes ?aja WHERE {
 { SELECT DISTINCT ?song ?artist ?date ?links ?country WHERE {
 VALUES ?country { '''+' '.join('wd:'+c for c in countries)+''' }
 ?artist (wdt:P27|wdt:P495|wdt:P17) ?country .
 ?song wdt:P175 ?artist; wdt:P31/wdt:P279* ?type; wdt:P577 ?date; wikibase:sitelinks ?links .
 VALUES ?type { wd:Q7366 wd:Q134556 }
 FILTER(?links>='''+str(minlinks)+''' && YEAR(?date)>=1950 && YEAR(?date)<=2026)
 } ORDER BY DESC(?links) LIMIT 3500 }
 OPTIONAL { ?song wdt:P2291 ?chart }
 OPTIONAL { ?song wdt:P4404 ?mbid }
 OPTIONAL { ?song rdfs:label ?sen FILTER(LANG(?sen)="en") }
 OPTIONAL { ?song rdfs:label ?ses FILTER(LANG(?ses)="es") }
 OPTIONAL { ?song rdfs:label ?sja FILTER(LANG(?sja)="ja") }
 OPTIONAL { ?artist rdfs:label ?aen FILTER(LANG(?aen)="en") }
 OPTIONAL { ?artist rdfs:label ?aes FILTER(LANG(?aes)="es") }
 OPTIONAL { ?artist rdfs:label ?aja FILTER(LANG(?aja)="ja") }
 }'''
 try:
  req=urllib.request.Request('https://query-next.wikidata.org/sparql?'+urllib.parse.urlencode({'query':q,'format':'json'}),headers={'User-Agent':'LaRokola/0.3 (metadata prototype; https://github.com/BrayanQuirino/la-rokola)','Accept':'application/sparql-results+json'})
  with urllib.request.urlopen(req,timeout=45) as r:
   b=r.read();open(key+'.json','wb').write(b);print(key,r.status,len(json.loads(b)['results']['bindings']),flush=True)
 except Exception as e:print(key,repr(e),flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:list(pool.map(run,regions.items()))
