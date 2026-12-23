(function(root){
"use strict";
function parseMidi(buffer,title=""){
 const a=new Uint8Array(buffer), view=new DataView(a.buffer,a.byteOffset,a.byteLength);
 let p=0,limit=a.length;
 const need=n=>{if(p+n>limit)throw Error("MIDI 파일이 잘렸거나 손상되었습니다.");};
 const u8=()=>{need(1);return a[p++];};
 const u16=()=>{need(2);const v=view.getUint16(p);p+=2;return v;};
 const u32=()=>{need(4);const v=view.getUint32(p);p+=4;return v;};
 const str=n=>{need(n);const v=String.fromCharCode(...a.subarray(p,p+n));p+=n;return v;};
 const vlq=()=>{let n=0;for(let i=0;i<4;i++){const b=u8();n=n*128+(b&127);if(!(b&128))return n;}throw Error("잘못된 MIDI 가변 길이 값입니다.");};
 const data=()=>{const v=u8();if(v>127)throw Error("잘못된 MIDI 데이터 바이트입니다.");return v;};
 if(str(4)!=="MThd")throw Error("표준 MIDI 파일(.mid/.midi)이 아닙니다.");
 const header=u32();if(header<6)throw Error("잘못된 MIDI 헤더입니다.");need(header);
 const format=u16(),trackCount=u16(),division=u16();p+=header-6;
 if(format>1||!trackCount||(format===0&&trackCount!==1))throw Error("MIDI 형식 0 및 1만 지원합니다.");
 if(!division||(division&0x8000))throw Error("SMPTE 시간 기반 MIDI는 지원하지 않습니다.");
 const tempos=[{tick:0,microsecondsPerBeat:500000}],notes=[],tracks=[];let maxTick=0,unclosedNotes=0;
 for(let track=0;track<trackCount;track++){
  limit=a.length;if(str(4)!=="MTrk")throw Error("MIDI 트랙을 찾을 수 없습니다.");
  const len=u32();need(len);const end=p+len;limit=end;
  let tick=0,running=0,name="",count=0;
  const active=new Map(),programs=new Uint8Array(16);
  while(p<end){
   tick+=vlq();let status=u8();
   if(status<128){if(!running)throw Error("잘못된 running status입니다.");p--;status=running;}
   else if(status<240)running=status;else running=0;
   if(status===255){
    const type=u8(),length=vlq();need(length);
    if(type===81&&length===3){const t=a[p]*65536+a[p+1]*256+a[p+2];if(t>0)tempos.push({tick,microsecondsPerBeat:t});}
    if(type===3)name=new TextDecoder().decode(a.subarray(p,p+length));
    p+=length;if(type===47){p=end;break;}continue;
   }
   if(status===240||status===247){const n=vlq();need(n);p+=n;continue;}
   if(status>=240)throw Error("지원하지 않는 MIDI 이벤트입니다.");
   const kind=status&240,channel=status&15,x=data(),y=(kind===192||kind===208)?0:data();
   if(kind===192)programs[channel]=x;
   if(kind===144&&y>0){
    const key=channel*128+x;if(!active.has(key))active.set(key,[]);
    active.get(key).push({track,channel,program:programs[channel],pitch:x,velocity:y,startTick:tick});
   }else if(kind===128||(kind===144&&y===0)){
    const key=channel*128+x,q=active.get(key);
    if(q?.length){const n=q.shift();if(!q.length)active.delete(key);notes.push({...n,endTick:tick});count++;}
   }
  }
  for(const q of active.values())for(const n of q){notes.push({...n,endTick:tick});count++;unclosedNotes++;}
  maxTick=Math.max(maxTick,tick);tracks.push({index:track,name,noteCount:count});p=end;
 }
 tempos.sort((x,y)=>x.tick-y.tick);const map=[];
 for(const t of tempos){if(map.length&&map.at(-1).tick===t.tick)map[map.length-1]=t;else map.push(t);}
 let seconds=0;
 for(let i=0;i<map.length;i++){if(i)seconds+=(map[i].tick-map[i-1].tick)*map[i-1].microsecondsPerBeat/(division*1e6);map[i].timeSeconds=seconds;}
 const time=t=>{let lo=0,hi=map.length-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(map[m].tick<=t)lo=m;else hi=m-1;}const k=map[lo];return k.timeSeconds+(t-k.tick)*k.microsecondsPerBeat/(division*1e6);};
 const round=n=>Math.round(n*1e6)/1e6;
 notes.sort((x,y)=>x.startTick-y.startTick||x.track-y.track||x.pitch-y.pitch);
 return {schema:"midi-json-v1",title,format,ticksPerBeat:division,durationSeconds:round(time(maxTick)),tempos:map.map(t=>({...t,timeSeconds:round(t.timeSeconds),bpm:round(60000000/t.microsecondsPerBeat)})),tracks,unclosedNotes,notes:notes.map(n=>({...n,timeSeconds:round(time(n.startTick)),durationSeconds:round(time(n.endTick)-time(n.startTick))}))};
}
// The target format stores a 12-bit mask of note attacks at each time step.
function toJukebox(midi,options={}){
 const title=String(options.title ?? midi.title ?? "Untitled").trim();
 if(!title||/[\x00-\x1f\x7f-\x9f]/.test(title))throw Error("곡 제목에 제어 문자를 사용할 수 없습니다.");
 const bpm=options.bpm==null?Math.round(midi.tempos[0].bpm):Number(options.bpm);
 const steps=Number(options.steps??4),transpose=Number(options.transpose??0);
 const grouping=options.grouping??"combined";
 if(!Number.isInteger(bpm)||bpm<60||bpm>160)throw Error("앱 호환 BPM은 60~160 사이의 정수여야 합니다.");
 if(steps!==4)throw Error("주크박스 앱은 박자당 4스텝만 지원합니다.");
 if(!Number.isInteger(transpose)||transpose<-48||transpose>48)throw Error("조옮김은 -48~48 사이의 정수여야 합니다.");
 if(!["combined","channel"].includes(grouping))throw Error("잘못된 채널 설정입니다.");
 const frameScale=bpm*steps/60;
 const groups=new Map();let collisions=0,ignored=0,folded=0,sourceNotes=0;
 let numberOfFrames=Math.max(1,Math.ceil(midi.durationSeconds*frameScale-1e-5));
 for(const n of midi.notes){
  if(n.channel===9&&!options.includeDrums){ignored++;continue;}
  let pitch=n.pitch+transpose-54;
  if(pitch<0||pitch>24){folded++;while(pitch<0)pitch+=12;while(pitch>24)pitch-=12;}
  const frame=Math.max(0,Math.round(n.timeSeconds*frameScale));
  numberOfFrames=Math.max(numberOfFrames,frame+1);
  const key=grouping==="channel"?n.channel:0;
  if(!groups.has(key))groups.set(key,new Map());
  const pitches=groups.get(key);if(!pitches.has(pitch))pitches.set(pitch,new Set());
  const frames=pitches.get(pitch);
  if(frames.has(frame))collisions++;
  frames.add(frame);sourceNotes++;
 }
 if(!sourceNotes)throw Error("변환할 음표가 없습니다. 타악기 채널 포함 설정을 확인하세요.");
 const banks=[];
 for(const [channel,pitches] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){
  const keys=[...pitches.keys()].sort((a,b)=>a-b);
  for(let i=0;i<keys.length;i+=12)banks.push({channel,pitches,keys:keys.slice(i,i+12)});
 }
 if(numberOfFrames>8192||numberOfFrames*banks.length>4000000)throw Error("앱은 파일당 최대 8192스텝을 지원합니다. 음원을 짧게 나누세요.");
 const files=banks.map((bank,i)=>{
  const masks=new Uint16Array(numberOfFrames);
  let noteAttacks=0;
  bank.keys.forEach((pitch,bit)=>{for(const frame of bank.pitches.get(pitch)){masks[frame]|=1<<bit;noteAttacks++;}});
  const pitches=[...bank.keys];while(pitches.length<12)pitches.push(0);
  return {song:{format:"worldedit-jukebox-v1",title:title.slice(0,60)+" — 채널 "+(i+1),bpm,pitches,events:Array.from(masks)},noteAttacks,midiChannel:grouping==="channel"?bank.channel+1:null};
 });
 return {files,sourceNotes,collisions,ignored,folded,frames:numberOfFrames,durationSeconds:numberOfFrames/frameScale,bpm,steps};
}
root.MidiConverter={parseMidi,toJukebox};
if(typeof module!=="undefined")module.exports={parseMidi,toJukebox};
})(globalThis);
