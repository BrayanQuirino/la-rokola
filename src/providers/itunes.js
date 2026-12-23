// iTunes metadata/preview resolver. URLs are ephemeral and never persisted.
// Search API previews are promotional content, not an authorization to use them in games.
const LOOKUP='https://itunes.apple.com/lookup';
const CHUNK_SIZE=20;
const REQUEST_TIMEOUT=15000;
const MIN_INTERVAL=3100;
const TTL=10*60*1000;
let lastRequest=0, chain=Promise.resolve();
const cache=new Map();
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function safeUrl(raw){
  try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
function validArtwork(raw){
  const href=safeUrl(raw);if(!href)return null;
  return new URL(href).hostname.endsWith('.mzstatic.com')?href:null;
}
function largeArtwork(raw){
  const href=validArtwork(raw);if(!href)return null;
  const u=new URL(href);
  u.pathname=u.pathname.replace(/\d+x\d+bb(?=\.)/i,'600x600bb');
  return u.href;
}
function validAudio(raw){
  const href=safeUrl(raw);if(!href)return null;
  const host=new URL(href).hostname;
  return host==='audio-ssl.itunes.apple.com'||host==='audio.itunes.apple.com'||host.endsWith('.mzstatic.com')?href:null;
}
async function request(url){
  const run=async()=>{
    const wait=MIN_INTERVAL-(Date.now()-lastRequest);
    if(wait>0)await sleep(wait);
    lastRequest=Date.now();
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT);
    try{
      const response=await fetch(url,{signal:controller.signal,mode:'cors',cache:'no-store',credentials:'omit'});
      if(!response.ok){if(response.status===429)lastRequest=Date.now()+60000-MIN_INTERVAL;throw new Error('iTunes HTTP '+response.status);}
      const data=await response.json();
      if(!Array.isArray(data.results))throw new Error('Invalid iTunes metadata response');
      return data.results;
    }finally{clearTimeout(timeout);}
  };
  // Respect the provider's approximate request limit across simultaneous consumers.
  const pending=chain.then(run,run);chain=pending.catch(()=>{});return pending;
}
export async function resolveItunesPreviews(tracks,{country='MX'}={}){
  const wanted=new Map(),results=new Map(),errors=[];
  for(const t of tracks){
    const n=Number(t.provider?.track_id);
    if(t.provider?.name!=='iTunes'||!Number.isSafeInteger(n)||n<=0){errors.push({track_id:t.id,reason:'missing_provider_id'});continue;}
    const key=country+':'+n;
    const saved=cache.get(key);
    if(saved&&saved.expires>Date.now()){
      if(saved.value)results.set(t.id,{...saved.value,track_id:t.id});
      else errors.push({track_id:t.id,reason:'preview_unavailable'});
    }else{
      if(!wanted.has(n))wanted.set(n,[]);
      wanted.get(n).push(t);
    }
  }
  const ids=[...wanted.keys()];
  for(let i=0;i<ids.length;i+=CHUNK_SIZE){
    const batch=ids.slice(i,i+CHUNK_SIZE);
    try{
      const url=new URL(LOOKUP);url.searchParams.set('country',country);url.searchParams.set('id',batch.join(','));url.searchParams.set('entity','song');
      const records=await request(url);const byId=new Map();
      for(const r of records){
        const n=Number(r.trackId),preview=validAudio(r.previewUrl),store=safeUrl(r.trackViewUrl);
        if(!batch.includes(n)||r.kind!=='song'||!preview||!store)continue;
        byId.set(n,{provider:'itunes',provider_track_id:n,url:preview,store_url:store,title:r.trackName,artist:r.artistName,album:r.collectionName,artwork_url:largeArtwork(r.artworkUrl100||r.artworkUrl60),artwork_fallback:validArtwork(r.artworkUrl100||r.artworkUrl60),release_date:r.releaseDate||null,country});
      }
      for(const n of batch){
        const value=byId.get(n)||null;cache.set(country+':'+n,{value,expires:Date.now()+TTL});
        for(const t of wanted.get(n)||[]){
          if(value)results.set(t.id,{...value,track_id:t.id});
          else errors.push({track_id:t.id,reason:'preview_unavailable'});
        }
      }
    }catch(err){for(const n of batch)for(const t of wanted.get(n)||[])errors.push({track_id:t.id,reason:err.message||'lookup_failed'});}
  }
  return {sources:results,errors};
}

