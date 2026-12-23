"use strict";
const $=id=>document.getElementById(id);
let selected=null,output=null,busy=false,worker=null,bundled=false;
function status(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error);}
function refresh(){$("convert").disabled=busy||!selected;}
function invalidate(){output=null;$("output").hidden=true;$("empty").hidden=false;$("resultTag").textContent="대기 중";$("resultTag").classList.remove("done");}
function choose(file){
 if(busy)return;
 if(!file){return;}
 if(!/\.midi?$/i.test(file.name)||file.size===0||file.size>20*1024*1024){status("20MB 이하의 .mid 또는 .midi 파일을 선택하세요.",true);return;}
 selected=file;const base=file.name.replace(/\.midi?$/i,"");
 $("fileLabel").textContent=file.name;$("fileDetail").textContent=formatBytes(file.size)+" · 눌러서 다른 파일 선택";
 $("title").value=base;$("filename").value=base+".json";invalidate();status("");refresh();
}
function formatBytes(n){return n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(1)+" MB";}
function setMode(){const py=$("mode").value==="python";$("pythonOptions").hidden=!py;$("genericHint").hidden=py;invalidate();status("");}
$("midi").addEventListener("change",e=>{choose(e.target.files[0]);e.target.value="";});
for(const name of ["dragenter","dragover"]){$("drop").addEventListener(name,e=>{e.preventDefault();$("drop").classList.add("active");});}
for(const name of ["dragleave","drop"]){$("drop").addEventListener(name,e=>{e.preventDefault();$("drop").classList.remove("active");if(name==="drop")choose(e.dataTransfer.files[0]);});}
$("mode").addEventListener("change",setMode);
for(const id of ["title","filename","script","packages"]){$(id).addEventListener("input",()=>{invalidate();status("");});}
async function detectScript(){
 try{const r=await fetch("midi_to_jukebox.py");if(r.ok){const s=await r.text();if(s.trim()&&!/^\s*</.test(s)){bundled=true;$("scriptHint").textContent="저장소의 midi_to_jukebox.py가 준비되어 있습니다. 파일을 별도로 선택할 필요가 없습니다.";if(!busy&&!selected){$("mode").value="python";setMode();}}}}catch{}
}
detectScript();
function runPython(payload){
 return new Promise((resolve,reject)=>{
  if(worker)worker.terminate();
  worker=new Worker("python-worker.js");const w=worker;
  let timer=setTimeout(()=>finish(new Error("변환 시간 제한을 초과했습니다.")),180000);
  function finish(err,result){clearTimeout(timer);w.terminate();if(worker===w)worker=null;err?reject(err):resolve(result);}
  w.onmessage=e=>{const m=e.data;if(m.type==="status")status(m.message);if(m.type==="done")finish(null,m.json);if(m.type==="error")finish(new Error(m.message));};
  w.onerror=e=>finish(new Error(e.message||"Python 실행에 실패했습니다."));
  w.postMessage(payload,[payload.midi]);
 });
}
$("form").addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!selected)return;busy=true;refresh();invalidate();
 const fields=["midi","title","filename","mode","script","packages"];fields.forEach(id=>$(id).disabled=true);
 try{
  const title=$("title").value.trim()||selected.name.replace(/\.midi?$/i,"");
  let filename=$("filename").value.trim().replace(/[\\/:*?"<>|\x00-\x1f]/g,"_")||"song.json";
  if(!/\.json$/i.test(filename))filename+=".json";
  status("MIDI 파일을 읽는 중…");const midi=await selected.arrayBuffer();let obj,json;
  if($("mode").value==="python"){
   const f=$("script").files[0];if(!f&&!bundled)throw Error("기존 midi_to_jukebox.py 파일을 선택해주세요.");
   const packages=$("packages").value.split(",").map(s=>s.trim()).filter(Boolean);
   if(packages.some(s=>!/^[A-Za-z0-9_.-]+(?:==[A-Za-z0-9_.-]+)?$/.test(s)))throw Error("패키지는 이름 또는 이름==버전 형식으로 입력하세요.");
   const source=f?await f.text():await (await fetch("midi_to_jukebox.py")).text();
   json=await runPython({midi,source,title,packages});obj=JSON.parse(json);
  }else{
   obj=MidiConverter.parseMidi(midi,title);json=JSON.stringify(obj,null,2)+"\n";
  }
  output={filename,json};$("notes").textContent=Array.isArray(obj?.notes)?obj.notes.length.toLocaleString():"—";
  $("duration").textContent=typeof obj?.durationSeconds==="number"?obj.durationSeconds.toFixed(1)+"초":"—";
  $("size").textContent=formatBytes(new Blob([json]).size);
  $("preview").textContent=json.slice(0,14000)+(json.length>14000?"\n… 미리보기 생략 (다운로드에는 전체 내용 포함)":"");
  $("empty").hidden=true;$("output").hidden=false;$("resultTag").textContent="완료";$("resultTag").classList.add("done");status("변환 완료. JSON을 다운로드할 수 있습니다.");
 }catch(err){status(err.message||String(err),true);}
 finally{busy=false;fields.forEach(id=>$(id).disabled=false);refresh();}
});
$("download").addEventListener("click",()=>{if(!output)return;const url=URL.createObjectURL(new Blob([output.json],{type:"application/json;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=output.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);});
