import pilot from '../catalog/pilot/tracks.json';
import {resolveItunesPreviews} from './providers/itunes.js';
export const tracks=pilot.tracks;
export function shuffle(values){
  const copy=[...values];
  for(let n=copy.length-1;n>0;n--){const j=Math.floor(Math.random()*(n+1));[copy[n],copy[j]]=[copy[j],copy[n]];}
  return copy;
}
// The ten-track pilot directly checks and streams the provider's catalog previews.
// This is a technical prototype, not a grant of permission for a released game.
export async function loadSources(){
  const {sources}=await resolveItunesPreviews(tracks,{country:'MX'});
  return Object.fromEntries(sources);
}
