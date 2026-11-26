const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

function scene(extra={}){
 const ctx=vm.createContext({performance,switchReduced:{matches:false},switchContrast:{matches:false},...extra});
 for(const name of ['model','traffic'])vm.runInContext(readFileSync(join(__dirname,'../src',name+'.js'),'utf8'),ctx);
 return vm.runInContext('({trafficState,advanceTraffic,world,apps,formatAdapterRate,adapterSample,traffic})',ctx);
}
const rate=(up,down)=>({up,down});
const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<=e,Math.abs(a-b)+' > '+e);

test('TUN and physical charts sample both directions, direct bytes only reach the physical chart',()=>{
 const {adapterSample}=scene();
 const [tun,physical]=adapterSample(1000,2000,4000,8000);
 assert.equal(tun.up+tun.down,3000);
 assert.equal(physical.up,5040);assert.equal(physical.down,10080);
 const [empty,physicalOnly]=adapterSample(0,0,300,600);
 assert.equal(empty.up+empty.down,0);assert.equal(physicalOnly.up+physicalOnly.down,900);
});
test('native chart history is 28 samples, has nullable gaps, decimal units, and independent directional colors',()=>{
 const {trafficState:s,formatAdapterRate}=scene();
 for(let i=0;i<35;i++)s.push(i*1.1,rate(400000,0),rate(0,900000));
 assert.equal(s.rows[0].history.length,28);assert.equal(s.rows[1].history.length,28);
 assert.equal(s.rows[0].history.at(-1).total,400000);assert.equal(s.rows[1].history.at(-1).total,900000);
 assert.deepEqual(Array.from(s.tint(s.rows[0],39)),[117,201,254]);assert.deepEqual(Array.from(s.tint(s.rows[1],39)),[250,144,107]);
 s.push(40,rate(NaN,30),null);assert.equal(s.rows[0].history.at(-1),null);
 assert.deepEqual([null,999,1000,1.25e6,2e9].map(formatAdapterRate),['—','999 B/s','1 KB/s','1.3 MB/s','2 GB/s']);
});
test('native detector uses simultaneous gain, EMA and ratio, with direction, duration and cooldown',()=>{
 const {trafficState:s}=scene();
 const push=(t,up,down,motion=true)=>s.push(t,rate(up,down),rate(up,down),motion);
 push(0,20000,20000);push(1.1,110000,20000);assert.equal(s.lastFlare,-Infinity);
 push(2.2,400000,20000);assert.equal(s.lastFlare,2.2);assert.equal(s.side,1);
 close(s.flare(2.334)[1],.96);close(s.flare(2.320)[3],.22);
 assert.equal(s.flare(2.801)[3],0);assert.equal(s.flare(2.961)[1],0);
 push(3.3,20000,900000);assert.equal(s.lastFlare,2.2);
 push(4.4,20000,20000);push(5.5,20000,4000000);assert.equal(s.side,-1);assert.equal(s.lastFlare,5.5);
 for(let i=0;i<100;i++)push(7+i*1.1,20000,4000000);assert.equal(s.lastFlare,5.5);
 s.reset();push(120,0,0);push(121,2e6,4e6,false);assert.equal(s.lastFlare,-Infinity);
 close(s.limbs[0].at(121),.68*Math.min(1,Math.log1p(2e6/4096)/Math.log(480)));
});
test('ordinary simulated transfers can trigger both directions without conflating real and selected-app totals',()=>{
 const {trafficState:s,advanceTraffic,world,apps}=scene();world.phase='live';world.birth=3;
 const sides=new Set();let last=-Infinity;
 for(let i=0;i<3600;i++){
  const t=3+i/30;advanceTraffic(t,1/30);
  if(s.lastFlare!==last){sides.add(s.side);last=s.lastFlare;}
 }
 assert.deepEqual([...sides].sort(),[-1,1]);assert.equal(s.rows[0].history.length,28);
 close(world.up,apps.filter(a=>a.selected).reduce((n,a)=>n+a.sentRate,0));
 close(world.total,apps.reduce((n,a)=>n+a.bytes,0),.01);
 for(const a of apps)if(!a.selected){assert.equal(a.rate,0);assert.equal(a.bytes,0);}
 world.phase='off';advanceTraffic(124,.1);
 assert.equal(s.active,false);assert.equal(s.rows[0].history.length,0);assert.equal(s.lastFlare,-Infinity);
 world.phase='live';world.birth=125;advanceTraffic(125,.1);assert.equal(s.lastFlare,-Infinity);
});

test('rendered graph positions, isolated samples, terminal head and device-pixel sizing follow the native view',()=>{
 const ellipses=[],fills=[],labels=[],segments=[];let clear=0;
 const g={setTransform(){},clearRect(){clear++;},beginPath(){},moveTo(x,y){segments.push([x,y]);},lineTo(){},
  stroke(){},ellipse(x,y,rx,ry){ellipses.push([x,y,rx,ry]);},fill(){fills.push(this.fillStyle);},
  fillText(text,x,y){labels.push([text,x,y]);},measureText(){return {width:30};},
  createLinearGradient(){return {addColorStop(){}};}};
 const canvas={clientWidth:157,clientHeight:43,width:157,height:43,getContext:()=>g};
 const s=scene({window:{devicePixelRatio:2},document:{getElementById:()=>canvas}}),h=s.trafficState;
 h.push(1,rate(4096,0),rate(8192,0),false);
 h.push(2,null,rate(4000,4000),false);
 h.push(3,rate(0,2048),rate(4000,0),false);
 s.traffic(3);assert.equal(canvas.width,314);assert.equal(canvas.height,86);
 assert.equal(ellipses.filter(v=>v[2]===3.2).length,2);
 const tunnel=ellipses.find(v=>v[2]===3.2),uplink=ellipses.findLast(v=>v[2]===3.2);
 close(tunnel[0],83);close(tunnel[1],9);
 close(uplink[0],83);close(uplink[1],36-10*4000/8192);
 assert.ok(!segments.some(([x,y])=>y<22),'TUN has a gap before its last point');
 assert.deepEqual(labels.map(l=>l[0]),['TUN','2 KB/s','上联','4 KB/s']);
 s.traffic(4);assert.equal(clear,1,'still graph should not repaint on every browser frame');
});
