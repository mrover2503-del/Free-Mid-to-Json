"use strict";
self.onmessage=async ({data})=>{
 const send=message=>postMessage({type:"status",message});
 try{
  send("Python 실행 환경을 불러오는 중…");
  importScripts("https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js");
  const py=await loadPyodide({indexURL:"https://cdn.jsdelivr.net/pyodide/v0.27.7/full/"});
  await py.loadPackagesFromImports(data.source);
  if(data.packages.length){
   send("Python 패키지를 설치하는 중…");await py.loadPackage("micropip");
   py.globals.set("requested_packages",data.packages);
   await py.runPythonAsync("import micropip\nawait micropip.install(list(requested_packages.to_py()))");
  }
  send("기존 Python 스크립트로 변환 중…");
  py.FS.writeFile("/input.mid",new Uint8Array(data.midi));py.FS.writeFile("/midi_to_jukebox.py",data.source);
  py.globals.set("song_title",data.title);
  await py.runPythonAsync(`import sys, runpy
sys.argv = ["/midi_to_jukebox.py", "/input.mid", "--title", song_title, "--output", "/output.json"]
try:
    runpy.run_path("/midi_to_jukebox.py", run_name="__main__")
except SystemExit as e:
    if e.code not in (None, 0):
        raise RuntimeError("Script exit: " + str(e.code))
`);
  const json=py.FS.readFile("/output.json",{encoding:"utf8"});JSON.parse(json);postMessage({type:"done",json});
 }catch(e){postMessage({type:"error",message:String(e.message||e)});}
};
