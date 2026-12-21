import fs from 'node:fs';
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const manifest=read('catalog/manifest.json');
const reviewed=new Map(read('catalog/pilot/tracks.json').tracks.map(t=>[t.id,t]));
const records=manifest.categories.flatMap(c=>read('catalog/'+c.path).tracks.map(t=>{
  const known=reviewed.get(t.id);
  const base={id:t.id,title:known?.title||t.title,artist:known?.artist||t.artist.name,year:known?.year||t.release.candidate_year,region:t.category,verifiedYear:!!known};
  if(t.category==='japan'&&t.localized)base.localized=t.localized;
  if(known?.provider?.track_id)base.provider={name:'iTunes',track_id:known.provider.track_id,store_url:known.provider.store_url};
  return base;
}));
if(new Set(records.map(t=>t.id)).size!==manifest.total_candidates||records.length!==manifest.total_candidates)throw Error('Catalog count or unique IDs do not match manifest');
fs.writeFileSync('catalog/session-index.json',JSON.stringify(records)+'\n');
