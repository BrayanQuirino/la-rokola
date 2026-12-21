import json, re, collections, unicodedata, pathlib, datetime
P=pathlib.Path('.')
OUT=P/'output/catalog'
REGIONS=[('mexico','mx2',300),('japan','jp2',200),('latin_spain','lat2',200),('international','int2',300)]
ROM={'ベリンダ':'Belinda','グロリア・トレビ':'Gloria Trevi','ルイス・ミゲル':'Luis Miguel','ホセ・ホセ':'José José','キシメナ・サリナーナ':'Ximena Sariñana','アレックス・シンテック':'Aleks Syntek','ジェニー・リヴェラ':'Jenni Rivera','ディエゴ・ボネータ':'Diego Boneta','リッキー・マーティン':'Ricky Martin','ソウダ・ステレオ':'Soda Stereo','カミロ・セスト':'Camilo Sesto','マックス・カヴァレラ':'Max Cavalera','レディー・ガガ':'Lady Gaga','ビヨンセ':'Beyoncé','ブルーノ・マーズ':'Bruno Mars','ザ・ウィークエンド':'The Weeknd','リチャード・ストールマン':'Richard Stallman','50セント':'50 Cent','ティンバランド':'Timbaland','アリシア・キーズ':'Alicia Keys','カルヴィン・ハリス':'Calvin Harris','フロー・ライダー':'Flo Rida','タイガ':'Tyga','ジャスティン・ビーバー':'Justin Bieber','ジャック・ハーロウ':'Jack Harlow','ドージャ・キャット':'Doja Cat'}
MX_EXCLUDE={'camila cabello','mon laferte','morat','grupo frontera','monna bell'}
LAT_EXCLUDE={'belinda'}
DECADES=[1950,1960,1970,1980,1990,2000,2010,2020]
WEIGHTS=[.03,.07,.12,.17,.20,.19,.15,.07]
def norm(x):return re.sub(r'[^\w]+','',unicodedata.normalize('NFKD',x.casefold()))
def val(r,k):return r.get(k,{}).get('value')
def idval(r,k):
 v=val(r,k)
 return v.rsplit('/',1)[-1] if v else None
def decade(y):return y//10*10
def jsonout(path,data):
 path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def build_pool(region,file):
 raw=json.load(open(file+'.json'))['results']['bindings']
 d={}
 for r in raw:
  sid=idval(r,'song'); aid=idval(r,'artist'); country=idval(r,'country')
  if not sid or not aid:continue
  artist=val(r,'aes') if region in ('mexico','latin_spain') else val(r,'aen')
  artist=artist or val(r,'aen') or val(r,'aes') or ROM.get(val(r,'aja')) or val(r,'aja')
  title=(val(r,'ses') if region in ('mexico','latin_spain') else val(r,'sen')) or val(r,'sen') or val(r,'ses') or val(r,'sja')
  if artist=='Richard Stallman':continue
  if not artist or not title or re.fullmatch(r'Q\d+',artist) or re.fullmatch(r'Q\d+',title):continue
  if region=='mexico' and artist.casefold() in MX_EXCLUDE:continue
  if region=='latin_spain' and artist.casefold() in LAT_EXCLUDE:continue
  if re.search(r'\b(live|en vivo|remix|karaoke|medley|cover)\b',title,re.I):continue
  title=re.sub(r'\s*\((?:song|single|canción|cancion|曲)\)\s*$','',title,flags=re.I)
  datestr=val(r,'date')[:10];y=int(datestr[:4])
  if y<1950 or y>2026:continue
  k=(sid,aid)
  if k not in d:
   d[k]={'sid':sid,'aid':aid,'title':title,'artist':artist,'title_ja':val(r,'sja'),'artist_ja':val(r,'aja'),'dates':set(),'countries':set(),'charts':set(),'mbids':set(),'links':int(val(r,'links')),'label_normalized':not(val(r,'aen') or val(r,'aes')) and val(r,'aja') in ROM}
  a=d[k]; a['dates'].add(datestr)
  if country:a['countries'].add(country)
  if idval(r,'chart'):a['charts'].add(idval(r,'chart'))
  if val(r,'mbid'):a['mbids'].add(val(r,'mbid'))
 for a in d.values():
  a['year']=min(int(v[:4]) for v in a['dates'])
  a['key']=(norm(a['title']),norm(a['artist']))
 return list(d.values())

def choose(pool,target,region,seen,keys):
 picked=[]; artists=collections.Counter();counts=collections.Counter()
 limits={d:round(w*target) for d,w in zip(DECADES,WEIGHTS)}
 def rank(a):
  # charted-in statement and cross-language coverage are proxies, not listener counts.
  return (bool(a['charts']),a['links'],len(a['charts']),-artists[a['aid']],a['sid'])
 def add(a):
  picked.append(a);seen.add(a['sid']);keys.add(a['key']);artists[a['aid']]+=1;counts[decade(a['year'])]+=1
 def available(a,cap):return a['sid'] not in seen and a['key'] not in keys and artists[a['aid']]<cap
 # Small caps for diversity, allocate decade targets first. Relax only when limited inventory requires.
 cap=12 if region=='mexico' else 5
 for d in DECADES:
  while counts[d]<limits[d]:
   eligible=[a for a in pool if decade(a['year'])==d and available(a,cap)]
   if not eligible or len(picked)>=target:break
   add(max(eligible,key=rank))
 for c in (cap,15,25,1000):
  while len(picked)<target:
   eligible=[a for a in pool if available(a,c)]
   if not eligible:break
   add(max(eligible,key=rank))
  if len(picked)>=target:break
 if len(picked)!=target:raise RuntimeError(f'{region}: only {len(picked)} unique tracks')
 return sorted(picked,key=lambda a:(a['year'],a['artist'].casefold(),a['title'].casefold()))
seen=set(); keys=set(); all_tracks=[]; manifest=[]
for region,file,target in REGIONS:
 pool=build_pool(region,file)
 chosen=choose(pool,target,region,seen,keys)
 tracks=[]
 for a in chosen:
  sid=a['sid']; years=sorted({int(x[:4]) for x in a['dates']})
  # A date from a song or single entity is NOT necessarily the recording's earliest issue.
  conflicts=['multiple_publication_years'] if len(years)>1 else []
  notes=[]
  if norm(a['title'])=='laincondicional' and a['artist']=='Luis Miguel':
   conflicts.append('itunes_album_year_differs')
   notes.append({'source':'iTunes Search API prior lookup','track_id':101069172,'album':'Busca una Mujer','album_release_year':1988,'note':'Prior Mexico storefront lookup; album date differs from documented single publication year. Earliest recording release must be resolved.'})
  track={
   'id':'wd-'+sid,
   'title':a['title'],
   'artist':{'name':a['artist'],'wikidata_id':a['aid'],'region_country_candidates':sorted(a['countries'])},
   'category':region,
   'localized':{'title_ja':a['title_ja'],'artist_ja':a['artist_ja']},
   'release':{'publication_dates_reported':sorted(a['dates']),'candidate_year':a['year'],'original_release_year':None,'game_year':None,'status':'conflict' if conflicts else 'unverified','flags':conflicts},
   'popularity':{'wikimedia_sitelinks':a['links'],'charted_in_wikidata_ids':sorted(a['charts']),'status':'chart_statement_available' if a['charts'] else 'recognizability_unverified'},
   'identifiers':{'wikidata_id':sid,'musicbrainz_recording_ids':sorted(a['mbids'])},
   'playback':{'provider':None,'provider_track_id':None,'preview_url':None,'status':'not_checked'},
   'provenance':{'source':'Wikidata (CC0 structured data)','record_url':'https://www.wikidata.org/wiki/'+sid,'query_service':'https://query-next.wikidata.org/sparql','retrieved_on':'2026-12-21','artist_display_name_normalized':a['label_normalized'],'additional_evidence':notes},
   'eligibility':'pending_review'
  }
  tracks.append(track)
 all_tracks.extend(tracks)
 path=f'candidates/{region}.json'
 p=OUT/path
 header=json.dumps({'schema_version':'1.0.0','category':region,'target_count':target,'track_count':len(tracks)},ensure_ascii=False)
 p.write_text(header[:-1]+', "tracks": [\n'+',\n'.join('  '+json.dumps(t,ensure_ascii=False,separators=(',',':')) for t in tracks)+'\n]}\n',encoding='utf-8')
 manifest.append({'category':region,'path':path,'track_count':len(tracks),'unique_artists':len({t['artist']['wikidata_id'] for t in tracks}),'chart_statement_count':sum(t['popularity']['status']=='chart_statement_available' for t in tracks),'mbid_count':sum(bool(t['identifiers']['musicbrainz_recording_ids']) for t in tracks),'decades':dict(sorted(collections.Counter(str(decade(t['release']['candidate_year'])) for t in tracks).items())),'first_candidate_year':min(t['release']['candidate_year'] for t in tracks),'last_candidate_year':max(t['release']['candidate_year'] for t in tracks)})
assert len(all_tracks)==1000 and len({t['id'] for t in all_tracks})==1000
summary={'schema_version':'1.0.0','catalog_version':'0.3.0','retrieved_on':'2026-12-21','total_candidates':len(all_tracks),'game_ready_tracks':0,'category_target_counts':{r:n for r,f,n in REGIONS},'unique_wikidata_artist_ids':len({t['artist']['wikidata_id'] for t in all_tracks}),'first_candidate_year':min(t['release']['candidate_year'] for t in all_tracks),'last_candidate_year':max(t['release']['candidate_year'] for t in all_tracks),'chart_statement_count':sum(t['popularity']['status']=='chart_statement_available' for t in all_tracks),'categories':manifest,'schema':'track.schema.json','status':'candidate_catalog','selection_method':'Documented Wikidata song/single and artist citizenship/origin/country, chart membership where captured, Wikimedia sitelink count as prominence proxy, decade balancing where possible, and best-effort artist diversity. No ranking or independent popularity validation.','playback_integration':'not connected'}
jsonout(OUT/'manifest.json',summary)
print(json.dumps(summary,indent=2))
for region in ['mexico','japan','latin_spain','international']:
 t=[x for x in all_tracks if x['category']==region]; print(region,'top',[(x['title'],x['artist']['name'],x['release']['candidate_year']) for x in sorted(t,key=lambda x:x['popularity']['wikimedia_sitelinks'],reverse=True)[:8]])
