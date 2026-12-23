import {useCallback,useEffect,useRef,useState} from 'react';
import {createSession,PREFETCH_REMAINING} from './catalog.js';

export default function useSongSession(initialMix){
  const [queue,setQueue]=useState([]),[sources,setSources]=useState({});
  const [index,setIndex]=useState(0),[exhausted,setExhausted]=useState(false);
  const [error,setError]=useState('');
  const sessionRef=useRef(null),position=useRef(0),mounted=useRef(false);
  const retryTimer=useRef(null),mixRef=useRef(initialMix);
  const publish=useCallback(s=>{
    if(sessionRef.current!==s||!mounted.current)return;
    setQueue([...s.queue]);setSources({...s.sources});setExhausted(s.exhausted);
  },[]);
  const pump=useCallback(async function fill(){
    const s=sessionRef.current;
    if(!s||s.busy||s.exhausted||s.cancelled)return;
    clearTimeout(retryTimer.current);
    s.busy=true;setError('');
    try{
      let emptyBatches=0;
      while(sessionRef.current===s&&mounted.current&&!s.exhausted&&s.queue.length-position.current<=PREFETCH_REMAINING){
        const accepted=await s.next();publish(s);
        if(accepted)emptyBatches=0;else if(++emptyBatches>=3&&!s.exhausted)throw new Error('No previews available in recent batches');
      }
    }catch(e){
      if(sessionRef.current===s&&mounted.current){
        publish(s);setError(e.message||'Could not load previews');
        // Retry in background without clearing already playable songs.
        retryTimer.current=setTimeout(()=>{if(sessionRef.current===s&&mounted.current)fill();},/429/.test(e.message)?60000:5000);
      }
    }finally{s.busy=false;}
  },[publish]);
  const restart=useCallback((nextMix)=>{
    clearTimeout(retryTimer.current);
    if(sessionRef.current)sessionRef.current.cancelled=true;
    if(nextMix)mixRef.current=nextMix;
    sessionRef.current=createSession(mixRef.current);position.current=0;
    setQueue([]);setSources({});setIndex(0);setExhausted(false);setError('');
    pump();
  },[pump]);
  useEffect(()=>{mounted.current=true;restart();return()=>{mounted.current=false;clearTimeout(retryTimer.current);if(sessionRef.current)sessionRef.current.cancelled=true;};},[restart]);
  const advance=useCallback(()=>{
    const s=sessionRef.current;
    if(!s||!s.queue[position.current])return;
    position.current++;setIndex(position.current);pump();
  },[pump]);
  const done=exhausted&&index>=queue.length;
  return {queue,sources,index,advance,restart,retry:pump,done,loading:!done&&!queue[index]&&!error,loadError:!done&&!queue[index]&&!!error};
}
