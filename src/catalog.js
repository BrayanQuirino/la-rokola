// A one-time reviewed pilot; the full source catalog remains under catalog/candidates.
import pilot from '../catalog/pilot/tracks.json';
export const tracks = pilot.tracks;
export function shuffle(values) {
  const copy = [...values];
  for (let n=copy.length-1;n>0;n--) {
    const j=Math.floor(Math.random()*(n+1));
    [copy[n],copy[j]]=[copy[j],copy[n]];
  }
  return copy;
}
export async function loadSources() {
  const response=await fetch(new URL('./pilot-sources.json',document.baseURI),{cache:'no-store'});
  if(!response.ok)throw new Error('Audio configuration unavailable');
  const data=await response.json(), sources={};
  for(const item of data.sources||[]){
    if(!tracks.some(t=>t.id===item.track_id)||item.authorized!==true||!item.url||!item.authorization_note)continue;
    try{
      const url=new URL(item.url);
      if(url.protocol==='https:'&&!url.username&&!url.password)sources[item.track_id]={...item,url:url.href};
    }catch{}
  }
  return sources;
}
