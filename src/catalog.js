import catalog from '../catalog/session-index.json';
import {resolveItunesPreviews, findItunesPreview, knownProviderId, matchesTrack} from './providers/itunes.js';
export const tracks=catalog;
export const BUFFER_SIZE=5;
export function shuffle(values){
  const copy=[...values];
  for(let n=copy.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[copy[n],copy[j]]=[copy[j],copy[n]];}
  return copy;
}

// One randomized catalog traversal; no artificial limit on the number of songs.
export function createSession(){
  const order=shuffle(tracks), seenProviders=new Set(), seenSongs=new Set(), attempted=new Set();
  let cursor=0, bootstrapped=false, reserve=[], blockEnd=0, knownResults=new Map();
  const session={queue:[],sources:{},skipped:0,exhausted:false,busy:false,cancelled:false};
  function accept(t,source){
    if(!source||seenProviders.has(source.provider_track_id))return null;
    const key=(t.title+'|'+t.artist).normalize('NFKC').toLowerCase();
    if(seenSongs.has(key))return null;
    seenProviders.add(source.provider_track_id);seenSongs.add(key);attempted.add(t.id);
    const item={...t,yearConfirmed:t.verifiedYear,yearCorroborated:Number(source.release_date?.slice(0,4))===t.year};
    session.queue.push(item);session.sources[t.id]=source;return item;
  }
  function fromReserve(){
    while(reserve.length){const {track,source}=reserve.shift();const item=accept(track,source);if(item)return item;}
    return null;
  }
  async function lookupMapped(group){
    const mapped=group.flatMap(t=>{const id=knownProviderId(t);return id?[{...t,provider:{name:'iTunes',track_id:id}}]:[];});
    const {sources,errors}=await resolveItunesPreviews(mapped);
    const transient=errors.find(e=>!['preview_unavailable','missing_provider_id'].includes(e.reason));
    if(transient)throw new Error(transient.reason);
    return sources;
  }
  session.next=async()=>{
    if(session.cancelled||session.exhausted)return null;
    if(!bootstrapped){
      // Make the first playable song available from a single ID lookup, not a chain of text searches.
      // The mapped pool grows with each successful discovery and is shuffled each session.
      const first=order.filter(t=>knownProviderId(t)).slice(0,BUFFER_SIZE);
      const sources=await lookupMapped(first);
      if(session.cancelled)return null;
      bootstrapped=true;
      for(const track of first){
        const source=sources.get(track.id);
        if(source&&(track.verifiedYear||matchesTrack(track,source))) {reserve.push({track,source});attempted.add(track.id);}
      }
    }
    if(session.queue.length<2){const item=fromReserve();if(item)return item;}
    let attempts=0;
    while(cursor<order.length&&!session.cancelled){
      const t=order[cursor];
      if(attempted.has(t.id)){cursor++;continue;}
      try{
        if(cursor>=blockEnd){
          const group=order.slice(cursor,cursor+BUFFER_SIZE).filter(x=>!attempted.has(x.id));
          knownResults=await lookupMapped(group);blockEnd=cursor+BUFFER_SIZE;
        }
        let source=knownResults.get(t.id);
        if(source&&!t.verifiedYear&&!matchesTrack(t,source))source=null;
        if(!source)source=await findItunesPreview(t);
        if(session.cancelled)return null;
        cursor++;attempted.add(t.id);
        const item=accept(t,source);if(item)return item;
        session.skipped++;
        if(++attempts>=4){
          const backup=fromReserve();if(backup)return backup;
          // Give the next pump a chance to continue instead of holding the UI in a long unbounded lookup.
          if(attempts>=12)throw new Error('No matching previews in this window');
        }
      }catch(e){const backup=fromReserve();if(backup)return backup;throw e;}
    }
    if(session.cancelled)return null;
    const backup=fromReserve();if(backup)return backup;
    session.exhausted=true;return null;
  };
  return session;
}
