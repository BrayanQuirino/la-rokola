import {resolveItunesPreviews} from './itunes.js';
function validHttps(raw){
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
// No provider may be auto-enabled for game playback without a documented permission.
export async function resolveAuthorizedSources(tracks,config){
  const sources={};
  const ids=new Set(tracks.map(t=>t.id));
  for(const item of config.sources||[]){
    if(!ids.has(item.track_id)||item.authorized!==true||!item.authorization_note)continue;
    const url=validHttps(item.url);
    if(url)sources[item.track_id]={...item,url};
  }
  const rule=config.providers?.itunes;
  if(rule?.authorized_for_game===true&&typeof rule.authorization_note==='string'&&rule.authorization_note.trim()){
    const requested=tracks.filter(t=>!sources[t.id]&&t.provider?.name==='iTunes'&&t.provider?.metadata_match_status==='title_artist_year_match');
    const {sources:matched}=await resolveItunesPreviews(requested,{country:rule.country||'MX'});
    for(const [id,source]of matched)sources[id]={...source,authorized:true,authorization_note:rule.authorization_note};
  }
  return sources;
}
