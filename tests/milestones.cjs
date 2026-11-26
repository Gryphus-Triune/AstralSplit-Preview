const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');

function scene() {
    const context = vm.createContext({
        performance, document:{getElementById:() => ({textContent:'{}'})},
        surface:{density:1}, switchReduced:{matches:false}, switchContrast:{matches:false},
        paintSwitches(){}, paintHeldControls(){}
    });
    for (const file of ['model.js','geometry.js','gpu.js'])
        vm.runInContext(readFileSync(join(__dirname,'../src',file),'utf8'),context);
    return vm.runInContext(`artImages['ionized-nebula']={width:1774,height:887};
        ({world, fields, chartLayout, skyLens, ionizedNebulaFrame, switchReduced, switchContrast, SkyRenderer})`,context);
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

test('supernova remains in the distant sky through the burst, replay and settled remnant', () => {
    const s=scene(), g=s.chartLayout(752,733,0);
    const nova=t=>s.fields(g,t).find(f=>f.i===3);
    s.world.milestones.fill(0);
    assert.deepEqual(Array.from(s.fields(g,1),f=>f.i),[3,1,0,4]);
    assert.equal(nova(9.39).still,false);
    assert.equal(nova(9.4).still,true);
    assert.equal(nova(23).frame[0],9.4);
    s.world.preview=3; s.world.previewAt=23;
    assert.equal(nova(24).frame[0],1);
    assert.equal(nova(24).still,false);
    s.switchReduced.matches=true;
    assert.equal(nova(24).still,true);
    assert.equal(nova(24).frame[0],4.9);
    s.world.preview=-1;
    assert.equal(nova(24).frame[0],9.4);
    s.switchContrast.matches=true;
    assert.equal(nova(24),undefined);
});

test('the lens samples both the moving wave and the final poster before the central body is drawn', () => {
    const s=scene(), events=[];
    const noop=()=>{};
    const renderer={
        gl:{viewport:noop,disable:noop,enable:noop,bindFramebuffer:noop,
            uniform1i:noop,drawArraysInstanced:noop},
        targets:[{},{}],resize:noop,tex:noop,vec2:noop,vec4:noop,f:noop,
        rect:noop,batch:noop,clip:noop,copy:noop,
        program(name){events.push(name);this.u={};},
        film(f){events.push(f.i===3?(f.still?'remnant':'wave'):'film'+f.i);}
    };
    s.world.milestones.fill(0);
    for(const [age,stage] of [[2,'wave'],[10,'remnant']]){
        events.length=0;
        s.SkyRenderer.prototype.render.call(renderer,s.chartLayout(752,733,age),age,true);
        assert.equal(events.filter(name=>name===stage).length,1);
        const layer=events.indexOf(stage),lens=events.indexOf('lens');
        assert.ok(layer<lens && lens<events.indexOf('film4'),events.join(' > '));
        assert.ok(events.indexOf('sky')<layer);
    }
});
