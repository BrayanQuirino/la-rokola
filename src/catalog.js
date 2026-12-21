import pilot from '../catalog/pilot/tracks.json';
import {resolveAuthorizedSources} from './providers/authorized.js';
export const tracks=pilot.tracks;
export function shuffle(values){
  const copy=[...values];
  for(let n=copy.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[copy[n],copy[j]]=[copy[j],copy[n]];}
  return copy;
}
export async function loadSources(){
  const response=await fetch(new URL('./pilot-sources.json',document.baseURI),{cache:'no-store'});
  if(!response.ok)throw new Error('Audio configuration unavailable');
  return resolveAuthorizedSources(tracks,await response.json());
}
