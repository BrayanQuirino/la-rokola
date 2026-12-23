import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AudioLines,Play,Pause,RotateCcw,Smartphone,Disc3,Check,Volume2,SkipForward,ExternalLink,RefreshCw,Menu,Shuffle} from 'lucide-react';
import useSongSession from './useSongSession.js';
import MixMenu from './MixMenu.jsx';
import {readMix,saveMix,normalizeMix} from './musicMix.js';
import './styles.css';

const DURATIONS=[10,20,30];
const bars=[16,28,44,24,57,38,70,48,78,58,39,66,88,56,74,40,62,28,46,68,50,31,42,20];
const time=s=>'0:'+String(Math.floor(Math.max(0,s||0))).padStart(2,'0');

function App(){
  const [mix,setMix]=useState(readMix);
  const [menuOpen,setMenuOpen]=useState(false);
  const {queue,sources,index,advance:advanceSession,restart:restartSession,retry,done,loading,loadError}=useSongSession(mix);
  const [duration,setDuration]=useState(30);
  const [elapsed,setElapsed]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [revealed,setRevealed]=useState(false);
  const [motion,setMotion]=useState('idle');
  const [permissionPending,setPermissionPending]=useState(false);
  const [pose,setPose]=useState('unknown');
  const [message,setMessage]=useState('Loading previews…');
  const audio=useRef(null), cap=useRef(30), finished=useRef(false), epoch=useRef(0);
  const priming=useRef(false), pending=useRef(false), face=useRef(false), debounce=useRef(null), seen=useRef(false), lock=useRef(null);
  const sourceRef=useRef(null);
  const track=done?null:queue[index], source=track?sources[track.id]:null;
  sourceRef.current=source;
  const stop=useCallback(()=>{epoch.current++;pending.current=false;priming.current=false;const el=audio.current;if(el){el.pause();el.muted=false;}setPlaying(false);},[]);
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

  useEffect(()=>{
    const el=audio.current;if(!el||!source)return;
    reset();if(el.getAttribute('src')!==source.url){el.src=source.url;el.load();}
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
    const el=audio.current, nextSource=sourceRef.current;if(!el||!nextSource||document.hidden)return;
    if(priming.current){priming.current=false;el.pause();el.muted=false;}
    if(pending.current||!el.paused)return;
    if(el.getAttribute('src')!==nextSource.url||el.error){el.src=nextSource.url;el.load();}
    if(finished.current||el.ended||el.currentTime>=cap.current)reset();
    const token=epoch.current;pending.current=true;setMessage('Loading audio…');
    const timeout=setTimeout(()=>{if(token===epoch.current&&pending.current){epoch.current++;pending.current=false;el.pause();setPlaying(false);setMessage('Audio is taking too long. Tap Play or Next.');}},12000);
    try{el.muted=false;await el.play();if(token!==epoch.current)return;if(document.hidden)el.pause();}
    catch{if(token===epoch.current)setMessage('Playback blocked or unavailable. Tap Play to retry.');}
    finally{clearTimeout(timeout);if(token===epoch.current)pending.current=false;}
  },[reset]);
  const startRef=useRef(start);startRef.current=start;
  function manual(){if(!source){retry();return;}if(!audio.current?.paused&&!priming.current){stop();setMessage('Paused');}else start();}
  function chooseDuration(seconds){
    cap.current=seconds;setDuration(seconds);
    if(finished.current)reset();
    else monitor();
  }
  function advance(){reset();advanceSession();}
  function restart(nextMix=mix){reset();restartSession(nextMix);}
  function applyMix(value){const next=normalizeMix(value);setMix(next);saveMix(next);setMenuOpen(false);restart(next);}
  async function enableFlip(){
    if(motion==='active'){setMotion('idle');setPose('unknown');setMessage('Flip Mode off');return;}
    if(permissionPending)return;
    setPermissionPending(true);
    try{
      // Ask for sensor permission directly from the tap, independently of network/audio readiness.
      const permission=typeof window.DeviceOrientationEvent==='undefined'?Promise.resolve('unavailable'):
        typeof window.DeviceOrientationEvent.requestPermission==='function'?window.DeviceOrientationEvent.requestPermission():Promise.resolve('granted');
      const el=audio.current;
      if(el&&source&&el.paused&&!finished.current){
        if(el.getAttribute('src')!==source.url){el.src=source.url;el.load();}
        const originalTime=el.currentTime,token=epoch.current;
        priming.current=true;el.muted=true;
        const finishPrime=()=>{if(token===epoch.current&&priming.current){priming.current=false;el.pause();try{el.currentTime=originalTime;}catch{}el.muted=false;}};
        const timeout=setTimeout(finishPrime,1500);
        el.play().then(()=>{clearTimeout(timeout);finishPrime();},()=>{clearTimeout(timeout);finishPrime();});
      }
      const result=await permission;
      if(result!=='granted'){setMotion('unavailable');setMessage('Motion unavailable. Use Play.');return;}
      seen.current=false;face.current=false;setMotion('active');setMessage('Place your phone screen-down.');
      navigator.wakeLock?.request('screen').then(l=>{lock.current=l;}).catch(()=>{});
    }catch{priming.current=false;if(audio.current)audio.current.muted=false;setMotion('unavailable');setMessage('Motion unavailable. Use Play.');}
    finally{setPermissionPending(false);}
  }
  useEffect(()=>{
    if(motion!=='active'){if(lock.current){lock.current.release().catch(()=>{});lock.current=null;}return;}
    function orientation(event){
      if(!Number.isFinite(event.beta)||!Number.isFinite(event.gamma))return;
      seen.current=true;
      const normal=Math.cos(event.beta*Math.PI/180)*Math.cos(event.gamma*Math.PI/180);
      if(normal<-.91){
        if(face.current||debounce.current!==null)return;
        debounce.current=setTimeout(()=>{debounce.current=null;face.current=true;setPose('down');if(!finished.current&&!document.hidden&&sourceRef.current)startRef.current();},450);
      }else{
        clearTimeout(debounce.current);debounce.current=null;
        if(normal>-.70){face.current=false;setPose(normal>.75?'up':'tilted');}
      }
    }
    window.addEventListener('deviceorientation',orientation);
    const watchdog=setTimeout(()=>{if(!seen.current)setMessage('No motion readings. Use Play.');},4500);
    return()=>{window.removeEventListener('deviceorientation',orientation);clearTimeout(watchdog);clearTimeout(debounce.current);debounce.current=null;face.current=false;};
  },[motion]);

  useEffect(()=>{
    if(motion==='active'&&source&&face.current&&!finished.current&&!document.hidden)startRef.current();
  },[source?.url,motion]);

  const ratio=Math.min(1,elapsed/duration);
  const artwork=source?.artwork_url;
  const store=source?.store_url||track?.provider?.store_url;
  const year=track?.year;
  return <div className="shell">
    <header><div className="brand"><span className="brand-mark"><AudioLines size={23}/></span>la<span>rokola.</span></div><div className="header-actions"><button className="new-game" onClick={()=>restart()} aria-label="Start new game"><Shuffle size={17}/><span>New game</span></button><button className="icon-button menu-button" onClick={()=>setMenuOpen(true)} aria-label="Open music mix menu" aria-haspopup="dialog"><Menu size={23}/></button></div></header>
    <main>
      <audio ref={audio} preload="metadata" playsInline onTimeUpdate={monitor} onPlaying={()=>{if(!priming.current){pending.current=false;setPlaying(true);setMessage('Playing preview');}}} onPause={()=>{if(!priming.current)setPlaying(false);}} onEnded={complete} onError={()=>{if(audio.current?.getAttribute('src')){pending.current=false;priming.current=false;setPlaying(false);setMessage('Preview unavailable. Try Next.');}}}/>
      {done?<section className="player finished-panel"><Disc3 size={48}/><h1>Session complete</h1><button className="session-button" onClick={()=>restart()}><RefreshCw size={18}/> New session</button></section>:<>
      <section className="player" aria-label="Music player">
        <div className="player-top"><span><Volume2 size={17}/> {revealed?'Now revealed':'Mystery song'}</span></div>
        <div className={'stage '+(revealed?'stage-revealed':'')}><div className="glow"/>
          <div className={'record '+(revealed?'revealed':playing?'spinning':'')} aria-live="polite">
            {revealed&&track?<>{artwork&&<img key={track.id} className="cover-art" src={artwork} alt={source?.album||'Album cover'} onError={e=>{const img=e.currentTarget;if(source?.artwork_fallback&&img.src!==source.artwork_fallback){img.src=source.artwork_fallback;}else img.hidden=true;}}/>}
              <div className="record-info"><strong className="record-year">{year}{!track.yearConfirmed&&<small className="year-note"> {track.year_source==='provider_release_date_unverified'?'edition year':track.yearCorroborated?'catalog match':'unverified'}</small>}</strong><h1>{track.title}</h1><p>{track.artist}</p>{store&&<a href={store} target="_blank" rel="noopener noreferrer" aria-label="Open in Apple Music">Apple Music <ExternalLink size={11}/></a>}</div></>:<div className="label" aria-hidden="true"><Disc3 size={42} strokeWidth={1.5}/></div>}
          </div>
        </div>
        <div className={'wave '+(playing?'moving':'')} aria-hidden="true">{bars.map((h,i)=><i key={i} className={i/bars.length<ratio?'passed':''} style={{'--bar':h+'%','--delay':(i%7)*.085+'s'}}/>)}</div>
        <div className="track" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={duration} aria-valuenow={Math.floor(elapsed)}><span style={{width:ratio*100+'%'}}/></div>
        <div className="times"><span>{time(elapsed)}</span><span>{time(duration)}</span></div>
        <div className="duration-picker" role="group" aria-label="Preview duration">{DURATIONS.map(s=><button key={s} className={duration===s?'selected':''} aria-pressed={duration===s} onClick={()=>chooseDuration(s)}>{s}s</button>)}</div>
        <div className="controls"><button className="reset" onClick={reset} disabled={loading||!source} aria-label="Reset preview"><RotateCcw size={23}/></button><button className="play" onClick={manual} aria-label={loadError?'Retry':playing?'Pause':'Play'}>{loading?<RefreshCw className="spinner" size={30}/>:loadError?<RefreshCw size={30}/>:playing?<Pause size={32} fill="currentColor"/>:<Play size={32} fill="currentColor"/>}</button><button className="reset" onClick={advance} disabled={loading||!source} aria-label="Next song"><SkipForward size={23}/></button></div>
        <p className="status" role="status">{loading?'Loading next preview…':loadError?'Preview lookup paused. Tap Retry.':message}</p>
      </section>
      <button className={'flip '+(motion==='active'?'enabled':'')} onClick={enableFlip} disabled={permissionPending} role="switch" aria-checked={motion==='active'}>
        <span className="phone-icon"><Smartphone size={24}/></span><span className="flip-text"><strong>{permissionPending?'Enabling Flip Mode…':motion==='active'?'Flip Mode on':'Enable Flip Mode'}</strong><small>{motion==='active'?(pose==='down'?'Screen-down detected':'Place phone screen-down'):'Automatically start playback'}</small></span><span className="switch" aria-hidden="true"><span className="switch-thumb">{motion==='active'&&<Check size={13}/>}</span></span>
      </button>
      <p className="note">Previews provided courtesy of iTunes.</p>
      </>}
    </main>
    {menuOpen&&<MixMenu mix={mix} onClose={()=>setMenuOpen(false)} onApply={applyMix}/>}
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
if(import.meta.env.PROD&&'serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
