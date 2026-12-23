'use strict';
window.AudioConverter={async parse(file,bpm,progress,signal){
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 if(!Offline||!window.Worker)throw Error('이 브라우저는 오디오 변환을 지원하지 않습니다. 최신 브라우저 또는 MIDI를 사용하세요.');
 if(signal.aborted)throw Error('변환 취소');
 progress('MP3 디코딩 중…');
 const decoder=new Offline(1,1,16000);
 let buffer;
 try{buffer=await decoder.decodeAudioData(await file.arrayBuffer());}
 catch(error){throw Error('MP3를 읽지 못했습니다. 손상되지 않은 MP3 파일인지 확인하세요.');}
 if(signal.aborted)throw Error('변환 취소');
 if(buffer.duration>300)throw Error('MP3는 최대 5분까지 지원합니다. 구간을 잘라 다시 선택하세요.');
 // Choose the highest-energy channel to avoid cancelling anti-phase stereo.
 let chosen=0,best=-1;
 for(let c=0;c<buffer.numberOfChannels;c++){const data=buffer.getChannelData(c);let energy=0;for(let i=0;i<data.length;i+=16)energy+=data[i]*data[i];if(energy>best){best=energy;chosen=c;}}
 const pcm=buffer.getChannelData(chosen).slice();buffer=null;
 return await new Promise((resolve,reject)=>{
  const worker=new Worker('audio-worker.js');
  const finish=(error,result)=>{worker.terminate();signal.removeEventListener('abort',abort);error?reject(error):resolve(result);};
  const abort=()=>finish(Error('변환 취소'));
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>finish(Error('오디오 분석을 시작하지 못했습니다. 페이지를 새로고침하세요.'));
  worker.onmessage=e=>{if(e.data.error)finish(Error(e.data.error));else if(e.data.result)finish(null,e.data.result);else progress('주선율 추정 중… '+Math.round(e.data.progress*100)+'%');};
  worker.postMessage({samples:pcm.buffer,rate:16000,bpm},[pcm.buffer]);
 });
}};
