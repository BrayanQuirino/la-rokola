// An original synthesized pattern for verifying motion-triggered audio.
// Generated in memory; no music files, catalog or external media requests.
export const DURATION = 30;
export function createDemoBuffer(context) {
  const sampleRate = context.sampleRate;
  const buffer = context.createBuffer(1, sampleRate * DURATION, sampleRate);
  const data = buffer.getChannelData(0);
  const notes = [57,64,69,67,62,65,72,71,59,66,71,69,55,62,67,64];
  const beat = 0.36;
  for (let i=0;i<data.length;i++){
    const t=i/sampleRate, step=Math.floor(t/beat), local=t%beat;
    const hz=440*Math.pow(2,(notes[step%notes.length]-69)/12);
    const envelope=Math.min(1,local/0.025)*Math.max(0,1-local/beat)**1.8;
    const fade=Math.min(1,(DURATION-t)/0.15);
    data[i]=0.16*envelope*fade*(Math.sin(2*Math.PI*hz*local)+0.24*Math.sin(4*Math.PI*hz*local));
  }
  return buffer;
}

