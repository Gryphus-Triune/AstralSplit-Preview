// StellarWindowFlight.FlightDrawing and Meteor.hlsl use physical desktop pixels.
// Keep the live DOM projection and the light on one clock, including when reversed.
class WindowFlight {
    constructor(kind, outgoing, now) {
        this.kind = kind;
        this.outgoing = outgoing;
        this.hiding = outgoing;
        this.duration = outgoing ? .820 : .900;
        this.started = now;
        this.startPhase = 0;
        this.direction = 1;
        this.phase = 0;
        this.finished = false;
        this.anchor = null;
    }
    phaseAt(now) {
        return clamp(this.startPhase + this.direction * Math.max(0, now - this.started) / this.duration);
    }
    aim(hiding, now, kind = this.kind) {
        if (hiding === this.hiding && kind === this.kind) return;
        const phase = this.phaseAt(now);
        if (kind !== this.kind) {
            const previous = this.iconAt(phase);
            this.anchor = {previous, phase};
            this.kind = kind;
        }
        this.hiding = hiding;
        this.direction = hiding === this.outgoing ? 1 : -1;
        this.started = now;
        this.startPhase = phase;
    }
    iconAt(phase) {
        const end = targetRect(this.kind);
        if (!this.anchor) return end;
        // A second destination can be requested during a return. Keep the head
        // continuous at that instant and finish at the newly requested icon.
        const goal = this.outgoing ? 1 : 0;
        const span = Math.abs(goal - this.anchor.phase);
        const amount = span ? smooth(0, span, Math.abs(phase - this.anchor.phase)) : 1;
        return [mix(this.anchor.previous[0], end[0], amount), mix(this.anchor.previous[1], end[1], amount)];
    }
    sample(now, home, dpr) {
        const t = this.phase = this.phaseAt(now);
        this.finished = this.direction > 0 ? t === 1 : t === 0;
        const icon = this.iconAt(t);
        const frame = {
            cx: (home.x + home.w * home.s / 2) * dpr, cy: (home.y + home.h * home.s / 2) * dpr,
            w: home.w * home.s * dpr, h: home.h * home.s * dpr,
            tx: icon[0] * dpr, ty: icon[1] * dpr
        };
        frame.controlX = frame.tx + Math.sign(frame.tx - frame.cx) * 32;
        frame.controlY = Math.min(frame.cy - 48, (frame.cy + frame.ty) / 2);
        frame.unit = clamp(frame.w / 760, .8, 2.4);
        frame.head = meteorPoint(frame, this.outgoing, t);
        const v = clamp((t - .4) / .6) - 1;
        frame.scale = this.outgoing ? (1 - clamp(t / .62)) ** 1.7 : Math.max(0, 1 + 2.3*v*v*v + 1.3*v*v);
        frame.opacity = clamp((frame.scale - .025) / .30);
        this.frame = frame;
        return frame;
    }
}

function meteorPoint(f, outgoing, t) {
    let distance;
    if (outgoing) {
        const phase = clamp(t / .89), join = .7;
        if (phase <= join) distance = phase ** 2.3;
        else {
            const q = (phase - join) / (1 - join), start = join ** 2.3;
            const tangent = 2.3 * join ** 1.3 * (1 - join);
            distance = start + (1 - start)*q*q*(3 - 2*q) + tangent*q*(1 - q)**2;
        }
    } else distance = (1 - clamp(t / .46)) ** 2.4;
    const u = 1 - distance;
    return [u*u*f.cx + 2*u*distance*f.controlX + distance*distance*f.tx,
            u*u*f.cy + 2*u*distance*f.controlY + distance*distance*f.ty];
}

// Match the seeded System.Random used by the desktop release. The three calls
// per grain are in emission order so both paths show the same constellation.
function meteorGrains() {
    const slots = new Int32Array(56), max = 2147483647;
    let last = 161803398 - 701, next = 1;
    slots[55] = last;
    for (let i = 1; i < 55; i++) {
        const j = 21*i % 55;
        slots[j] = next;
        next = last - next;
        if (next < 0) next += max;
        last = slots[j];
    }
    for (let pass = 0; pass < 4; pass++) {
        for (let i = 1; i <= 55; i++) {
            const value = slots[i] - slots[1 + (i + 30) % 55];
            slots[i] = value < 0 ? value + max : value;
        }
    }
    let a = 0, b = 21;
    function sample() {
        a = a % 55 + 1;
        b = b % 55 + 1;
        let n = slots[a] - slots[b];
        if (n === max) n--;
        if (n < 0) n += max;
        slots[a] = n;
        return n / max;
    }
    return Array.from({length:46}, () => ({angle:sample()*TAU, radius:.26 + .41*sample(), size:.75 + 2.1*sample()}));
}
const flightGrains = meteorGrains();
const flightPens = Array.from({length:24}, (_, i) => {
    const q = (i+1)/24;
    return {width:.5 + 4*q, ink:`rgb(255 ${170+77*q} ${97+136*q})`, alpha:.839*q*q};
});
let flightBrushes;
function drawWindowFlight(c, flight) {
    const f = flight.frame, t = flight.phase;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    const left = Math.floor(Math.min(f.cx-f.w/2, f.tx-45)-5);
    const top = Math.floor(Math.min(f.cy-f.h/2-5, f.ty-48)-5);
    const right = Math.ceil(Math.max(f.cx+f.w/2, f.tx+45)+5);
    const bottom = Math.ceil(Math.max(f.cy+f.h/2, f.ty+48)+5);
    c.beginPath(); c.rect(left, top, right-left, bottom-top); c.clip();
    if (!flightBrushes) {
        flightBrushes = ['255 184 108', '255 248 234', '154 205 255'].map(rgb => {
            const brush = c.createRadialGradient(0,0,0,0,0,1);
            for (const [stop, alpha] of [[0,1],[.23,.439],[1,0]]) brush.addColorStop(stop, `rgb(${rgb} / ${alpha})`);
            return brush;
        });
    }
    const [gold, white, ice] = flightBrushes;
    function halo(x, y, r, brush) {
        if (r <= 0) return;
        c.setTransform(r,0,0,r,x,y);
        c.fillStyle = brush;
        c.fillRect(-1,-1,2,2);
    }
    const strength = flight.outgoing ? clamp((1 - f.scale)*1.5) : clamp((.62-t)/.16);
    if (strength > 0) {
        let point = meteorPoint(f, flight.outgoing, t-.19);
        c.lineCap = 'round';
        for (let i = 0; i < flightPens.length; i++) {
            const next = meteorPoint(f, flight.outgoing, t-.19 + .19*(i+1)/24), pen = flightPens[i];
            c.globalAlpha = strength*pen.alpha;
            c.beginPath();
            if (point[0] === next[0] && point[1] === next[1]) {
                c.arc(point[0], point[1], pen.width/2, 0, TAU);
                c.fillStyle = pen.ink; c.fill();
            } else {
                c.moveTo(...point); c.lineTo(...next);
                c.strokeStyle = pen.ink; c.lineWidth = pen.width; c.stroke();
            }
            point = next;
        }
        c.globalAlpha = strength;
        halo(...f.head, 30*f.unit, gold);
        halo(...f.head, 7*f.unit, white);
    }
    if (!flight.outgoing && t > 0 && t < 1) {
        const glow = Math.sin(Math.PI*t), reach = (1-t)**1.58;
        c.globalAlpha = glow;
        for (const [i, grain] of flightGrains.entries()) {
            const a = grain.angle + (1-t)*1.5, r = reach*grain.radius;
            const x = f.cx + Math.cos(a)*r*f.w, y = f.cy + Math.sin(a)*r*f.h;
            halo(x, y, 3.6*grain.size*f.unit, i%4 === 0 ? ice : gold);
            halo(x, y, grain.size*f.unit, white);
        }
        halo(f.cx, f.cy, 42*glow*f.unit, gold);
        halo(f.cx, f.cy, 10*glow*f.unit, white);
        if (t > .46) {
            const wave = (t-.46)/.54;
            c.setTransform(1,0,0,1,0,0); c.globalAlpha = .65*(1-wave);
            c.strokeStyle = 'rgb(255 248 234)'; c.lineWidth = 1;
            c.beginPath(); c.arc(f.cx, f.cy, (6+130*wave)*f.unit, 0, TAU); c.stroke();
        }
    }
    c.restore();
}
