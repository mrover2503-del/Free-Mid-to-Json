(function(root){
'use strict';
// Single-fundamental estimation. This is deliberately not labelled full-song transcription.
function detect(samples,start,rate){
 const size=1024,maxLag=Math.min(400,Math.floor(rate/65)),minLag=Math.max(2,Math.floor(rate/1200));
 if(start+size+maxLag>=samples.length)return null;
 let mean=0,power=0;
 for(let i=0;i<size;i++)mean+=samples[start+i];mean/=size;
 for(let i=0;i<size;i++){const x=samples[start+i]-mean;power+=x*x;}
 const rms=Math.sqrt(power/size);if(rms<0.008)return null;
 const diff=new Float64Array(maxLag+1);let total=0;
 for(let lag=1;lag<=maxLag;lag++){
  let d=0;for(let i=0;i<size;i++){const x=samples[start+i]-samples[start+i+lag];d+=x*x;}
  total+=d;diff[lag]=total?d*lag/total:1;
 }
 let lag=-1;
 for(let i=minLag;i<maxLag;i++)if(diff[i]<0.15){while(i+1<maxLag&&diff[i+1]<diff[i])i++;lag=i;break;}
 if(lag<0)return null;
 const a=diff[lag-1],b=diff[lag],c=diff[lag+1],den=a-2*b+c;
 const refined=lag+(den?Math.max(-0.5,Math.min(0.5,(a-c)/(2*den))):0);
 const pitch=Math.round(69+12*Math.log2(rate/refined/440));
 return pitch>=36&&pitch<=96?{pitch,rms,confidence:1-b}:null;
}
function transcribe(samples,rate,bpm=120,progress=()=>{}){
 if(!(samples instanceof Float32Array)||rate!==16000||samples.length>16000*300)throw Error('오디오 분석은 16kHz, 최대 5분을 지원합니다.');
 const hop=320,notes=[];let active=null,candidate=null,candidateAt=0,count=0,misses=0;
 const end=at=>{if(active&&at-active.timeSeconds>=0.06)notes.push({...active,durationSeconds:at-active.timeSeconds});active=null;};
 for(let start=0;start+1424<samples.length;start+=hop){
  const at=start/rate,hit=detect(samples,start,rate);
  if(!hit){candidate=null;count=0;if(++misses>=3)end(Math.max(0,at-0.04));}
  else{
   misses=0;
   if(candidate===hit.pitch)count++;else{candidate=hit.pitch;candidateAt=at;count=1;}
   if(count===3&&(!active||active.pitch!==candidate)){
    end(candidateAt);active={pitch:candidate,channel:0,timeSeconds:candidateAt,velocity:Math.min(127,Math.round(hit.rms*500))};
   }
  }
  if(start%(hop*25)===0)progress(start/samples.length);
 }
 end(samples.length/rate);progress(1);
 if(!notes.length)throw Error('안정된 음높이를 찾지 못했습니다. 단독 악기/보컬 음원 또는 MIDI를 사용하세요.');
 return {title:'Audio',durationSeconds:samples.length/rate,tempos:[{bpm}],notes};
}
root.AudioPitch={detect,transcribe};
if(typeof module!=='undefined')module.exports=root.AudioPitch;
})(typeof self!=='undefined'?self:globalThis);
