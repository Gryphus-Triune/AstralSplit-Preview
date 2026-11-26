const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = name => fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8');
const {WindowFlight, grains} = vm.runInNewContext(
    [src('model.js'), src('window-flight.js'), '({WindowFlight, grains: flightGrains})'].join('\n'),
    {performance, targetRect: kind => [kind === 'task' ? 398 : 702, 835]}
);
const home = {x:174, y:41.5, w:752, h:733, s:1};
const near = (a, b) => assert.ok(Math.abs(a-b)<1e-6, `${a} differs from ${b}`);

// Samples from FlightDrawing in AstralSplit.exe 2.1.0.0, in physical pixels.
// The second icon mirrors the first about the center of the same window.
const outgoing = [
    [0, 1, 1, 550, 408], [.25, .41579289, 1, 530.78906339, 404.34464995],
    [.4, .17181168, .48937227, 496.97675995, 405.95137530],
    [.62, 0, 0, 430.71781667, 465.35392872], [.78, 0, 0, 393.30960376, 693.72219360],
    [.89, 0, 0, 398, 835], [1, 0, 0, 398, 835]
];
const incoming = [
    [0, 0, 0, 398, 835], [.25, 0, 0, 498.96297635, 405.51050557],
    [.4, 0, 0, 547.24026349, 407.30654652], [.46, .3763, 1, 550, 408],
    [.78, 1.06139630, 1, 550, 408], [1, 1, 1, 550, 408]
];
for (const kind of ['task','tray']) {
    for (const hide of [true,false]) {
        test(`${kind} ${hide ? 'minimize' : 'restore'} follows the desktop timeline`, () => {
            const flight = new WindowFlight(kind, hide, 0);
            assert.equal(flight.duration, hide ? .82 : .9);
            for (const [t,scale,opacity,x,y] of hide ? outgoing : incoming) {
                const f = flight.sample(t*flight.duration, home, 1);
                near(f.scale,scale); near(f.opacity,opacity);
                near(f.head[0],kind === 'task' ? x : 1100-x); near(f.head[1],y);
            }
        });
    }
}

test('reversing an active flight keeps its phase, body and meteor together', () => {
    for (const hide of [true,false]) {
        const flight = new WindowFlight('task', hide, 0);
        const first = flight.sample(.18,home,1);
        flight.aim(!hide,.18);
        assert.deepEqual(flight.sample(.18,home,1),first);
        const second = flight.sample(.23,home,1);
        flight.aim(hide,.23);
        assert.deepEqual(flight.sample(.23,home,1),second);
        assert.deepEqual(flight.sample(.28,home,1).head.map(Math.round),first.head.map(Math.round));
    }
});

test('restoring uses the desktop grain count, order and seed', () => {
    assert.equal(grains.length,46);
    for (const [i,angle,radius,size] of [[0,5.94633442,.46654828,2.34306843],[45,4.43431676,.46614765,1.36337951]]) {
        near(grains[i].angle,angle); near(grains[i].radius,radius); near(grains[i].size,size);
    }
});
