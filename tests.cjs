const {test}=require("node:test"),assert=require("node:assert/strict");
const {parseMidi}=require("./converter.js");
function file(tracks,format=tracks.length>1?1:0,division=480){
 const h=Buffer.alloc(14);h.write("MThd");h.writeUInt32BE(6,4);h.writeUInt16BE(format,8);h.writeUInt16BE(tracks.length,10);h.writeUInt16BE(division,12);
 return Buffer.concat([h,...tracks.map(t=>{const c=Buffer.alloc(8);c.write("MTrk");c.writeUInt32BE(t.length,4);return Buffer.concat([c,Buffer.from(t)]);})]);
}
const end=[0,255,47,0];
test("note velocity, running status, timing",()=>{
 const m=parseMidi(file([[0,192,4,0,144,60,100,0x83,0x60,60,0,...end]]),"Test");
 assert.equal(m.title,"Test");assert.equal(m.notes.length,1);assert.equal(m.notes[0].program,4);assert.equal(m.notes[0].durationSeconds,0.5);
});
test("multiple tracks and tempo changes",()=>{
 const m=parseMidi(file([[0,255,81,3,7,161,32,0x83,0x60,255,81,3,15,66,64,...end],[0,144,64,90,0x87,0x40,128,64,0,...end]]));
 assert.equal(m.notes[0].durationSeconds,1.5);assert.equal(m.tempos.length,2);
});
test("invalid/truncated files",()=>{assert.throws(()=>parseMidi(Buffer.from("broken")));assert.throws(()=>parseMidi(file([[0,144,60,...end]])));assert.throws(()=>parseMidi(file([end],0,0xe728)));});
test("overlapping notes and dangling note",()=>{
 const m=parseMidi(file([[0,144,60,100,0,60,50,120,128,60,0,120,255,47,0]]));
 assert.equal(m.notes.length,2);assert.equal(m.unclosedNotes,1);assert.equal(m.notes[1].endTick,240);
});
const {toJukebox}=require("./converter.js");
function fixture(pitches){
 return {title:"Test",durationSeconds:1,tempos:[{bpm:120}],notes:pitches.map((pitch,i)=>({pitch,channel:0,timeSeconds:i%2?0.25:0}))};
}
test("worldedit-jukebox exact keys and bit masks",()=>{
 const r=toJukebox(fixture([62,66,67]));
 assert.deepEqual(Object.keys(r.files[0].song),["format","title","bpm","pitches","events"]);
 assert.deepEqual(r.files[0].song,{format:"worldedit-jukebox-v1",title:"Test — 채널 1",bpm:120,pitches:[8,12,13,0,0,0,0,0,0,0,0,0],events:[5,0,2,0,0,0,0,0]});
});
test("13 pitch values split without losing events or shared timeline",()=>{
 const r=toJukebox(fixture(Array.from({length:13},(_,i)=>54+i)));
 assert.equal(r.files.length,2);
 assert.equal(r.files[0].song.pitches.length,12);
 assert.equal(r.files[1].song.pitches.length,12);
 assert.equal(r.files[0].song.events.length,r.files[1].song.events.length);
 assert.equal(r.files[0].noteAttacks+r.files[1].noteAttacks,13);
 assert.ok(r.files.every(f=>f.song.events.every(x=>x>=0&&x<=4095)));
});
test("octave fold, percussion and duplicate attacks",()=>{
 const m=fixture([42,54]);m.notes[1].timeSeconds=0;m.notes.push({pitch:80,channel:9,timeSeconds:0});
 const r=toJukebox(m);assert.equal(r.folded,1);assert.equal(r.collisions,1);assert.equal(r.ignored,1);
 assert.equal(r.files[0].song.events[0],1);
 assert.equal(toJukebox(m,{includeDrums:true}).sourceNotes,3);
});
test("real parse to Jukebox with fixed BPM",()=>{
 const m=parseMidi(file([[0,144,62,100,0x83,0x60,128,62,0,...end]]),"Test");
 const r=toJukebox(m,{bpm:120,steps:4});
 assert.deepEqual(r.files[0].song.events,[1,0,0,0]);
 assert.equal(r.files[0].song.pitches[0],8);
});
test("MIDI channel grouping",()=>{
 const m=fixture([62,62]);m.notes[1].channel=2;
 const r=toJukebox(m,{grouping:"channel"});assert.equal(r.files.length,2);assert.equal(r.files[1].midiChannel,3);
});
test("ZIP crc32 known reference",()=>{assert.equal(require("./zip.js").crc32(new TextEncoder().encode("123456789")),0xcbf43926);});
