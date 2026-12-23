'use strict';
importScripts('audio-pitch.js');
onmessage=e=>{
 try{
  const result=AudioPitch.transcribe(new Float32Array(e.data.samples),e.data.rate,e.data.bpm,value=>postMessage({progress:value}));
  postMessage({result});
 }catch(error){postMessage({error:error.message||String(error)});}
};
