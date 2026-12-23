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
