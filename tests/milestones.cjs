const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function scene() {
    const context = vm.createContext({
        performance, document:{getElementById:() => ({textContent:'{}'})},
        surface:{density:1}, switchReduced:{matches:false}, switchContrast:{matches:false}
    });
    for (const file of ['model.js','geometry.js','gpu.js'])
        vm.runInContext(readFileSync(join(__dirname,'../src',file),'utf8'),context);
    return vm.runInContext(`artImages['ionized-nebula']={width:1774,height:887};
        ({world, fields, chartLayout, skyLens, ionizedNebulaFrame, switchReduced, switchContrast})`,context);
}

test('ionized nebula uses the native cover frame, 240 ms preview fade and 19 second ridge', () => {
    const s=scene(), g=s.chartLayout(752,733,0);
    assert.equal(s.ionizedNebulaFrame(g,0),null);
    s.world.preview=2; s.world.previewAt=0;
    const f=s.ionizedNebulaFrame(g,.12);
    assert.deepEqual([f.x,f.y,f.width,f.height,f.opacity],[-389,-16,1530,765,.5]);
    assert.ok(Math.abs(s.ionizedNebulaFrame(g,9.5).cx-.755)<1e-10);
    assert.ok(Math.abs(s.ionizedNebulaFrame(g,19).cy-.64)<1e-10);
    s.world.milestones[2]=0; assert.equal(s.ionizedNebulaFrame(g,0).opacity,1);
    s.switchContrast.matches=true; assert.equal(s.ionizedNebulaFrame(g,0),null);
});

test('a replayed comet hands back to the earned orbit and holds a still when motion is reduced', () => {
    const s=scene(),g=s.chartLayout(752,733,0);
    s.world.milestones[0]=2; s.world.preview=0; s.world.previewAt=23;
    const age=t=>s.fields(g,t).find(f=>f.i===0)?.frame[0];
    assert.equal(age(24),1);
    assert.equal(age(30),5);
    assert.equal(age(32),undefined);
    s.switchReduced.matches=true; assert.equal(age(32),3.77);
    s.switchContrast.matches=true; assert.equal(age(32),undefined);
});

test('corona follows the visible emitter, including drag compression and the horizon-only ring', () => {
    const s=scene(),g=s.chartLayout(752,733,1);
    s.world.preview=4; s.world.previewAt=0;
    const corona=()=>s.fields(g,1).filter(f=>f.i===4);
    const [star]=corona();assert.equal(star.frame[3],0);
    s.world.switchGesture=.5;
    assert.ok(corona()[0].unit<star.unit);
    Object.assign(s.world,{phase:'live',star:0,starSize:0,mass:1,reveal:1,ring:1,switchGesture:0});
    const [hole]=corona();assert.equal(hole.frame[3],1);
    assert.ok(Math.abs(hole.unit*.25-g.sc*108*174/840)<1e-9);
    s.world.switchGesture=.5;
    assert.ok(corona()[0].unit<hole.unit);
    s.switchReduced.matches=true; assert.equal(corona()[0].frame[0],0);
});
