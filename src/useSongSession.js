import {useCallback,useEffect,useRef,useState} from 'react';
import {createSession,BUFFER_SIZE,SESSION_LIMIT} from './catalog.js';

export default function useSongSession(){
  const [queue,setQueue]=useState([]),[sources,setSources]=useState({});
  const [index,setIndex]=useState(0),[exhausted,setExhausted]=useState(false);
  const [error,setError]=useState(''),[unavailable,setUnavailable]=useState(0);
  const sessionRef=useRef(null), position=useRef(0), mounted=useRef(false);
  const publish=useCallback(s=>{
    if(sessionRef.current!==s||!mounted.current)return;
    setQueue([...s.queue]);setSources({...s.sources});setExhausted(s.exhausted);setUnavailable(s.skipped);
  },[]);
  const pump=useCallback(async()=>{
    const s=sessionRef.current;
    if(!s||s.busy||s.exhausted||s.cancelled)return;
    s.busy=true;setError('');
    try{
      while(sessionRef.current===s&&mounted.current&&!s.exhausted&&s.queue.length-position.current<BUFFER_SIZE){
        await s.next();publish(s);
      }
    }catch(e){
      if(sessionRef.current===s&&mounted.current){publish(s);setError(e.message||'Could not load previews');}
    }finally{s.busy=false;}
  },[publish]);
  const restart=useCallback(()=>{
    if(sessionRef.current)sessionRef.current.cancelled=true;
    sessionRef.current=createSession();position.current=0;
    setQueue([]);setSources({});setIndex(0);setExhausted(false);setUnavailable(0);setError('');
    pump();
  },[pump]);
  useEffect(()=>{mounted.current=true;restart();return()=>{mounted.current=false;if(sessionRef.current)sessionRef.current.cancelled=true;};},[restart]);
  const advance=useCallback(()=>{
    if(position.current>=SESSION_LIMIT)return;
    position.current++;setIndex(position.current);pump();
  },[pump]);
  const done=exhausted&&index>=queue.length;
  return {queue,sources,index,advance,restart,retry:pump,unavailable,done,loading:!done&&!queue[index]&&!error,loadError:!done&&!queue[index]&&!!error,limit:SESSION_LIMIT};
}
