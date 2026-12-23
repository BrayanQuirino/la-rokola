export const REGIONS=[
  {id:'mexico',label:'Mexico',flag:'🇲🇽',color:'#a5e66e'},
  {id:'japan',label:'Japan',flag:'🇯🇵',color:'#f58eac'},
  {id:'latin_spain',label:'Latin America & Spain',flag:'🌎',color:'#f3c16c'},
  {id:'international',label:'International',flag:'🌐',color:'#ad9aff'}
];
export const DEFAULT_MIX={mexico:30,japan:20,latin_spain:20,international:30};
const STORAGE_KEY='la-rokola-mix-v1';
function allocate(keys,weights,total){
  const sum=keys.reduce((n,k)=>n+Math.max(0,Number(weights[k])||0),0);
  const portions=keys.map(k=>({k,exact:sum?total*Math.max(0,Number(weights[k])||0)/sum:total/keys.length}));
  const result=Object.fromEntries(portions.map(p=>[p.k,Math.floor(p.exact)]));
  let remaining=total-Object.values(result).reduce((a,b)=>a+b,0);
  portions.sort((a,b)=>(b.exact-Math.floor(b.exact))-(a.exact-Math.floor(a.exact)));
  for(let i=0;i<remaining;i++)result[portions[i%portions.length].k]++;
  return result;
}
export function normalizeMix(value){
  const keys=REGIONS.map(r=>r.id);
  if(!value||typeof value!=='object'||!keys.some(k=>Number.isFinite(Number(value[k]))&&Number(value[k])>0))return {...DEFAULT_MIX};
  const safe=Object.fromEntries(keys.map(k=>[k,Math.max(0,Math.min(100,Number(value[k])||0))]));
  return allocate(keys,safe,100);
}
export function adjustMix(mix,region,value){
  const amount=Math.max(0,Math.min(100,Math.round(Number(value)||0)));
  const others=REGIONS.map(r=>r.id).filter(k=>k!==region);
  const weights=others.some(k=>mix[k]>0)?mix:DEFAULT_MIX;
  return {...allocate(others,weights,100-amount),[region]:amount};
}
export function readMix(){
  try{return normalizeMix(JSON.parse(localStorage.getItem(STORAGE_KEY)));}catch{return {...DEFAULT_MIX};}
}
export function saveMix(mix){
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(normalizeMix(mix)));}catch{}
}
