import catalog from '../catalog/session-index.json';
import {resolveItunesPreviews, findItunesPreview, knownProviderId, matchesTrack} from './providers/itunes.js';
export const tracks=catalog;
export const SESSION_LIMIT=100;
export const BUFFER_SIZE=5;
export function shuffle(values){
  const copy=[...values];
  for(let n=copy.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[copy[n],copy[j]]=[copy[j],copy[n]];}
  return copy;
}

// Each new session draws from the full population, not a fixed subset.
// The session owns only a small window of pending candidates and a queue of resolved songs.
export function createSession(){
  const order=shuffle(tracks), seenProviders=new Set(), seenSongs=new Set();
  let cursor=0, blockEnd=0, knownResults=new Map();
  const session={queue:[],sources:{},skipped:0,exhausted:false,busy:false,cancelled:false};
  session.next=async()=>{
    if(session.cancelled||session.queue.length>=SESSION_LIMIT||cursor>=order.length){session.exhausted=true;return null;}
    let attempts=0;
    while(cursor<order.length&&!session.cancelled&&session.queue.length<SESSION_LIMIT){
      // Batch only already-known IDs. Search API accepts one text query at a time.
      if(cursor>=blockEnd){
        const group=order.slice(cursor,cursor+BUFFER_SIZE);
        const mapped=group.flatMap(t=>{const id=knownProviderId(t);return id?[{...t,provider:{name:'iTunes',track_id:id}}]:[];});
        const {sources,errors}=await resolveItunesPreviews(mapped);
        if(session.cancelled)return null;
        const transient=errors.find(e=>!['preview_unavailable','missing_provider_id'].includes(e.reason));
        if(transient)throw new Error(transient.reason);
        knownResults=sources;blockEnd=cursor+group.length;
      }
      const t=order[cursor];
      let source=knownResults.get(t.id);
      if(source&&!t.verifiedYear&&!matchesTrack(t,source))source=null;
      if(!source)source=await findItunesPreview(t);
      if(session.cancelled)return null;
      cursor++;
      const songKey=(t.title+'|'+t.artist).normalize('NFKC').toLowerCase();
      if(source&&!seenProviders.has(source.provider_track_id)&&!seenSongs.has(songKey)){
        seenProviders.add(source.provider_track_id);seenSongs.add(songKey);
        const item={...t,yearConfirmed:t.verifiedYear,yearCorroborated:Number(source.release_date?.slice(0,4))===t.year};
        session.queue.push(item);session.sources[t.id]=source;
        if(session.queue.length>=SESSION_LIMIT||cursor>=order.length)session.exhausted=true;
        return item;
      }
      session.skipped++;
      if(++attempts>=12&&cursor<order.length)throw new Error('No matching preview in this window. Tap retry to continue.');
    }
    session.exhausted=true;return null;
  };
  return session;
}
