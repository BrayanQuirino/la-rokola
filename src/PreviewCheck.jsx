import React,{useEffect,useRef,useState} from 'react';
import {AudioLines,Disc3,Play,Pause,SkipForward,RotateCcw,ExternalLink,RefreshCw} from 'lucide-react';
import {tracks} from './catalog.js';
import {resolveItunesPreviews} from './providers/itunes.js';

const format=s=>'0:'+String(Math.floor(Math.min(30,s||0))).padStart(2,'0');
// Dedicated catalog-preview diagnostic; it does not hide metadata or use a guessing mechanic.
// A single media element is reused, streaming audio directly from its original server.
export default function PreviewCheck(){
  const [entries,setEntries]=useState([]);
  const [errors,setErrors]=useState(0);
  const [index,setIndex]=useState(0);
  const [elapsed,setElapsed]=useState(0);
  const [playing,setPlaying]=useState(false);
  const [status,setStatus]=useState('Checking catalog previews…');
  const [loading,setLoading]=useState(true);
  const audio=useRef(null);
  const generation=useRef(0);
  const current=entries[index];
  useEffect(()=>{
    let active=true;
    resolveItunesPreviews(tracks).then(({sources,errors})=>{
      if(!active)return;
      const next=tracks.flatMap(t=>sources.has(t.id)?[{track:t,source:sources.get(t.id)}]:[]);
      setEntries(next);setErrors(errors.length);setStatus(next.length?'Ready to preview':'No previews available');setLoading(false);
    }).catch(()=>{if(active){setStatus('Could not load previews');setLoading(false);}});
    return()=>{active=false;};
  },[]);
  useEffect(()=>{
    const el=audio.current;if(!el)return;
    generation.current++;
    el.pause();el.removeAttribute('src');el.load();setElapsed(0);setPlaying(false);
    if(current){el.src=current.source.url;el.load();setStatus('Ready to preview');}
    return()=>{el.pause();el.removeAttribute('src');el.load();};
  },[current?.source.url]);
  function guard(){
    const el=audio.current;if(!el)return;
    if(el.currentTime>=30){el.pause();el.currentTime=30;setElapsed(30);setStatus('Preview complete');}
    else setElapsed(el.currentTime||0);
  }
  useEffect(()=>{
    if(!playing)return;
    const id=setInterval(guard,80);return()=>clearInterval(id);
  },[playing]);
  useEffect(()=>{
    const handler=()=>{if(document.hidden)audio.current?.pause();};
    document.addEventListener('visibilitychange',handler);return()=>document.removeEventListener('visibilitychange',handler);
  },[]);
  async function play(){
    const el=audio.current;if(!el||!current)return;
    if(!el.paused){el.pause();return;}
    if(el.ended||el.currentTime>=30)el.currentTime=0;
    const token=generation.current;
    try{await el.play();}catch{if(token===generation.current)setStatus('Playback blocked or unavailable. Tap Play again or choose Next.');}
  }
  function reset(){const el=audio.current;if(el){el.pause();try{el.currentTime=0;}catch{}}setElapsed(0);setStatus('Ready to preview');}
  function next(){audio.current?.pause();setIndex(i=>(i+1)%entries.length);}
  function previous(){audio.current?.pause();setIndex(i=>(i+entries.length-1)%entries.length);}
  return <div className="shell">
    <header><div className="brand"><span className="brand-mark"><AudioLines size={23}/></span>la<span>rokola.</span></div><div className="demo"><span/> Preview check</div></header>
    <main>
      <audio ref={audio} preload="metadata" playsInline onTimeUpdate={guard} onPlaying={()=>{setPlaying(true);setStatus('Playing preview');}} onPause={()=>setPlaying(false)} onEnded={()=>{setPlaying(false);setStatus('Preview complete');}} onError={()=>{if(audio.current?.getAttribute('src'))setStatus('Preview unavailable. Choose Next.');}} />
      <section className="player">
        <div className="player-top"><span>iTunes catalog preview</span><span>{entries.length?index+1:0} / {entries.length}</span></div>
        <div className="stage"><div className="glow"/><div className={'record '+(playing?'spinning':'')}><div className="label"><Disc3 size={42} strokeWidth={1.5}/></div></div></div>
        {current&&<div className="preview-title"><h1>{current.track.title}</h1><p>{current.source.artist}</p><small>{current.source.album}</small></div>}
        <div className="track" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={30} aria-valuenow={Math.floor(elapsed)}><span style={{width:Math.min(100,elapsed/30*100)+'%'}}/></div>
        <div className="times"><span>{format(elapsed)}</span><span>0:30</span></div>
        <div className="controls">
          <button className="reset" disabled={!current} onClick={reset} aria-label="Restart preview"><RotateCcw size={23}/></button>
          <button className="play" disabled={!current||loading} onClick={play} aria-label={playing?'Pause':'Play'}>{loading?<RefreshCw size={30} className="spinner"/>:playing?<Pause size={32} fill="currentColor"/>:<Play size={32} fill="currentColor"/>}</button>
          <button className="reset" disabled={entries.length<2} onClick={next} aria-label="Next preview"><SkipForward size={23}/></button>
        </div>
        <p className="status" role="status">{status}</p>
        {current&&<a className="store-link" href={current.source.store_url} target="_blank" rel="noreferrer noopener">Open in iTunes <ExternalLink size={15}/></a>}
        <p className="note">Preview provided courtesy of iTunes.</p>
        {errors>0&&<p className="note">{errors} catalog entries unavailable in this session.</p>}
      </section>
      <div className="preview-nav"><button className="reveal" disabled={entries.length<2} onClick={previous}>Previous</button><button className="reveal" disabled={entries.length<2} onClick={next}>Next</button></div>
      <p className="note">Technical preview check · no guessing game</p>
      <a className="back-link" href="./">Return to La Rokola</a>
    </main>
  </div>;
}
