import React, {useCallback,useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AudioLines,Play,Pause,RotateCcw,Smartphone,Disc3,Check,Volume2} from 'lucide-react';
import {DURATION,createDemoBuffer} from './demoAudio.js';
import './styles.css';

const bars=[16,28,44,24,57,38,70,48,78,58,39,66,88,56,74,40,62,28,46,68,50,31,42,20];
const time=s=>'0:'+String(Math.floor(s)).padStart(2,'0');
function App(){
  const engine=useRef({context:null,buffer:null,source:null,offset:0,startedAt:0,playing:false});
  const [elapsed,setElapsed]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [motion,setMotion]=useState('idle');
  const [pose,setPose]=useState('unknown');
  const [message,setMessage]=useState('Enable flip mode, or press play.');
  const [finished,setFinished]=useState(false);
  const lock=useRef(null);
  const face=useRef(false);
  const debounce=useRef(null);
  const seen=useRef(false);
  const permissionInProgress=useRef(false);
  const finishedRef=useRef(false);

  const prepareAudio=useCallback(()=>{
    const e=engine.current;
    if(!e.context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio) throw new Error('Audio unavailable');
      e.context=new Audio();
      // Resume synchronously in the tap handler, before awaiting sensor permission.
    }
    const resume=e.context.resume();
    return resume.then(()=>{
      if(e.context.state!=='running') throw new Error('Audio suspended');
      if(!e.buffer)e.buffer=createDemoBuffer(e.context);
    });
  },[]);

  const start=useCallback(()=>{
    const e=engine.current;
    if(e.playing)return;
    if(!e.context||e.context.state!=='running'||!e.buffer){
      setMessage('Tap Play to unlock audio.');
      return;
    }
    if(e.offset>=DURATION)e.offset=0;
    const source=e.context.createBufferSource();
    source.buffer=e.buffer;source.connect(e.context.destination);
    e.source=source;e.startedAt=e.context.currentTime;e.playing=true;
    finishedRef.current=false;setFinished(false);setPlaying(true);setMessage('Playing test sound');
    source.onended=()=>{
      if(e.source!==source)return;
      e.source=null;e.playing=false;e.offset=DURATION;
      setElapsed(DURATION);setPlaying(false);setFinished(true);finishedRef.current=true;
      setMessage('Preview finished. Reset to play again.');
    };
    source.start(0,e.offset,DURATION-e.offset);
  },[]);

  function pause(){
    const e=engine.current;
    if(!e.playing)return;
    e.offset=Math.min(DURATION,e.offset+e.context.currentTime-e.startedAt);
    const source=e.source;e.source=null;e.playing=false;
    if(source){source.onended=null;source.stop();source.disconnect();}
    setPlaying(false);setElapsed(e.offset);setMessage('Paused');
  }
  function reset(){
    pause();engine.current.offset=0;finishedRef.current=false;
    setElapsed(0);setFinished(false);
    setMessage(motion==='active'?'Ready · flip screen-down':'Ready');
  }
  async function manual(){
    if(engine.current.playing){pause();return;}
    try{await prepareAudio();start();}catch{setMessage('Audio unavailable. Tap Play to retry.');}
  }
  async function enableFlip(){
    if(permissionInProgress.current)return;
    if(motion==='active'){
      setMotion('idle');setPose('unknown');setMessage('Flip mode off');return;
    }
    permissionInProgress.current=true;
    try{
      const audioPromise=prepareAudio();
      // Attach handlers immediately so a declined sensor prompt cannot leave an unhandled rejection.
      const sensorPromise=typeof window.DeviceOrientationEvent==='undefined'
        ?Promise.resolve('unavailable')
        :typeof window.DeviceOrientationEvent.requestPermission==='function'
          ?window.DeviceOrientationEvent.requestPermission()
          :Promise.resolve('granted');
      const [audioResult,sensorResult]=await Promise.allSettled([audioPromise,sensorPromise]);
      if(audioResult.status==='rejected'){setMessage('Audio could not be unlocked. Use Play to retry.');setMotion('idle');return;}
      if(sensorResult.status==='rejected'||sensorResult.value!=='granted'){
        setMotion('unavailable');setMessage('Motion access unavailable. Use Play.');return;
      }
      seen.current=false;face.current=false;setMotion('active');setMessage('Place your phone screen-down.');
      if(navigator.wakeLock && !document.hidden){
        navigator.wakeLock.request('screen').then(l=>{lock.current=l;}).catch(()=>{});
      }
    }catch{setMotion('unavailable');setMessage('Motion access unavailable. Use Play.');}
    finally{permissionInProgress.current=false;}
  }

  useEffect(()=>{
    if(motion!=='active'){
      if(lock.current){lock.current.release().catch(()=>{});lock.current=null;}
      return;
    }
    function onOrientation(event){
      const {beta,gamma}=event;
      if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
      seen.current=true;
      // The sign of the device Z-axis relative to up: near -1 = face down.
      const normal=Math.cos(beta*Math.PI/180)*Math.cos(gamma*Math.PI/180);
      if(normal<-0.91){
        if(face.current||debounce.current!==null)return;
        debounce.current=window.setTimeout(()=>{
          debounce.current=null;face.current=true;setPose('down');
          if(!finishedRef.current)start();
        },450);
      }else if(normal>-.70){
        if(debounce.current!==null){clearTimeout(debounce.current);debounce.current=null;}
        if(face.current){face.current=false;}
        setPose(normal>.75?'up':'tilted');
      }
    }
    window.addEventListener('deviceorientation',onOrientation);
    const watchdog=setTimeout(()=>{
      if(!seen.current){setMessage('No motion readings. Check Safari permissions or use Play.');}
    },4500);
    return ()=>{
      window.removeEventListener('deviceorientation',onOrientation);
      clearTimeout(watchdog);clearTimeout(debounce.current);debounce.current=null;face.current=false;
    };
  },[motion,start]);

  useEffect(()=>{
    if(!playing)return;
    const timer=setInterval(()=>{
      const e=engine.current;
      if(e.playing)setElapsed(Math.min(DURATION,e.offset+e.context.currentTime-e.startedAt));
    },80);
    return ()=>clearInterval(timer);
  },[playing]);

  useEffect(()=>{
    const visibility=()=>{
      if(document.hidden&&engine.current.playing){pause();setMessage('Paused · return to the app to resume.');}
    };
    document.addEventListener('visibilitychange',visibility);
    return ()=>document.removeEventListener('visibilitychange',visibility);
  },[]);

  return <div className="shell">
    <header><div className="brand"><span className="brand-mark"><AudioLines size={23}/></span>la<span>rokola.</span></div><div className="demo"><span/> Demo</div></header>
    <main>
      <section className="player" aria-label="Music player">
        <div className="player-top"><span><Volume2 size={17}/> Preview</span><span>30 sec</span></div>
        <div className="stage" aria-hidden="true"><div className="glow"/><div className={'record '+(playing?'spinning':'')}><div className="label"><Disc3 size={42} strokeWidth={1.5}/></div></div></div>
        <div className={'wave '+(playing?'moving':'')} aria-hidden="true">{bars.map((h,i)=><i key={i} className={i/bars.length<elapsed/DURATION?'passed':''} style={{'--bar':h+'%','--delay':(i%7)*.085+'s'}}/>)}</div>
        <div className="track" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={30} aria-valuenow={Math.floor(elapsed)}><span style={{width:elapsed/DURATION*100+'%'}}/></div>
        <div className="times"><span>{time(elapsed)}</span><span>0:30</span></div>
        <div className="controls"><button className="reset" onClick={reset} aria-label="Reset preview"><RotateCcw size={23}/></button><button className="play" onClick={manual} aria-label={playing?'Pause':'Play'}>{playing?<Pause size={32} fill="currentColor"/>:<Play size={32} fill="currentColor"/>}</button><div/></div>
        <p className="status" role="status" aria-live="polite">{message}</p>
      </section>
      <button className={'flip '+(motion==='active'?'enabled':'')} onClick={enableFlip} aria-pressed={motion==='active'}>
        <span className="phone-icon"><Smartphone size={24}/></span>
        <span className="flip-text"><strong>{motion==='active'?'Flip mode on':'Enable flip mode'}</strong><small>{motion==='active'?(pose==='down'?'Screen-down detected':'Place phone screen-down'):'Automatically start playback'}</small></span>
        <span className="switch" aria-hidden="true">{motion==='active'&&<Check size={15}/>}</span>
      </button>
      <p className="note">Test sound only · music catalog not connected</p>
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
if(import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}
