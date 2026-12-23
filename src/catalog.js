import catalog from '../catalog/playable-index.json';
import {resolveItunesPreviews} from './providers/itunes.js';
import {REGIONS,normalizeMix,DEFAULT_MIX} from './musicMix.js';
export const tracks=catalog;
export const BATCH_SIZE=20;
// Includes the current song: on position 15 of 20, six remain.
export const PREFETCH_REMAINING=6;
export function shuffle(values){
  const copy=[...values];
  for(let n=copy.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[copy[n],copy[j]]=[copy[j],copy[n]];}
  return copy;
}

// Weighted sampling without replacement; zero-weight regions never enter the session.
export function weightedOrder(values,mix=DEFAULT_MIX){
  const weights=normalizeMix(mix);
  const pools=REGIONS.map(r=>({id:r.id,weight:weights[r.id],items:shuffle(values.filter(t=>t.region===r.id))})).filter(p=>p.weight>0);
  const order=[];
  while(true){
    const eligible=pools.filter(p=>p.items.length);
    if(!eligible.length)break;
    const total=eligible.reduce((n,p)=>n+p.weight,0);
    let draw=Math.random()*total;
    const chosen=eligible.find(p=>(draw-=p.weight)<0)||eligible[eligible.length-1];
    order.push(chosen.items.pop());
  }
  return order;
}
export function createSession(mix=DEFAULT_MIX){
  const order=weightedOrder(tracks,mix);
  let cursor=0;
  const session={queue:[],sources:{},skipped:0,exhausted:false,busy:false,cancelled:false};
  session.next=async()=>{
    if(session.cancelled||session.exhausted)return 0;
    const group=order.slice(cursor,cursor+BATCH_SIZE);
    if(!group.length){session.exhausted=true;return 0;}
    const {sources,errors}=await resolveItunesPreviews(group,{country:'MX'});
    if(session.cancelled)return 0;
    const temporary=errors.find(e=>!['preview_unavailable','missing_provider_id'].includes(e.reason));
    if(temporary)throw new Error(temporary.reason); // Retry the same batch, preserving order.
    let accepted=0;
    // API result order may differ; append in the original shuffled order only.
    for(const t of group){
      const source=sources.get(t.id);
      if(!source||source.provider_track_id!==t.provider.track_id){session.skipped++;continue;}
      session.queue.push({...t,yearConfirmed:t.verifiedYear,yearCorroborated:t.year_source!=='provider_release_date_unverified'&&Number(source.release_date?.slice(0,4))===t.year});
      session.sources[t.id]=source;accepted++;
    }
    cursor+=group.length;
    session.exhausted=cursor>=order.length;
    return accepted;
  };
  return session;
}
