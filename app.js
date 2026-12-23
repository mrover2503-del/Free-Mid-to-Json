"use strict";
const $=id=>document.getElementById(id);
let selected=null,output=null,busy=false,controller=null;
const fields=["midi","title","filename","bpm","steps","grouping","transpose","drums"];
function status(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error);}
function refresh(){$("convert").disabled=busy||!selected;}
function invalidate(){output=null;$("output").hidden=true;$("empty").hidden=false;$("resultTag").textContent="대기 중";$("resultTag").classList.remove("done");$("downloadAll").hidden=true;}
function choose(file){
 if(busy||!file)return;
 if(!/\.(midi?|mp3)$/i.test(file.name)||file.size===0||file.size>20*1024*1024){status("20MB 이하의 .mid, .midi 또는 .mp3 파일을 선택하세요.",true);return;}
 selected=file;const base=file.name.replace(/\.(midi?|mp3)$/i,"");
 $("fileLabel").textContent=file.name;$("fileDetail").textContent=formatBytes(file.size)+" · 눌러서 다른 파일 선택";
 $("title").value=base;$("filename").value=base+".json";invalidate();status("");refresh();
}
function formatBytes(n){return n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(1)+" MB";}
$("midi").addEventListener("change",e=>{choose(e.target.files[0]);e.target.value="";});
for(const name of ["dragenter","dragover"]){$("drop").addEventListener(name,e=>{e.preventDefault();$("drop").classList.add("active");});}
for(const name of ["dragleave","drop"]){$("drop").addEventListener(name,e=>{e.preventDefault();$("drop").classList.remove("active");if(name==="drop")choose(e.dataTransfer.files[0]);});}
for(const id of fields.slice(1))$(id).addEventListener("input",()=>{invalidate();status("");});
function displayChannel(){
 if(!output)return;const item=output.items[Number($("channel").value)];
 $("notes").textContent=item.noteAttacks.toLocaleString();
 $("duration").textContent=output.result.durationSeconds.toFixed(1)+"초";
 $("summary").textContent=output.result.bpm+" BPM · "+item.song.events.length.toLocaleString()+" 스텝 · "+formatBytes(new Blob([item.json]).size)+(item.midiChannel?" · MIDI 채널 "+item.midiChannel:"");
 $("preview").textContent=item.json.slice(0,14000)+(item.json.length>14000?"\n… 미리보기 생략 (다운로드에는 전체 내용 포함)":"");
}
$("form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!selected)return;busy=true;refresh();invalidate();fields.forEach(id=>$(id).disabled=true);
 try{
  const title=$("title").value.trim()||selected.name.replace(/\.(midi?|mp3)$/i,"");
  let base=$("filename").value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,"_").replace(/\.json$/i,"").trim()||"song";
  controller=new AbortController();$("cancel").hidden=false;
  const isAudio=/\.mp3$/i.test(selected.name);
  const requestedBpm=$("bpm").value===""?(isAudio?120:null):Number($("bpm").value);
  if(requestedBpm!==null&&(!Number.isInteger(requestedBpm)||requestedBpm<60||requestedBpm>160))throw Error("BPM은 60~160 정수여야 합니다.");
  status(isAudio?"MP3를 읽는 중…":"MIDI 파일을 읽는 중…");
  const midi=isAudio?await AudioConverter.parse(selected,requestedBpm,message=>status(message),controller.signal):MidiConverter.parseMidi(await selected.arrayBuffer(),title);
  const result=MidiConverter.toJukebox(midi,{title,bpm:$("bpm").value===""?null:Number($("bpm").value),steps:Number($("steps").value),grouping:$("grouping").value,transpose:Number($("transpose").value),includeDrums:$("drums").checked});
  const items=result.files.map((item,i)=>({...item,filename:base+(result.files.length>1?"_ch"+(i+1):"")+".json",json:JSON.stringify(item.song)}));
  output={result,items,base};$("channel").replaceChildren();
  items.forEach((item,i)=>{const option=document.createElement("option");option.value=i;option.textContent="채널 "+(i+1)+" · "+item.filename;$("channel").append(option);});
  $("channelLabel").hidden=items.length===1;$("size").textContent=String(items.length);
  displayChannel();$("empty").hidden=true;$("output").hidden=false;$("downloadAll").hidden=items.length===1;
  $("resultTag").textContent="완료";$("resultTag").classList.add("done");
  let message="변환 완료 · "+items.length+"개 채널 파일";
  if(isAudio)message+=" · MP3 주선율 추정 (반주·동시음 복원 아님)";
  if(result.folded)message+=" · 옥타브 보정 "+result.folded+"음";
  if(result.ignored)message+=" · 제외된 타악기 "+result.ignored+"음";
  if(result.collisions)message+=" · 같은 시간/음높이로 합쳐진 "+result.collisions+"음";
  status(message);
 }catch(err){status(err.message||String(err),true);}
 finally{controller=null;$("cancel").hidden=true;busy=false;fields.forEach(id=>$(id).disabled=false);refresh();}
});
function download(blob,filename){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
$("channel").addEventListener("change",displayChannel);
$("download").addEventListener("click",()=>{if(!output)return;const item=output.items[Number($("channel").value)];download(new Blob([item.json],{type:"application/json;charset=utf-8"}),item.filename);});
$("downloadAll").addEventListener("click",()=>{if(!output)return;try{download(JukeboxZip.makeZip(output.items.map(i=>({name:i.filename,text:i.json}))),output.base+".zip");}catch(err){status(err.message||String(err),true);}});

$("cancel").addEventListener("click",()=>controller?.abort());
