import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AudioLines,Play,Pause,RotateCcw,Smartphone,Disc3,Check,Volume2,SkipForward,ExternalLink,RefreshCw} from 'lucide-react';
import {tracks,shuffle,loadSources} from './catalog.js';
import './styles.css';

const DURATIONS=[10,20,30];
const bars=[16,28,44,24,57,38,70,48,78,58,39,66,88,56,74,40,62,28,46,68,50,31,42,20];
const time=s=>'0:'+String(Math.floor(Math.max(0,s||0))).padStart(2,'0');

function App(){
  const [queue,setQueue]=useState([]);
  const [sources,setSources]=useState({});
  const [index,setIndex]=useState(0);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const [duration,setDuration]=useState(30);
  const [elapsed,setElapsed]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [revealed,setRevealed]=useState(false);
  const [done,setDone]=useState(false);
  const [motion,setMotion]=useState('idle');
  const [pose,setPose]=useState('unknown');
  const [message,setMessage]=useState('Loading previews…');
  const [unavailable,setUnavailable]=useState(0);
  const audio=useRef(null), cap=useRef(30), finished=useRef(false), epoch=useRef(0);
  const priming=useRef(false), pending=useRef(false), face=useRef(false), debounce=useRef(null), seen=useRef(false), lock=useRef(null);
  const track=done?null:queue[index], source=track?sources[track.id]:null;
  const stop=useCallback(()=>{audio.current?.pause();setPlaying(false);},[]);
  const reset=useCallback(()=>{
    epoch.current++;pending.current=false;priming.current=false;
    const el=audio.current;if(el){el.pause();el.muted=false;try{el.currentTime=0;}catch{}}
    finished.current=false;setPlaying(false);setElapsed(0);setRevealed(false);setMessage('Ready to play.');
    clearTimeout(debounce.current);debounce.current=null;
  },[]);
  const complete=useCallback(()=>{
    const el=audio.current;if(!el||finished.current||priming.current)return;
    finished.current=true;el.pause();setPlaying(false);
    setElapsed(Math.min(cap.current,Number.isFinite(el.duration)?el.duration:cap.current,Math.max(0,el.currentTime)));
    setRevealed(true);setMessage('Preview complete.');
  },[]);
  const monitor=useCallback(()=>{
    const el=audio.current;if(!el||priming.current||finished.current)return;
    if(el.currentTime>=cap.current){complete();return;}
    setElapsed(Math.min(cap.current,el.currentTime||0));
  },[complete]);

  const refresh=useCallback(async()=>{
    const token=++epoch.current;stop();setLoading(true);setLoadError(false);setMessage('Loading previews…');
    try{
      const next=await loadSources();
      if(epoch.current!==token)return;
      const valid=tracks.filter(t=>next[t.id]);
      setSources(next);setQueue(shuffle(valid));setIndex(0);setDone(false);setUnavailable(tracks.length-valid.length);
      if(!valid.length){setLoadError(true);setMessage('No previews available. Retry.');}
      else setMessage('Enable Flip Mode or press Play.');
    }catch{if(epoch.current===token){setLoadError(true);setMessage('Could not load previews. Retry.');}}
    finally{if(epoch.current===token)setLoading(false);}
  },[stop]);
  useEffect(()=>{refresh();return()=>{epoch.current++;};},[refresh]);
  useEffect(()=>{
    const el=audio.current;if(!el||!source)return;
    reset();el.src=source.url;el.load();
    return()=>{el.pause();el.removeAttribute('src');el.load();};
  },[track?.id,source?.url,reset]);
  useEffect(()=>{
    if(!playing)return;
    const id=setInterval(monitor,50);return()=>clearInterval(id);
  },[playing,monitor]);
  useEffect(()=>{
    const onVisibility=()=>{if(document.hidden){stop();if(!finished.current)setMessage('Paused · return to resume.');}};
    document.addEventListener('visibilitychange',onVisibility);return()=>document.removeEventListener('visibilitychange',onVisibility);
  },[stop]);

  const start=useCallback(async()=>{
    const el=audio.current;if(!el||!el.getAttribute('src')||pending.current||priming.current||document.hidden||!el.paused)return;
    if(finished.current||el.ended||el.currentTime>=cap.current)reset();
    const token=epoch.current;pending.current=true;setMessage('Loading audio…');
    try{el.muted=false;await el.play();if(token!==epoch.current)return;if(document.hidden)el.pause();}
    catch{if(token===epoch.current)setMessage('Playback blocked or unavailable. Tap Play to retry.');}
    finally{if(token===epoch.current)pending.current=false;}
  },[reset]);
  const startRef=useRef(start);startRef.current=start;
  function manual(){if(!audio.current?.paused){stop();setMessage('Paused');}else start();}
  function chooseDuration(seconds){
    cap.current=seconds;setDuration(seconds);
    if(finished.current)reset();
    else monitor();
  }
  function advance(){
    reset();
    if(index+1>=queue.length){setDone(true);setMessage('Session complete.');}
    else setIndex(i=>i+1);
  }
  function restart(){reset();setQueue(shuffle(queue));setIndex(0);setDone(false);setMessage('New session ready.');}
  async function enableFlip(){
    if(motion==='active'){setMotion('idle');setPose('unknown');setMessage('Flip Mode off');return;}
    try{
      // Safari needs a real gesture for motion permission and media playback.
      const el=audio.current;
      if(!el||!source)return;
      const shouldPrime=el.paused&&!finished.current;
      let prime=Promise.resolve();
      if(shouldPrime){
        const originalTime=el.currentTime;const token=epoch.current;
        priming.current=true;el.muted=true;
        prime=el.play().catch(()=>{}).finally(()=>{
          if(token===epoch.current){el.pause();try{el.currentTime=originalTime;}catch{}el.muted=false;priming.current=false;}
        });
      }
      const permission=typeof window.DeviceOrientationEvent==='undefined'?Promise.resolve('unavailable'):
        typeof window.DeviceOrientationEvent.requestPermission==='function'?window.DeviceOrientationEvent.requestPermission():Promise.resolve('granted');
      const [,result]=await Promise.allSettled([prime,permission]);
      if(result.status!=='fulfilled'||result.value!=='granted'){setMotion('unavailable');setMessage('Motion unavailable. Use Play.');return;}
      seen.current=false;face.current=false;setMotion('active');setMessage('Place your phone screen-down.');
      navigator.wakeLock?.request('screen').then(l=>{lock.current=l;}).catch(()=>{});
    }catch{priming.current=false;if(audio.current)audio.current.muted=false;setMotion('unavailable');setMessage('Motion unavailable. Use Play.');}
  }
  useEffect(()=>{
    if(motion!=='active'){if(lock.current){lock.current.release().catch(()=>{});lock.current=null;}return;}
    function orientation(event){
      if(!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
      seen.current=true;
      const normal=Math.cos(event.beta*Math.PI/180)*Math.cos(event.gamma*Math.PI/180);
      if(normal<-.91){
        if(face.current||debounce.current!==null)return;
        debounce.current=setTimeout(()=>{debounce.current=null;face.current=true;setPose('down');if(!finished.current&&!document.hidden)startRef.current();},450);
      }else{
        clearTimeout(debounce.current);debounce.current=null;
        if(normal>-.70){face.current=false;setPose(normal>.75?'up':'tilted');}
      }
    }
    window.addEventListener('deviceorientation',orientation);
    const watchdog=setTimeout(()=>{if(!seen.current)setMessage('No motion readings. Use Play.');},4500);
    return()=>{window.removeEventListener('deviceorientation',orientation);clearTimeout(watchdog);clearTimeout(debounce.current);debounce.current=null;face.current=false;};
  },[motion]);

  const ratio=Math.min(1,elapsed/duration);
  const artwork=source?.artwork_url;
  const store=source?.store_url||track?.provider?.store_url;
  const year=track?.year;
  return <div className="shell">
    <header><div className="brand"><span className="brand-mark"><AudioLines size={23}/></span>la<span>rokola.</span></div><div className="demo"><span/> Pilot</div></header>
    <main>
      <audio ref={audio} preload="metadata" playsInline onTimeUpdate={monitor} onPlaying={()=>{if(!priming.current){setPlaying(true);setMessage('Playing preview');}}} onPause={()=>{if(!priming.current)setPlaying(false);}} onEnded={complete} onError={()=>{if(audio.current?.getAttribute('src')){setPlaying(false);setMessage('Preview unavailable. Try Next.');}}}/>
      {done?<section className="player finished-panel"><Disc3 size={48}/><h1>Session complete</h1><p>{queue.length} songs</p><button className="session-button" onClick={restart}><RefreshCw size={18}/> New session</button></section>:<>
      <section className="player" aria-label="Music player">
        <div className="player-top"><span><Volume2 size={17}/> {revealed?'Now revealed':'Mystery song'}</span><span>{queue.length?index+1:0} / {queue.length}</span></div>
        <div className="stage"><div className="glow"/>
          <div className={'record '+(revealed?'revealed':playing?'spinning':'')} aria-live="polite">
            {revealed&&track?<>{artwork&&<img className="cover-art" src={artwork} alt={source?.album||'Album cover'} onError={e=>{e.currentTarget.hidden=true;}}/>}
              <div className="record-info"><strong className="record-year">{year}</strong><h1>{track.title}</h1><p>{track.artist}</p>{store&&<a href={store} target="_blank" rel="noopener noreferrer" aria-label="Open in Apple Music">Apple Music <ExternalLink size={11}/></a>}</div></>:<div className="label" aria-hidden="true"><Disc3 size={42} strokeWidth={1.5}/></div>}
          </div>
        </div>
        <div className={'wave '+(playing?'moving':'')} aria-hidden="true">{bars.map((h,i)=><i key={i} className={i/bars.length<ratio?'passed':''} style={{'--bar':h+'%','--delay':(i%7)*.085+'s'}}/>)}</div>
        <div className="track" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.floor(elapsed)}><span style={{width:ratio*100+'%'}}/></div>
        <div className="times"><span>{time(elapsed)}</span><span>{time(duration)}</span></div>
        <div className="duration-picker" role="group" aria-label="Preview duration">{DURATIONS.map(s=><button key={s} className={duration===s?'selected':''} aria-pressed={duration===s} onClick={()=>chooseDuration(s)}>{s}s</button>)}</div>
        <div className="controls"><button className="reset" onClick={reset} disabled={loading||!source} aria-label="Reset preview"><RotateCcw size={23}/></button><button className="play" onClick={loadError?refresh:manual} disabled={loading||(!source&&!loadError)} aria-label={loadError?'Retry':playing?'Pause':'Play'}>{loading?<RefreshCw className="spinner" size={30}/>:loadError?<RefreshCw size={30}/>:playing?<Pause size={32} fill="currentColor"/>:<Play size={32} fill="currentColor"/>}</button><button className="reset" onClick={advance} disabled={loading||!source} aria-label="Next song"><SkipForward size={23}/></button></div>
        <p className="status" role="status">{message}</p>
      </section>
      <button className={'flip '+(motion==='active'?'enabled':'')} onClick={enableFlip} disabled={!source||loading} aria-pressed={motion==='active'}>
        <span className="phone-icon"><Smartphone size={24}/></span><span className="flip-text"><strong>{motion==='active'?'Flip Mode on':'Enable Flip Mode'}</strong><small>{motion==='active'?(pose==='down'?'Screen-down detected':'Place phone screen-down'):'Automatically start playback'}</small></span><span className="switch" aria-hidden="true">{motion==='active'&&<Check size={15}/>}</span>
      </button>
      <p className="note">Previews provided courtesy of iTunes.</p>
      {unavailable>0&&<p className="note">{unavailable} previews unavailable this session.</p>}
      </>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
if(import.meta.env.PROD&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
