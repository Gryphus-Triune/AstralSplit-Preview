const switchReduced = matchMedia('(prefers-reduced-motion: reduce)');
const switchContrast = matchMedia('(forced-colors: active)');
const masterTrack = {w:76, h:40, thumb:44, diameter:34}, rowTrack = {w:58, h:30, thumb:34, diameter:24};
const switchFade = [.38, 0, .22, 1];

class SwitchSpring extends Spring {
    snap(x) { super.snap(x); this.end = 0; }
    at(t = time()) { return t >= this.t + this.end ? this.goal : this.pose(t)[0]; }
    pose(t) {
        const dt = Math.max(0, t - this.t), d = this.x - this.goal;
        if (dt >= this.end || (d + (this.v + this.w * d) * dt) * d <= 0) return [this.goal, 0];
        return super.pose(t);
    }
    to(next, w = 23, t = time()) {
        if (switchReduced.matches) { this.snap(next); return; }
        if (next === this.goal) return;
        const [x, v] = this.pose(t);
        this.x = clamp(x); this.v = clamp(v, -w / Math.E, w / Math.E);
        this.t = t; this.w = w; this.goal = next;
        if (Math.abs(next - this.x) < .0001 && Math.abs(this.v) < .0001) { this.snap(next); return; }
        const d = this.x - next, k = Math.abs(this.v + w * d);
        let lo = Math.min(1 / w, .45), hi = .45;
        for (let i = 0; i < 12; i++) {
            const s = (lo + hi) / 2, decay = Math.exp(-w * s);
            if ((Math.abs(d) + k * s) * decay < .001 && (Math.abs(this.v) + w * k * s) * decay < .01) hi = s;
            else lo = s;
        }
        this.end = hi;
    }
}
function switchAperture(track, p, lift, nudge = 0) {
    const restH = Math.min(track.diameter, track.thumb / 1.54);
    const w = mix(track.thumb, Math.max(track.thumb, track.h * 2.10), lift);
    const h = mix(restH, track.h * 1.37, lift);
    const travel = track.w - 6 - track.thumb;
    return {w, h, x:3 + clamp(p * travel + nudge, 0, travel) + track.h * .42 * lift * (2 * p - 1) - (w - track.thumb) / 2,
        y:(track.h - h) / 2, clear:lift * lift * (3 - 2 * lift)};
}
function switchLift(b, t) { return clamp((b.press.at(t) - .12) / .88); }
function railColor(amount) {
    return 'rgb(' + [mix(89,103,amount), mix(89,205,amount), mix(93,103,amount)].map(Math.round).join(',') + ')';
}
function trackAtEndpoint(b, p, t) {
    const on = +b.value(), travel = b.track.w - b.track.thumb - 6;
    const arrived = b.dragging ? p === 0 || p === 1 : Math.abs(on - p) * travel <= .12;
    if (arrived) {
        const target = b.dragging ? p : on;
        if (b.color.b !== target) b.color.to(target, switchReduced.matches ? 0 : .36, t, switchFade);
    } else if (b.color.at(t) !== b.color.b) {
        b.color.to(b.color.at(t), 0, t);
    }
}
function switchBusy(b) { return !b.a && (world.phase === 'preparing' || world.phase === 'closing'); }
function rejectSwitch(b) {
    const t = time();
    if (!switchReduced.matches && t - b.rejected >= .20) b.rejected = t;
}
function switchNudge(b, t) {
    const dt = t - b.rejected;
    if (dt >= .20 || !switchBusy(b)) return 0;
    const distance = 2 * (b.value() ? -1 : 1);
    return distance * (dt < .04 ? ease(dt / .04,.1,.7,.2,1) : 1 - ease((dt - .04) / .16,.3,0,.1,1));
}
function bindSwitch(el, value, commit, a = null) {
    const on = +value(), thumb = el.querySelector('.thumb');
    const b = {el, a, value, commit, thumb, track:a ? rowTrack : masterTrack, p:new SwitchSpring(on),
        press:new SwitchSpring(), color:new Tween(on), cv:document.createElement('canvas'), last:!!on,
        lightX:new Tween(-.54), lightY:new Tween(-.84), rejected:-1, pointer:null, inside:false, dragging:false};
    b.cv.hidden = true;
    b.cv.setAttribute('aria-hidden', 'true');
    thumb.append(b.cv);
    function engagement(engaged) {
        clearTimeout(b.timer);
        b.engaged = engaged;
        b.press.to(engaged ? .12 : 0, engaged ? 38 : 24);
        if (engaged) b.timer = setTimeout(() => {
            if (!b.engaged || (b.pointer === null && !b.keyPress)) return;
            b.held = b.pointer !== null;
            b.press.to(1, 20);
        }, 150);
    }
    function finish(next) {
        const id = b.pointer;
        b.pointer = null;
        b.inside = b.dragging = b.held = b.keyPress = false;
        engagement(false);
        if (!a) world.switchGesture = 0;
        if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
        if (next !== value()) commit(next);
        b.p.to(+value());
        trackAtEndpoint(b, b.p.at(), time());
    }
    b.cancel = () => { if (b.pointer !== null || b.keyPress) finish(value()); };
    function restLight() {
        const duration = switchReduced.matches ? 0 : .15, t = time(), linear = [0,0,1,1];
        b.lightX.to(-.54, duration, t, linear); b.lightY.to(-.84, duration, t, linear);
    }
    function move(e) {
        if (e.pointerId !== b.pointer) return;
        const rect = el.getBoundingClientRect(), x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
        const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
        if (e.type === 'pointermove' && !switchReduced.matches && inside && switchLift(b, time()) > 0) {
            const nx = -.54 + .84 * (2 * x - 1), ny = -1 + .64 * (2 * y - 1), len = Math.hypot(nx, ny);
            b.lightX.to(nx / len, 0); b.lightY.to(ny / len, 0);
        } else if (b.inside && !inside) restLight();
        const dx = (e.clientX - b.startX) * b.track.w / rect.width, dy = (e.clientY - b.startY) * b.track.h / rect.height;
        if (!b.dragging && Math.abs(dx) >= 4 && Math.abs(dx) >= Math.abs(dy)) {
            b.dragging = true;
            b.span = b.track.w - 6 - b.track.thumb + 2 * .42 * b.track.h * switchLift(b, time());
        }
        b.inside = inside;
        const engaged = inside || b.dragging;
        if (engaged !== b.engaged) engagement(engaged);
        if (!b.dragging) return;
        const progress = clamp(b.origin + dx / b.span);
        b.p.snap(progress);
        if (!a) world.switchGesture = value() ? progress - 1 : progress;
        trackAtEndpoint(b, progress, time());
    }
    el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || b.pointer !== null || b.keyPress) return;
        el.classList.add('pointer-focus');
        if (switchBusy(b)) { rejectSwitch(b); return; }
        b.pointer = e.pointerId; b.startX = e.clientX; b.startY = e.clientY; b.origin = b.p.at();
        b.inside = true; b.dragging = b.held = false;
        el.setPointerCapture(e.pointerId);
        engagement(true);
        if (a) setHover(a.i);
    });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', restLight);
    el.addEventListener('pointerup', e => {
        if (e.pointerId !== b.pointer) return;
        move(e);
        let next = value();
        if (b.dragging) {
            const p = b.p.at();
            next = a ? p >= .5 : next ? p > .05 : p >= .95;
        } else if (b.inside && !b.held) next = !next;
        finish(next);
    });
    for (const event of ['pointercancel','lostpointercapture'])
        el.addEventListener(event, e => { if (e.pointerId === b.pointer) b.cancel(); });
    el.addEventListener('keydown', e => {
        if (b.pointer !== null) return;
        el.classList.remove('pointer-focus');
        if (e.key !== ' ' || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        if (e.repeat || b.keyPress) return;
        if (switchBusy(b)) { rejectSwitch(b); return; }
        b.keyPress = b.inside = true;
        engagement(true);
    });
    el.addEventListener('keyup', e => {
        if (e.key !== ' ' || !b.keyPress) return;
        e.preventDefault();
        finish(switchBusy(b) ? value() : !value());
    });
    el.addEventListener('blur', () => { el.classList.remove('pointer-focus'); if (b.keyPress) b.cancel(); });
    el.addEventListener('click', e => {
        if (e.detail !== 0) return;
        if (switchBusy(b)) rejectSwitch(b); else commit(!value());
    });
    buttons.set(el, b);
    return b;
}
function syncSwitches() {
    for (const b of buttons.values()) {
        const on = b.value();
        b.el.setAttribute('aria-checked', String(on));
        if (b.last !== on) {
            b.cancel();
            b.p.to(+on);
            b.last = on;
        }
    }
}
function cancelSwitches() { for (const b of buttons.values()) b.cancel(); }
window.addEventListener('blur', cancelSwitches);
document.addEventListener('visibilitychange', () => { if (document.hidden) cancelSwitches(); });
function paintSwitches(t, scene, expose) {
    let win;
    for (const b of buttons.values()) {
        if (!b.el.isConnected || ((b.pointer !== null || b.keyPress) && b.el.closest('[inert]'))) { b.cancel(); if (!b.el.isConnected) continue; }
        const p = clamp(b.p.at(t)), lift = switchLift(b, t), nudge = switchNudge(b, t);
        trackAtEndpoint(b, p, t);
        const color = b.color.at(t);
        if (color !== b.drawnColor) {
            b.drawnColor = color; b.rail = railColor(color);
            b.el.style.setProperty('--rail', b.rail);
            b.el.style.setProperty('--outline', String(1 - color));
        }
        if (p !== b.drawnP || lift !== b.drawnLift || nudge !== b.drawnNudge) {
            b.drawnP = p; b.drawnLift = lift; b.drawnNudge = nudge;
            const lens = b.lens = switchAperture(b.track, p, lift, nudge);
            b.railPath = lift > 0 ? refractedRail(b.track, lens) : null;
            Object.assign(b.thumb.style, {left:lens.x+'px', top:lens.y+'px', width:lens.w+'px', height:lens.h+'px'});
            b.el.style.setProperty('--rail-height', mix(Math.min(b.track.h, b.track.w / 2.25), b.track.h, lift) + 'px');
            b.el.style.setProperty('--clarity', String(lens.clear));
            b.el.classList.toggle('lifted', lift > 0);
        }
        const glass = lift > 0 && !switchContrast.matches;
        if (b.cv.hidden === glass) b.cv.hidden = !glass;
        if (!glass) continue;
        if (!win) win = $('window').getBoundingClientRect();
        if (win.width > 0 && win.height > 0) paintSwitchGlass(b, b.lens, b.rail, [b.lightX.at(t), b.lightY.at(t)], scene, win, expose);
    }
}
