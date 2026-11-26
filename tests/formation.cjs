const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
function scene(){
 const context=vm.createContext({performance,updateStatus(){},syncSwitches(){},surface:{density:1},
  switchReduced:{matches:false},switchContrast:{matches:false}});
 for(const file of ['model.js','formation.js','geometry.js'])vm.runInContext(readFileSync(join(__dirname,'../src',file),'utf8'),context);
 return vm.runInContext('({world,apps,formingDust,depositAt,firstRiver,beginFormation,beginEvaporation,advanceCore,currentDisk,displayedRiver,orbitTime,orbitPeriods,orbitInitial,orbitAngles,startTransition,advance,coreMotion,riverProgress,geometry,chartLayout,makeCamera,drawFormationDust})',context);
}
function close(a,b,eps=1e-6){assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`)}
test('desktop grain sequence, two sector maps and measured first contact',()=>{
 const s=scene(),d=s.formingDust;assert.equal(d.grains.length,896);assert.equal(d.levels.length,80);
 close(d.duration,3.1155697686353);close(s.firstRiver,1.6419404);
 assert.ok(s.depositAt(1641)<.025&&s.depositAt(1642)>=.025);
 assert.equal(s.depositAt(1250),0);assert.ok(d.levels.every(v=>v===0));
 s.depositAt(1800);assert.ok(d.levels.some(v=>v>.3)&&d.levels.some(v=>v<.001));
 close(s.depositAt(3200),1);assert.ok(d.levels.every(v=>Math.abs(1-v)<1e-6));
});
test('rivermouth takes 1250 ms after actual landing and the final plunge takes another second',()=>{
 const s=scene(),selected=s.apps.find(a=>a.selected),birth=27;
 s.beginFormation(birth);s.advanceCore(birth+.56);close(s.world.mass,1);close(s.displayedRiver(selected,birth+.56),0);
 s.advanceCore(birth+1.641);close(s.displayedRiver(selected,birth+1.641),0);
 for(const [dt,expected] of [[0,0],[1.25,.55],[2.25,1]]){
  const t=birth+s.firstRiver+dt;s.advanceCore(t);close(s.displayedRiver(selected,t),expected);
 }
 assert.equal(s.currentDisk(birth+4).mask,false);
});
test('all four materials advance clockwise using the original period and keep phase on a drain',()=>{
 const s=scene(),t=4;s.beginFormation(t);
 s.orbitPeriods.forEach((p,i)=>{
  close(s.orbitAngles(t)[i],s.orbitInitial[i]);
  close(s.orbitAngles(t+p/4)[i],s.orbitInitial[i]+Math.PI/2);
 });
 s.advanceCore(t+4);const a=s.orbitTime(t+4);s.beginEvaporation(t+4);
 close(s.orbitTime(t+4.11),a+.22);close(s.orbitTime(t+5),a+.44);
 s.advanceCore(t+5);s.beginFormation(t+5);close(s.orbitTime(t+5),a+.44);
});
test('evaporation keeps the horizon opaque and chart stationary until the terminal flash',()=>{
 const s=scene(),t=10;s.beginFormation(t-4);s.advanceCore(t);s.beginEvaporation(t);
 close(s.world.deathTerminal,1.05);s.advanceCore(t+.11);
 close(s.world.mass,1);close(s.currentDisk(t+.11).size,.8);close(s.world.ring,.5);
 s.advanceCore(t+.9);assert.ok(s.world.mass<.55);close(s.world.reveal,1);close(s.world.room,1);
 s.advanceCore(t+1.051);close(s.world.mass,0);close(s.world.reveal,0);close(s.world.room,1);
 s.advanceCore(t+1.30);assert.ok(s.world.room<1&&s.world.room>0);
 s.advanceCore(t+1.52);close(s.world.room,0);assert.ok(s.world.star>0);
 s.advanceCore(t+1.79);close(s.world.star,1);close(s.world.starSize,1);
});
test('cancel before confirmation, abort during deposition and resume mid-evaporation',()=>{
 const s=scene();s.startTransition(true,1);s.startTransition(false,1.1);s.advanceCore(1.4);
 close(s.world.star,1);close(s.world.reveal,0);assert.equal(s.world.death,-999);
 s.beginFormation(2);s.advanceCore(3.9);const ring=s.world.ring;s.beginEvaporation(3.9);
 close(s.world.deathTerminal,1.08);s.advanceCore(3.9);close(s.world.ring,ring);
 s.advanceCore(3.975);assert.ok(s.coreMotion.mask&&s.coreMotion.gain<.51);
 s.advanceCore(4.051);assert.equal(s.coreMotion.mask,false);close(s.world.ring,0);
 s.advanceCore(4.78);
 const before=[s.world.mass,s.world.reveal,s.world.room,s.world.starSize,s.coreMotion.lensHole];
 s.beginFormation(4.78);s.advanceCore(4.78);
 const after=[s.world.mass,s.world.reveal,s.world.room,s.world.starSize,s.coreMotion.lensHole];
 before.forEach((v,i)=>close(v,after[i]));
});
test('dust is present well past the old cutoff and deposits on both sides',()=>{
 const s=scene(),g=s.chartLayout(752,733,2);
 s.geometry.camera={disk:s.makeCamera(0,0,6),photon:s.makeCamera(0,0,.3)};
 s.beginFormation(1);s.advanceCore(3.2);s.drawFormationDust(g,3.2);
 assert.ok(s.geometry.rear.count>20&&s.geometry.front.count>20);
});
