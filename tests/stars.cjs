const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function scene(){
    const element=()=>({children:[],style:{},append(n){this.children.push(n);n.parent=this},
        remove(){this.parent.children=this.parent.children.filter(n=>n!==this)}});
    const overlay=element(),clip={left:0,top:480,right:720,bottom:700};
    const icon={left:24,top:498,width:32,height:32};
    const context=vm.createContext({performance,document:{getElementById:()=>overlay,createElement:element},
        renderer:null,surface:{density:1},uiRows:new Map(),
        list:{getBoundingClientRect:()=>clip},localPoint:e=>[e.clientX,e.clientY],
        switchReduced:{matches:false},switchContrast:{matches:false},appChanged(){}});
    for(const name of ['model','formation','geometry','selection-flight']){
        vm.runInContext(readFileSync(join(__dirname,'../src',name+'.js'),'utf8'),context);
    }
    const api=vm.runInContext('({apps,world,geometry,SelectionArc,orbitalSeed,orbitalPhase,hitStar,fallPoint,fallAge,changeApp,paintFlightOverlay,settleSelectionFlights,frame(t){makeGeometry(chartLayout(752,733,t),t)}})',context);
    api.apps.forEach(a=>{context.uiRows.set(a.i,{isConnected:true,querySelector:()=>({getBoundingClientRect:()=>icon})});a.rate=0});
    return Object.assign(api,{context,overlay,clip,icon});
}
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
function point(actual,expected){close(actual[0],expected[0]);close(actual[1],expected[1])}

test('selection head and interrupted trail follow the 2.1.0 WPF flight',()=>{
    const {SelectionArc}=scene(),icon=[40,514],star=[190,235],arc=new SelectionArc(icon,star,true,1);
    // Reflected directly from StarfieldLayer+SelectionFlight.Position in AstralSplit 2.1.0.
    for(const [t,p] of [[1,icon],[1.155,[78.4375,439.859375]],[1.310,[160,284.75]],[1.465,[190.9375,230.609375]],[1.620,star]])point(arc.position(t),p);
    const t=1.31,prior=Array.from({length:15},(_,i)=>arc.position(t-i/60));
    arc.turn(icon,false,t);
    prior.forEach((p,i)=>point(arc.position(t-i/60),p));
    close(arc.duration,.620*Math.sqrt(.5));point(arc.position(t+arc.duration),icon);
    const next=t+.1,interrupted=arc.position(next);arc.turn([220,250],true,next);
    point(arc.position(next),interrupted);point(arc.position(next+arc.duration),[220,250]);
});

test('observatory only draws, labels and hits selected stars; its native orbit uses the application path',()=>{
    const s=scene(),a=s.apps[2];s.world.obs.to(1,0,0);
    assert.equal(s.orbitalSeed('c:/demo/codex/Codex.EXE'),306191897);
    // Azimuth, frequency and radius from the desktop OrbitalStar instance for this same path.
    const t=12,angle=3.164642+t*.0148,r=.881031390134529;
    close(s.orbitalPhase(a,t),angle);
    s.frame(t);
    const g=s.geometry.chart;
    point(s.geometry.stars[a.i],[g.gx+Math.cos(angle)*r*g.w*.49,g.gy+Math.sin(angle)*r*g.h*.49]);
    assert.equal(s.hitStar(s.geometry.stars[a.i]),a.i);
    for(const entry of s.apps)assert.equal(s.geometry.starEnd[entry.i]>s.geometry.starStart[entry.i],entry.selected);
    for(const entry of s.apps)entry.selected=false;
    s.world.query='Demo';s.world.searchInk.snap(1);s.frame(14);
    assert.ok(s.geometry.natural.count>0);
    for(const [i,p] of s.geometry.stars.entries()){
        assert.equal(s.geometry.starOpacity[i],0);
        assert.equal(s.geometry.starStart[i],s.geometry.starEnd[i]);assert.equal(s.hitStar(p),-1);
    }
    s.world.obs.to(0,1,14);s.frame(14.3);assert.ok(s.geometry.starOpacity[a.i]>0&&s.geometry.starOpacity[a.i]<1);
});

test('icon flight crosses the foreground, lands in standby and never starts an infall there',()=>{
    const s=scene(),a=s.apps[0];s.frame(.9);s.changeApp(a,true,1);s.frame(1.1);s.paintFlightOverlay(1.1);
    assert.equal(s.overlay.children.length,1);assert.equal(s.overlay.children[0].children.length,15);
    point(s.world.flights[0].arc.position(1),[40,514]);assert.equal(s.geometry.starOpacity[a.i],0);
    s.frame(1.62);s.paintFlightOverlay(1.62);assert.equal(s.overlay.children.length,0);
    close(s.geometry.starOpacity[a.i],.2,1e-5);assert.equal(s.world.flights[0].fall,null);
    s.frame(1.96);assert.equal(s.world.flights.length,0);assert.equal(s.geometry.starOpacity[a.i],1);
});

test('new in-flight matter waits for the river; cancel/reselect keeps its head and drains only once',()=>{
    const s=scene(),a=s.apps[0];Object.assign(s.world,{phase:'live',mass:1,reveal:1,ring:1,room:1,star:0});
    s.frame(.9);s.changeApp(a,true,1);s.frame(1.63);
    assert.ok(s.world.flights[0].landing);assert.equal(s.world.flights[0].fall,null);
    s.frame(1.8);const f=s.world.flights[0];assert.equal(f.fall.start,1.8);
    s.frame(2.4);const expected=s.fallPoint(f.fall,s.geometry.pathFor(a),.6,2.4);
    s.changeApp(a,false,2.4);point(f.arc.position(2.4),expected);
    const returning=f.arc.position(2.46);s.changeApp(a,true,2.46);assert.equal(f.arc,null);
    point(s.fallPoint(f.fall,s.geometry.pathFor(a),s.fallAge(f.fall,2.46),2.46),returning);
    s.world.phase='closing';s.frame(2.47);assert.equal(f.fall.drainAt,2.47);
    s.frame(2.88);assert.equal(s.world.flights.length,0);
});

test('a stable running application exits along the outer-disk tangent to its own direct star',()=>{
    const s=scene(),a=s.apps[2];Object.assign(s.world,{phase:'live',mass:1,reveal:1,ring:1,room:1,star:0});
    a.link.to(1,0,0);s.frame(1);const star=s.geometry.stars[a.i],entry=s.geometry.pathFor(a).entry;
    s.changeApp(a,false,1);const arc=s.world.flights[0].arc;
    assert.ok(arc.escape);close(arc.duration,.81);point(arc.position(1),entry);point(arc.position(1.81),star);
    const tip=arc.position(1.2);s.changeApp(a,true,1.2);s.frame(1.2);point(arc.position(1.2),tip);
});

test('offscreen icons, reduced motion and finished/hidden windows leave no foreground particles',()=>{
    const s=scene(),a=s.apps[0];s.frame(1);s.icon.top=740;s.changeApp(a,true,1);assert.equal(s.world.flights.length,0);
    s.icon.top=498;s.context.switchReduced.matches=true;s.changeApp(a,false,1.1);assert.equal(s.world.flights.length,0);
    s.context.switchReduced.matches=false;s.changeApp(a,true,1.2);s.frame(1.3);s.paintFlightOverlay(1.3);
    assert.ok(s.overlay.children.length);s.settleSelectionFlights();assert.equal(s.world.flights.length,0);assert.equal(s.overlay.children.length,0);
});
