import fs from 'node:fs';
const catalog=JSON.parse(fs.readFileSync('catalog/playable-tracks.json','utf8'));
const rows=catalog.tracks;
const quotas={mexico:300,japan:200,latin_spain:200,international:300};
if(catalog.count!==1000||rows.length!==1000||new Set(rows.map(t=>t.id)).size!==1000||new Set(rows.map(t=>t.provider?.track_id)).size!==1000)throw Error('Catalog must contain 1000 unique tracks and provider IDs');
for(const [region,count] of Object.entries(quotas))if(rows.filter(t=>t.region===region).length!==count)throw Error('Invalid region quota: '+region);
const index=rows.map(t=>{
  if(!Number.isSafeInteger(t.provider?.track_id)||t.provider.track_id<=0||!t.provider.preview_available)throw Error('Unverified preview identifier: '+t.id);
  return {id:t.id,title:t.title,artist:t.artist,year:t.year,region:t.region,verifiedYear:!!t.verifiedYear,...(t.year_source?{year_source:t.year_source}:{}),provider:{name:'iTunes',track_id:t.provider.track_id}};
});
fs.writeFileSync('catalog/playable-index.json',JSON.stringify(index)+'\n');
