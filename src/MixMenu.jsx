import React,{useEffect,useRef,useState} from 'react';
import {X,Shuffle,RotateCcw} from 'lucide-react';
import {REGIONS,DEFAULT_MIX,adjustMix} from './musicMix.js';

export default function MixMenu({mix,onClose,onApply}){
  const [draft,setDraft]=useState(()=>({...mix}));
  const dialog=useRef(null);
  useEffect(()=>{dialog.current?.showModal();},[]);
  return <dialog className="mix-dialog" ref={dialog} aria-labelledby="mix-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div className="mix-content">
      <div className="mix-heading"><div><h2 id="mix-title">Music mix</h2><p>Choose what you want to hear.</p></div><button className="icon-button close-menu" onClick={onClose} aria-label="Close menu"><X size={21}/></button></div>
      <div className="mix-summary" aria-label="Music distribution">{REGIONS.map(r=><span key={r.id} style={{width:draft[r.id]+'%',background:r.color}}/>)}</div>
      <div className="mix-sliders">
        {REGIONS.map(r=><label className="mix-row" key={r.id} style={{'--mix-color':r.color,'--mix-value':draft[r.id]+'%'}}>
          <span className="mix-row-label"><span>{r.flag} {r.label}</span><strong>{draft[r.id]}%</strong></span>
          <input type="range" min="0" max="100" step="1" value={draft[r.id]} aria-label={r.label+' percentage'} onChange={e=>setDraft(current=>adjustMix(current,r.id,e.target.value))}/>
        </label>)}
      </div>
      <div className="mix-foot"><span>0% excludes a category.</span><button onClick={()=>setDraft({...DEFAULT_MIX})} className="text-button"><RotateCcw size={14}/> Reset mix</button></div>
      <button className="apply-mix" onClick={()=>onApply(draft)}><Shuffle size={19}/> Apply & start new game</button>
    </div>
  </dialog>;
}
