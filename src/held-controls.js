// The held face is a separate optical layer. Its hit box, label and keyboard focus stay put.
const heldControls = new Map(), segmentPress = new SwitchSpring();
const grip = {hover:new SwitchSpring(), offset:0, span:0, travel:0, max:0, dragging:null, over:false, hideTimer:0};

function glassSpan(name) {
    const span = document.createElement('span');
    span.className = name;
    span.setAttribute('aria-hidden','true');
    return span;
}
function makeHeldFace(el, kind) {
    const face = glassSpan('control-face'), cv = document.createElement('canvas');
    cv.hidden = true;
    face.append(cv);
    if (kind === 'scroll') el.append(face);
    else {
        const raised = glassSpan('control-raised');
        raised.append(glassSpan('control-field'),face);
        el.prepend(raised);
        if (kind !== 'segment') el.prepend(glassSpan('control-rest glass'));
    }
    const b = {el, kind, face, cv, press:new SwitchSpring(), lightX:new Tween(-.54), lightY:new Tween(-.84),
        track:{w:0,h:0}, maxSize:{w:0,h:0}, pointer:null, key:false, inside:false, engaged:false,
        held:false, consumed:false, lift:0, hot:false};
    heldControls.set(el,b);
    return b;
}
function updateGlassLight(b,e) {
    const r=b.el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x=clamp((e.clientX-r.left)/r.width), y=clamp((e.clientY-r.top)/r.height);
    const dx=-.54+.84*(2*x-1), dy=-1+.64*(2*y-1), len=Math.hypot(dx,dy);
    b.lightX.to(dx/len,0); b.lightY.to(dy/len,0);
}
function restGlassLight(b) {
    b.lightX.to(-.54,.15); b.lightY.to(-.84,.15);
}
function hitHeldButton(el,e) {
    const r=el.getBoundingClientRect();
    return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
}
function heldGeometry(b,w,h,lift,hover) {
    b.track.w=w; b.track.h=h;
    if (b.kind==='scroll') {
        const width=Math.min(w,mix(12+3*hover,19,lift)), inset=Math.min(h/2,3.5-3*lift);
        b.maxSize={w:Math.min(19,w),h:h-1};
        return {x:(w-width)/2,y:inset,w:width,h:h-2*inset,clear:smooth(0,1,.70*lift)};
    }
    const rail=h*40*1.54/44, maximumH=rail*1.37;
    const maximumW=Math.abs(w-h)<.5 ? maximumH : Math.max(w,rail*2.10+Math.max(0,w-h*1.54));
    b.maxSize={w:maximumW,h:maximumH};
    const width=mix(w,maximumW,lift), height=mix(h,maximumH,lift);
    return {x:(w-width)/2,y:(h-height)/2,w:width,h:height,clear:smooth(0,1,lift)};
}
function paintHeldControls(t,scene,expose) {
    let win;
    for (const b of heldControls.values()) {
        const isGrip=b.kind==='scroll';
        if (isGrip && $('scroll-rail').hidden) continue;
        const lift=switchContrast.matches?0:isGrip?b.press.at(t):switchLift(b,t);
        if (!isGrip && !lift && !b.lift) continue;
        const w=b.el.offsetWidth, h=isGrip?grip.span:b.el.offsetHeight;
        if (w<1 || h<1) continue;
        const hover=isGrip?grip.hover.at(t):0;
        if (b.lift!==lift || b.track.w!==w || b.track.h!==h || b.hoverAmount!==hover) {
            const lens=b.lens=heldGeometry(b,w,h,lift,hover);
            b.lift=lift; b.hoverAmount=hover;
            b.railPath=lift && !isGrip ? refractedRail(b.track,lens) : null;
            Object.assign(b.face.style,{left:lens.x+'px',top:lens.y+'px',width:lens.w+'px',height:lens.h+'px'});
            b.el.style.setProperty('--clarity',String(lens.clear));
            b.el.style.setProperty('--glass-mix',String(lens.clear));
            b.el.classList.toggle('raised',lift>0);
            b.cv.hidden=!lift;
        }
        if (lift && b.lens.h>0) {
            win ||= $('window').getBoundingClientRect();
            if (win.width>0 && win.height>0) {
                const ink=isGrip?null:b.kind==='observe'?'#59595d':'#505054';
                paintSwitchGlass(b,b.lens,ink,[b.lightX.at(t),b.lightY.at(t)],scene,win,expose);
            }
        }
    }
    const named=world.tab==='all'?'all-tab':'selected-tab', active=heldControls.get($(named));
    const p=clamp(world.segment.at(t)), target=world.tab==='all'?0:1, arrival=clamp(1-2*Math.abs(target-p));
    const plate=document.querySelector('.segment-selection'), scale=1-.03*segmentPress.at(t);
    const opacity=1-(active?.lens?.clear || 0)*smooth(0,1,arrival);
    if (segmentPress.position!==p || segmentPress.scale!==scale) {
        plate.style.transform='translateX('+(100*p)+'%) scale('+scale+')';
        segmentPress.position=p; segmentPress.scale=scale;
    }
    if (segmentPress.opacity!==opacity) {plate.style.opacity=String(opacity);segmentPress.opacity=opacity;}
}

function bindHeldButton(el,kind,activate,holdAction,longTouch) {
    const b=makeHeldFace(el,kind);
    function engage(on) {
        if (b.engaged===on) return;
        b.engaged=on;
        clearTimeout(b.timer); clearTimeout(b.touchTimer);
        el.classList.toggle('pressing',on);
        if (kind==='sort' || kind==='refresh') {
            clearTimeout(b.restTimer);el.classList.toggle('releasing',!on);
            if (!on) b.restTimer=setTimeout(()=>el.classList.remove('releasing'),200);
        }
        if (kind==='segment') segmentPress.to(on?1:0,on?40:26);
        if (!on) {
            b.held=b.inside=false;
            el.classList.remove('held');
            b.press.to(0,24);
            return;
        }
        b.inside=kind==='observe';
        if (kind==='observe') b.press.to(.12,38);
        b.timer=setTimeout(()=>{
            if (!b.engaged) return;
            b.held=b.inside=true;
            el.classList.add('held');
            if (!switchContrast.matches) b.press.to(1,20);
            if (b.pointer!==null && holdAction && !b.consumed) { holdAction(); b.consumed=true; }
            requestFrame();
        },150);
        if (b.touch && longTouch) b.touchTimer=setTimeout(()=>{
            if (b.engaged && !b.consumed) b.consumed=longTouch();
        },600);
    }
    function finish(activateOnRelease) {
        if (b.pointer===null && !b.key) return false;
        const id=b.pointer, trigger=activateOnRelease && b.engaged && !b.consumed;
        // Use the last visible aperture. A quick tap or an interrupted hold has no glass to hand off.
        let release=null;
        if (trigger && kind==='sort' && b.held && b.lift>0 && !switchReduced.matches) {
            const r=b.face.getBoundingClientRect();
            release={left:r.left,top:r.top,width:r.width,height:r.height};
        }
        b.pointer=null; b.key=b.touch=b.consumed=false;
        engage(false);
        if (id!==null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
        if (trigger) activate(release,id===null?'keyboard':'pointer');
        return true;
    }
    b.cancel=()=>finish(false);
    el.addEventListener('pointerdown',e=>{
        if (e.button!==0 || b.pointer!==null || b.key || !e.isPrimary) return;
        el.focus({preventScroll:true}); el.setPointerCapture(e.pointerId);
        b.pointer=e.pointerId; b.touch=e.pointerType==='touch'; b.consumed=false;
        updateGlassLight(b,e); engage(true);
    });
    el.addEventListener('pointermove',e=>{
        if (b.pointer!==null && e.pointerId!==b.pointer) return;
        const inside=hitHeldButton(el,e);
        if (inside) updateGlassLight(b,e); else restGlassLight(b);
        if (b.pointer!==null) engage(inside);
    });
    el.addEventListener('pointerleave',()=>{restGlassLight(b); if(b.pointer!==null)engage(false)});
    el.addEventListener('pointerup',e=>{if(e.pointerId===b.pointer)finish(hitHeldButton(el,e))});
    for (const name of ['pointercancel','lostpointercapture'])
        el.addEventListener(name,e=>{if(e.pointerId===b.pointer)finish(false)});
    el.addEventListener('keydown',e=>{
        if (e.key===' ') {
            e.preventDefault();
            if (!e.repeat && !b.key && b.pointer===null) {b.key=true; b.consumed=false; engage(true);}
        }
    });
    el.addEventListener('keyup',e=>{if(e.key===' '){e.preventDefault();if(b.key)finish(true)}});
    el.addEventListener('blur',()=>{if(b.key)finish(false)});
    // Native keyboard Enter and assistive activation dispatch a click with detail zero.
    el.addEventListener('click',e=>{if(e.detail===0 && b.pointer===null && !b.key)activate(null,'keyboard')});
    return b;
}

function showScrollRail() {
    const rail=$('scroll-rail');
    clearTimeout(grip.hideTimer);
    if (rail.hidden) return;
    rail.classList.add('shown');
    if (!grip.over && !grip.dragging) grip.hideTimer=setTimeout(()=>rail.classList.remove('shown'),1000);
}
function smoothScroll(value,thumb=false) {
    const end=Math.max(0,list.scrollHeight-list.clientHeight), dest=clamp(value,0,end);
    if (switchReduced.matches) {world.scroll.snap(dest);world.scrollActive=false;list.scrollTop=dest;return;}
    const t=time(), s=world.scroll;
    if (!world.scrollActive) s.snap(list.scrollTop);
    const [x,v]=s.pose(t), frequency=thumb?72:36;
    if (s.goal!==dest || s.w!==frequency) {
        s.x=x; s.t=t; s.goal=dest; s.w=frequency;
        s.v=(dest-x)*v<0?0:v;
    }
    world.scrollActive=true;
    requestFrame();
}
function updateScrollbar() {
    const el=$('scroll-thumb'), rail=$('scroll-rail'), h=list.clientHeight, length=rail.parentElement.clientHeight-6;
    const max=Math.max(0,list.scrollHeight-h);
    rail.hidden=max<1 || length<12;
    if (rail.hidden) {
        if (grip.dragging) heldControls.get(el)?.cancel();
        grip.span=grip.max=grip.travel=0;
        return;
    }
    grip.max=max;
    grip.span=Math.min(length,Math.max(34,length*h/(max+h)));
    grip.travel=length-grip.span;
    const offset=grip.dragging || (grip.follow && world.scrollActive) ? clamp(grip.offset,0,max) : list.scrollTop;
    el.style.height=grip.span+'px';
    el.style.transform='translateY('+grip.travel*offset/max+'px)';
    el.setAttribute('aria-valuemax',Math.round(max));
    el.setAttribute('aria-valuenow',Math.round(offset));
}
function bindScrollGrip() {
    const el=$('scroll-thumb'), rail=$('scroll-rail'), b=makeHeldFace(el,'scroll');
    function hot() {b.hot=el.matches(':hover') || !!grip.dragging; el.classList.toggle('hot',b.hot);}
    function end() {
        if (!grip.dragging) return false;
        const id=grip.dragging.id;
        grip.dragging=null; b.inside=false; b.press.to(0,24);
        clearTimeout(b.timer); el.classList.remove('held');
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
        hot(); showScrollRail(); updateScrollbar();
        return true;
    }
    b.cancel=end;
    rail.addEventListener('pointerenter',()=>{grip.over=true;grip.hover.to(1,32);showScrollRail()});
    rail.addEventListener('pointerleave',()=>{grip.over=false;grip.hover.to(0,32);restGlassLight(b);showScrollRail()});
    el.addEventListener('pointerenter',hot); el.addEventListener('pointerleave',hot);
    el.addEventListener('pointerdown',e=>{
        if (e.button!==0 || grip.dragging || !e.isPrimary) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const start=grip.follow&&world.scrollActive?grip.offset:list.scrollTop;
        world.scroll.snap(start);world.scrollActive=false;list.scrollTop=start;
        grip.dragging={id:e.pointerId,y:e.clientY,x:e.clientX,origin:start};
        grip.offset=start;grip.follow=true; b.inside=true;
        hot();updateGlassLight(b,e);showScrollRail();
        b.timer=setTimeout(()=>{if(grip.dragging){b.press.to(1,20);el.classList.add('held');requestFrame()}},150);
    });
    el.addEventListener('pointermove',e=>{
        if (grip.dragging && e.pointerId!==grip.dragging.id) return;
        updateGlassLight(b,e);
        if (!grip.dragging || !grip.travel) return;
        const drag=grip.dragging, scale=rail.getBoundingClientRect().width/rail.offsetWidth;
        const top=drag.origin*grip.travel/grip.max+(e.clientY-drag.y)/scale;
        const halfPixel=.5/(scale*(devicePixelRatio || 1));
        if (Math.abs(e.clientX-drag.x)>150*scale) grip.offset=clamp(drag.origin,0,grip.max);
        else if (top<=halfPixel) grip.offset=0;
        else if (top>=grip.travel-halfPixel) grip.offset=grip.max;
        else grip.offset=top*grip.max/grip.travel;
        smoothScroll(grip.offset,true); updateScrollbar();
    });
    for (const name of ['pointercancel','lostpointercapture','pointerup'])
        el.addEventListener(name,e=>{if(e.pointerId===grip.dragging?.id)end()});
    rail.addEventListener('pointerdown',e=>{
        if (e.target!==rail || e.button!==0) return;
        e.preventDefault(); grip.follow=false;
        smoothScroll(list.scrollTop+(e.clientY<el.getBoundingClientRect().top?-1:1)*list.clientHeight);
        showScrollRail();
    });
    el.addEventListener('keydown',e=>{
        const next={Home:0,End:grip.max,PageUp:list.scrollTop-list.clientHeight,PageDown:list.scrollTop+list.clientHeight,
            ArrowUp:list.scrollTop-32,ArrowDown:list.scrollTop+32};
        if (!(e.key in next)) return;
        e.preventDefault(); e.stopPropagation(); grip.follow=false; smoothScroll(next[e.key]); showScrollRail();
    });
    list.addEventListener('wheel',e=>{
        if (e.ctrlKey) return;
        e.preventDefault(); if (grip.dragging) return;
        grip.follow=false;
        const delta=e.deltaMode===1?e.deltaY*30:e.deltaMode===2?e.deltaY*list.clientHeight:e.deltaY;
        smoothScroll((world.scrollActive?world.scroll.goal:list.scrollTop)+delta);showScrollRail();
    },{passive:false});
    list.addEventListener('scroll',()=>{updateScrollbar();showScrollRail()});
    list.addEventListener('touchstart',()=>{world.scrollActive=grip.follow=false},{passive:true});
    new ResizeObserver(updateScrollbar).observe(list);
}
function cancelHeldControls() {
    let cancelled=false;
    for (const b of heldControls.values()) if (b.cancel()) cancelled=true;
    return cancelled;
}
window.addEventListener('blur',cancelHeldControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelHeldControls()});
