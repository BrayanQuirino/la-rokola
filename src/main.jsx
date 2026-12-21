import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AudioLines,Play,Pause,RotateCcw,Smartphone,Disc3,Check,Volume2,Eye,SkipForward,ExternalLink,RefreshCw} from 'lucide-react';
import {DURATION,createDemoBuffer} from './demoAudio.js';
import {tracks,shuffle,loadSources} from './catalog.js';
import './styles.css';
import PreviewCheck from './PreviewCheck.jsx';

const bars=[16,28,44,24,57,38,70,48,78,58,39,66,88,56,74,40,62,28,46,68,50,31,42,20];
const time=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
function App(){
  const [queue,setQueue]=useState(()=>shuffle(tracks));
  const [index,setIndex]=useState(0);
  const [sources,setSources]=useState({});
  const [configured,setConfigured]=useState(false);
  const [demo,setDemo]=useState(true);
  const [elapsed,setElapsed]=useState(0);
  const [duration,setDuration]=useState(DURATION);
  const [playing,setPlaying]=useState(false);
  const [loading,setLoading]=useState(false);
  const [motion,setMotion]=useState('idle');
  const [pose,setPose]=useState('unknown');
  const [message,setMessage]=useState('Loading pilot…');
  const [revealed,setRevealed]=useState(false);
  const [done,setDone]=useState(false);
  const [skipped,setSkipped]=useState(0);
  const e=useRef({context:null,buffer:null,source:null,offset:0,startedAt:0,playing:false,duration:DURATION,token:0,controller:null});
  const current=useRef(null),settings=useRef({demo:true,sources:{}}),finished=useRef(false);
  const busy=useRef(false),face=useRef(false),debounce=useRef(null),seen=useRef(false),lock=useRef(null),audioGesture=useRef(false);
  current.current=done?null:queue[index];
  settings.current={demo,sources};

  const stop=useCallback(()=>{
    const x=e.current;
    if(x.playing&&x.context)x.offset=Math.min(x.duration,x.offset+x.context.currentTime-x.startedAt);
    if(x.source){const node=x.source;x.source=null;node.onended=null;try{node.stop();}catch{}node.disconnect();}
    x.playing=false;setPlaying(false);setElapsed(x.offset);
  },[]);
  const clearRound=useCallback(()=>{
    const x=e.current;
    x.token++;x.controller?.abort();x.controller=null;
    stop();x.buffer=null;x.offset=0;x.duration=DURATION;finished.current=false;busy.current=false;
    clearTimeout(debounce.current);debounce.current=null;
    setLoading(false);setElapsed(0);setDuration(DURATION);setRevealed(false);
  },[stop]);

  useEffect(()=>{
    let active=true;
    loadSources().then(next=>{
      if(!active)return;
      const valid=tracks.filter(t=>next[t.id]);
      setSources(next);setDemo(!valid.length);setQueue(shuffle(valid.length?valid:tracks));setConfigured(true);
      setMessage(valid.length?'Enable Flip Mode or press Play.':'Demo ready · no song audio connected.');
    }).catch(()=>{
      if(active){setConfigured(true);setMessage('Audio configuration unavailable · demo only.');}
    });
    return ()=>{active=false;};
  },[]);

  const unlock=useCallback(()=>{
    const x=e.current;
    if(!x.context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)throw new Error('Audio unavailable');
      x.context=new Audio();
    }
    // Called from a real user interaction before awaiting motion permission.
    return x.context.resume().then(()=>{
      if(x.context.state!=='running')throw new Error('Audio suspended');
      audioGesture.current=true;
    });
  },[]);

  const nextRound=useCallback((failed=false)=>{
    clearRound();
    if(failed)setSkipped(n=>n+1);
    if(index+1>=queue.length){setDone(true);setMessage('Session complete.');}
    else{setIndex(i=>i+1);setMessage(failed?'Audio unavailable · skipped.':'Next song ready.');}
  },[clearRound,index,queue.length]);

  const preload=useCallback(async()=>{
    const x=e.current,t=current.current;
    if(!t)throw new Error('No song');
    if(x.buffer)return;
    if(!x.context||x.context.state!=='running')throw new Error('Tap Play to unlock audio');
    if(settings.current.demo){
      x.buffer=createDemoBuffer(x.context);x.duration=DURATION;setDuration(DURATION);return;
    }
    const source=settings.current.sources[t.id];
    if(!source)throw new Error('No configured source');
    const token=x.token;
    const ctrl=new AbortController();x.controller=ctrl;
    const timeout=setTimeout(()=>ctrl.abort(),12000);
    try{
      const response=await fetch(source.url,{signal:ctrl.signal,cache:'no-store',credentials:'omit',mode:'cors'});
      // This adapter only accepts short, authorized, externally hosted previews. No persistence.
      if(!response.ok)throw new Error('Audio HTTP '+response.status);
      const mime=response.headers.get('content-type')||'';
      if(!mime.startsWith('audio/')&&!mime.includes('octet-stream'))throw new Error('Invalid audio type');
      const length=Number(response.headers.get('content-length')||0);
      if(length>5*1024*1024)throw new Error('Preview exceeds size limit');
      // Bound download even if the server omits Content-Length.
      const reader=response.body?.getReader();
      if(!reader)throw new Error('Streaming response unavailable');
      let total=0;const chunks=[];
      while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;
        if(total>5*1024*1024){await reader.cancel();throw new Error('Preview exceeds size limit');}chunks.push(value);}
      const bytes=new Uint8Array(total);let position=0;for(const chunk of chunks){bytes.set(chunk,position);position+=chunk.length;}
      const buffer=await x.context.decodeAudioData(bytes.buffer);
      if(x.token!==token)throw new Error('Round changed');
      if(buffer.duration<=0||buffer.duration>35)throw new Error('Source must be a short authorized excerpt');
      x.buffer=buffer;x.duration=Math.min(DURATION,buffer.duration);setDuration(x.duration);
    }finally{clearTimeout(timeout);if(x.controller===ctrl)x.controller=null;}
  },[]);

  const start=useCallback(async()=>{
    const x=e.current;
    if(!current.current||x.playing||busy.current)return;
    if(!audioGesture.current||x.context?.state!=='running'){setMessage('Tap Play once to unlock audio.');return;}
    const token=x.token;busy.current=true;setLoading(true);
    try{
      await preload();
      if(x.token!==token||!current.current||document.hidden)return;
      if(x.offset>=x.duration)x.offset=0;
      const node=x.context.createBufferSource();node.buffer=x.buffer;node.connect(x.context.destination);
      x.source=node;x.startedAt=x.context.currentTime;x.playing=true;
      finished.current=false;setPlaying(true);setMessage(settings.current.demo?'Playing demo sound':'Playing preview');
      node.onended=()=>{
        if(x.source!==node)return;
        x.source=null;x.playing=false;x.offset=x.duration;node.disconnect();
        setElapsed(x.duration);setPlaying(false);finished.current=true;setMessage('Preview finished. Reveal or play again.');
      };
      node.start(0,x.offset,x.duration-x.offset);
    }catch(err){
      if(x.token===token){
        if(settings.current.demo)setMessage('Audio unavailable. Tap Play to retry.');
        else if(x.context?.state!=='running')setMessage('Tap Play to unlock audio.');
        else nextRound(true);
      }
    }finally{if(x.token===token){busy.current=false;setLoading(false);}}
  },[preload,nextRound]);

  function reset(){stop();e.current.offset=0;finished.current=false;setElapsed(0);setMessage('Ready to replay.');}
  async function manual(){
    if(loading)return;
    if(e.current.playing){stop();setMessage('Paused');return;}
    try{await unlock();await start();}catch{setMessage('Audio unavailable. Tap Play to retry.');}
  }
  function restart(){
    clearRound();setIndex(0);setDone(false);setSkipped(0);
    setQueue(shuffle(demo?tracks:tracks.filter(t=>sources[t.id])));setMessage('New session ready.');
  }
  async function enableFlip(){
    if(motion==='active'){setMotion('idle');setPose('unknown');setMessage('Flip Mode off');return;}
    try{
      const audio=unlock();
      const motionResult=typeof window.DeviceOrientationEvent==='undefined'?Promise.resolve('unavailable'):
        typeof window.DeviceOrientationEvent.requestPermission==='function'?window.DeviceOrientationEvent.requestPermission():Promise.resolve('granted');
      const [a,s]=await Promise.allSettled([audio,motionResult]);
      if(a.status==='rejected'||s.status==='rejected'||s.value!=='granted'){
        setMotion('unavailable');setMessage('Motion or audio access unavailable. Use Play.');return;
      }
      seen.current=false;face.current=false;setMotion('active');setMessage('Place your phone screen-down.');
      navigator.wakeLock?.request('screen').then(l=>{lock.current=l;}).catch(()=>{});
    }catch{setMotion('unavailable');setMessage('Motion access unavailable. Use Play.');}
  }
  const startRef=useRef(start);startRef.current=start;
  useEffect(()=>{
    if(motion!=='active'){if(lock.current){lock.current.release().catch(()=>{});lock.current=null;}return;}
    function onOrientation(event){
      const {beta,gamma}=event;
      if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
      seen.current=true;
      const normal=Math.cos(beta*Math.PI/180)*Math.cos(gamma*Math.PI/180);
      if(normal<-0.91){
        if(face.current||debounce.current!==null)return;
        debounce.current=setTimeout(()=>{
          debounce.current=null;face.current=true;setPose('down');
          if(!finished.current&&!document.hidden)startRef.current();
        },450);
      }else{
        if(debounce.current!==null){clearTimeout(debounce.current);debounce.current=null;}
        if(normal>-.70){face.current=false;setPose(normal>.75?'up':'tilted');}
      }
    }
    window.addEventListener('deviceorientation',onOrientation);
    const watchdog=setTimeout(()=>{if(!seen.current)setMessage('No motion readings. Check Safari or use Play.');},4500);
    return ()=>{window.removeEventListener('deviceorientation',onOrientation);clearTimeout(watchdog);clearTimeout(debounce.current);debounce.current=null;face.current=false;};
  },[motion]);
  useEffect(()=>{
    if(!playing)return;
    const timer=setInterval(()=>{const x=e.current;if(x.playing)setElapsed(Math.min(x.duration,x.offset+x.context.currentTime-x.startedAt));},80);
    return ()=>clearInterval(timer);
  },[playing]);
  useEffect(()=>{
    const visibility=()=>{if(document.hidden){if(e.current.playing){stop();setMessage('Paused · return to resume.');}else if(busy.current){e.current.token++;e.current.controller?.abort();busy.current=false;setLoading(false);}}};
    document.addEventListener('visibilitychange',visibility);
    return ()=>document.removeEventListener('visibilitychange',visibility);
  },[stop]);

  const track=queue[index], ratio=duration?elapsed/duration:0;
  return <div className="shell">
    <header><div className="brand"><span className="brand-mark"><AudioLines size={23}/></span>la<span>rokola.</span></div><div className="demo"><span/> {demo?'Pilot demo':'Pilot'}</div></header>
    <main>
      {done?<section className="player finished-panel"><Disc3 size={48}/><h1>Session complete</h1><p>{queue.length-skipped} of {queue.length} rounds available</p><button className="reveal primary" onClick={restart}><RefreshCw size={18}/> New session</button></section>:<>
      <section className="player" aria-label="Music player">
        <div className="player-top"><span><Volume2 size={17}/> {demo?'Demo sound':'Mystery song'}</span><span>{index+1} / {queue.length}</span></div>
        <div className="stage" aria-hidden="true"><div className="glow"/><div className={'record '+(playing?'spinning':'')}><div className="label"><Disc3 size={42} strokeWidth={1.5}/></div></div></div>
        <div className={'wave '+(playing?'moving':'')} aria-hidden="true">{bars.map((h,i)=><i key={i} className={i/bars.length<ratio?'passed':''} style={{'--bar':h+'%','--delay':(i%7)*.085+'s'}}/>)}</div>
        <div className="track" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={Math.ceil(duration)} aria-valuenow={Math.floor(elapsed)}><span style={{width:ratio*100+'%'}}/></div>
        <div className="times"><span>{time(elapsed)}</span><span>{time(duration)}</span></div>
        <div className="controls"><button className="reset" onClick={reset} disabled={loading||!configured} aria-label="Reset preview"><RotateCcw size={23}/></button><button className="play" onClick={manual} disabled={loading||!configured} aria-label={playing?'Pause':'Play'}>{loading?<RefreshCw className="spinner" size={30}/>:playing?<Pause size={32} fill="currentColor"/>:<Play size={32} fill="currentColor"/>}</button><button className="reset" onClick={()=>nextRound()} disabled={!configured} aria-label="Next song"><SkipForward size={23}/></button></div>
        <p className="status" role="status" aria-live="polite">{message}</p>
      </section>
      <button className={'flip '+(motion==='active'?'enabled':'')} onClick={enableFlip} disabled={!configured} aria-pressed={motion==='active'}>
        <span className="phone-icon"><Smartphone size={24}/></span>
        <span className="flip-text"><strong>{motion==='active'?'Flip Mode on':'Enable Flip Mode'}</strong><small>{motion==='active'?(pose==='down'?'Screen-down detected':'Place phone screen-down'):'Automatically start playback'}</small></span>
        <span className="switch" aria-hidden="true">{motion==='active'&&<Check size={15}/>}</span>
      </button>
      {!revealed?<button className="reveal" disabled={!configured} onClick={()=>setRevealed(true)}><Eye size={20}/> Reveal song</button>:
        <section className="answer" aria-live="polite"><div className="answer-year">{track.year}</div><h1>{track.title}</h1><p>{track.artist}</p>{track.provider?.store_url&&<a href={track.provider.store_url} target="_blank" rel="noopener noreferrer">Open in Apple Music <ExternalLink size={14}/></a>}<button className="reveal primary" onClick={()=>nextRound()}>Next song <SkipForward size={19}/></button></section>}
      <p className="note">{demo?'Original test sound only · not the selected song':'Authorized audio source · no audio files saved'}</p>{demo&&import.meta.env.DEV&&<a className="back-link" href="?preview-check=1">Check real catalog previews</a>}
      </>}
    </main>
  </div>;
}
const previewCheck=import.meta.env.DEV&&new URLSearchParams(location.search).get('preview-check')==='1';
createRoot(document.getElementById('root')).render(previewCheck?<PreviewCheck/>:<App/>);
if(import.meta.env.PROD&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
