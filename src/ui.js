const uiRows=new Map(),buttons=new Map(), pendingRows=new Map(), labels=new Map(),sortPanel=$('sort-menu'), list=$('list-scroll');
const icons={
 edge:'<defs><linearGradient id="edgeG" x2="1" y2="1"><stop stop-color="#22dcd7"/><stop offset=".55" stop-color="#168dd8"/><stop offset="1" stop-color="#1458ac"/></linearGradient></defs><path fill="url(#edgeG)" d="M2 19C-1 7 9-1 19 1c9 1 15 10 11 19-3 4-11 5-14 1 6 2 12-2 10-7-2-6-11-7-15-2 6-2 12 1 12 6-4 0-9-1-10 3-1 6 8 8 15 4-4 8-18 10-24 1-2-3-2-5-2-7Z"/>',
 chrome:'<circle cx="16" cy="16" r="15" fill="#f8c645"/><path d="M16 1c8 0 12 4 14 9H15L7 23 2 14C4 5 9 1 16 1" fill="#fa685b"/><path d="m2 12 8 13 8-4-6 10C4 29 0 21 2 12" fill="#5ac67b"/><circle cx="16" cy="16" r="7" fill="#fff"/><circle cx="16" cy="16" r="5.9" fill="#4986e7"/>',
 codex:'<rect x="1" y="1" width="30" height="30" rx="8" fill="#323742"/><g fill="none" stroke="#cdd2dd" stroke-width="1.4">'+Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+' 16 16)" d="M8 17c-5-8 3-14 9-10l7 4v6l-8 4-5-3v-5l5-3"/>').join('')+'</g>',
 devin:'<rect x="1" y="1" width="30" height="30" rx="8" fill="#edf0ee"/><path d="m6 11 10-6 10 6-3 12-8 4-8-5Z" fill="#19202a"/><circle cx="21" cy="12" r="4" fill="#eaecef"/><circle cx="11" cy="19" r="2" fill="#eaecef"/>',
 steam:'<circle cx="16" cy="16" r="15" fill="#17384d"/><g fill="none" stroke="#ddd" stroke-width="2.5"><circle cx="21" cy="11" r="5"/><circle cx="11" cy="22" r="3.7"/><path d="m2 18 9 4 8-10"/></g>',
 code:'<path fill="#27a9f2" d="M2 10 6 8l6 5L24 2l6 3v22l-6 3-12-11-6 5-4-2 7-6Zm15 6 7 6V10Z"/>',
 music:'<circle cx="16" cy="16" r="15" fill="#51cd77"/><path stroke="#12251a" stroke-width="2.4" stroke-linecap="round" fill="none" d="M7 12q9-4 18 1M8 17q8-3 15 1M9 22q6-2 12 0"/>',
 send:'<circle cx="16" cy="16" r="15" fill="#48a9de"/><path fill="#fff" d="m5 16 22-9-4 18-8-5-3 3 1-7 10-7-12 6Z"/>',
 qq:'<rect x="2" y="1" width="28" height="30" rx="7" fill="#e5e6e5"/><ellipse cx="16" cy="15" rx="8" ry="12" fill="#202a35"/><ellipse cx="16" cy="20" rx="6" ry="7" fill="#fff"/><path d="m7 15 19 1-2 4-16-2Z" fill="#e4524c"/><circle cx="15" cy="9" r="2" fill="#fff"/>'
};
function iconFor(a){const content=icons[a.icon]||'<rect x="1" y="1" width="30" height="30" rx="8" fill="'+a.color+'"/><path d="M7 10h18v12H7Z M10 13l4 3-4 3m6 0h4" fill="none" stroke="#203245" stroke-width="1.8" stroke-linejoin="round"/>';return '<svg viewBox="0 0 32 32" aria-hidden="true">'+content+'</svg>'}
function setHover(i){if(world.hover===i)return;world.hover=i;for(const a of apps){a.hover.to(i===a.i?1:0,15);uiRows.get(a.i)?.classList.toggle('lit',a.i===i)}}
let listHover=-1, listPointer=null;

function setListHover(index) {
    if(index===listHover)return;
    const previous=listHover;
    listHover=index;
    if(index>=0||world.hover===previous)setHover(index);
    if(previous>=0)scheduleRemoval(apps[previous]);
}

function updateListHover(target) {
    if(!listPointer)return;
    const {x,y}=listPointer;
    const hit=target??document.elementFromPoint(x,y);
    if(world.observing||!$('apps').contains(hit)){setListHover(-1);return}

    let row=hit.closest('#rows .row');
    if(!row){
        const {left,width,top,bottom}=list.getBoundingClientRect();
        if(y>=top&&y<bottom&&width>0){
            // Match the same visible row across the card gutters and scrollbar.
            row=document.elementsFromPoint(left+width/2,y).find(el=>el.matches('#rows .row'));
        }
    }
    setListHover(row?Number(row.dataset.i):-1);
}

function bindListHover() {
    const card=$('apps');
    function track(event) {
        if(event.pointerType==='touch')return;
        listPointer={x:event.clientX,y:event.clientY};
        updateListHover(event.buttons?undefined:event.target);
    }
    function clear(event) {
        if(event.pointerType==='touch')return;
        listPointer=null;
        setListHover(-1);
    }
    card.addEventListener('pointerover',track);
    card.addEventListener('pointermove',track,{passive:true});
    card.addEventListener('pointerleave',clear);
    list.addEventListener('scroll',()=>updateListHover(),{passive:true});
    window.addEventListener('blur',clear);
}
function makeRow(a){const row=document.createElement('div');row.className='row';row.dataset.i=String(a.i);row.style.setProperty('--ink',a.color);
 row.innerHTML='<div class="icon">'+iconFor(a)+'</div><button type="button" class="names" aria-haspopup="dialog"><strong></strong><small></small></button><div class="mem"></div><div class="route"></div><button class="switch" role="switch" aria-checked="false"><span class="thumb"></span></button>';row.querySelector('strong').textContent=a.name;row.querySelector('small').textContent=a.exe+' · '+a.count+' 个进程';row.querySelector('.mem').textContent=a.mem.toFixed(2)+'%';
 const sw=row.querySelector('.switch');sw.setAttribute('aria-label',a.name+' 分流');bindSwitch(sw,()=>a.selected,on=>changeApp(a,on),a);
 const name=row.querySelector('.names');
 name.setAttribute('aria-label','查看 '+a.name+' 的连接详情');
 let origin=null;
 row.addEventListener('pointerdown',e=>{origin=e.button===0&&!e.target.closest('.switch')?localPoint(e):null});
 row.addEventListener('pointercancel',()=>{origin=null});
 row.addEventListener('click',e=>{
     if(e.target.closest('.switch'))return;
     const point=localPoint(e);
     const isTap=origin&&Math.abs(point[0]-origin[0])<=4&&Math.abs(point[1]-origin[1])<=4;
     origin=null;
     if(e.detail===0||isTap)openAppConnections(a,name);
 });
 uiRows.set(a.i,row);return row}
function rowUpdate(a){const r=uiRows.get(a.i);r.classList.toggle('selected',a.selected);r.classList.toggle('tx',a.selected&&world.phase==='live');r.querySelector('.route').textContent=a.selected?'已选 TUN':world.phase==='live'?'直接联网':''}
function scheduleRemoval(a){const plan=pendingRows.get(a.i);if(!plan||a.selected)return;clearTimeout(plan.timer);plan.timer=setTimeout(()=>{const row=uiRows.get(a.i);if(!pendingRows.has(a.i)||world.tab!=='selected'||a.selected)return;
 if(listHover===a.i)return;plan.animation=row.animate([{height:'52px',opacity:.55},{height:'0',opacity:0}],{duration:240,easing:'cubic-bezier(.3,0,.1,1)',fill:'forwards'});plan.animation.onfinish=()=>{if(pendingRows.get(a.i)!==plan)return;pendingRows.delete(a.i);plan.animation.cancel();row.classList.remove('pending');renderRows()}},Math.max(0,600-(performance.now()-plan.at)))}
function clearRemoval(a){const p=pendingRows.get(a.i);if(p){clearTimeout(p.timer);p.animation?.cancel();pendingRows.delete(a.i);uiRows.get(a.i).classList.remove('pending')}}
function appChanged(a){if(a.selected)clearRemoval(a);else if(world.tab==='selected'){pendingRows.set(a.i,{at:performance.now()});uiRows.get(a.i).classList.add('pending');scheduleRemoval(a)}
 rowUpdate(a);syncSwitches();renderRows();const n=$('selected-count');n.animate([{opacity:.15,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'})}
function renderRows(){const rows=$('rows'),items=apps.filter(a=>matchName(a)&&(world.tab==='all'||a.selected||pendingRows.has(a.i))).sort((a,b)=>(world.sort==='window'?Number(b.hasWindow)-Number(a.hasWindow):0)||b.mem-a.mem||a.i-b.i);
 const keep=new Set(items.map(a=>uiRows.get(a.i)));for(const e of [...rows.children])if(!keep.has(e))e.remove();
 items.forEach((a,i)=>{const el=uiRows.get(a.i);if(rows.children[i]!==el)rows.insertBefore(el,rows.children[i]||null);rowUpdate(a)});
 $('selected-count').textContent=apps.filter(a=>a.selected).length;const count=$('app-count'),countText=items.length+' 个';
 if(count.textContent!==countText){if(count.textContent)count.animate([{opacity:.2,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});count.textContent=countText}
 $('empty').hidden=items.length!==0;
 $('empty').querySelector('strong').textContent=world.query?'没有找到应用':'尚未选择应用';$('empty').querySelector('span').textContent=world.query?'试试其他名称，或清除搜索条件。':'在“运行中”打开应用右侧的开关。';updateScrollbar();updateListHover()}
let listEntrance;
function selectTab(id) {
    if (world.tab===id) return;
    world.tab=id;
    if (switchReduced.matches) world.segment.snap(id==='all'?0:1);
    else world.segment.to(id==='all'?0:1,22);
    for (const a of apps) clearRemoval(a);
    $('all-tab').setAttribute('aria-pressed',String(id==='all'));
    $('selected-tab').setAttribute('aria-pressed',String(id==='selected'));
    world.scrollActive=grip.follow=false; list.scrollTop=0; world.scroll.snap(0);
    renderRows();
    const rows=$('rows'), style=getComputedStyle(rows);
    const alpha=Math.min(.84,Number(style.opacity)), x=style.transform==='none'?0:new DOMMatrix(style.transform).e;
    listEntrance?.cancel();
    if (!switchReduced.matches && !switchContrast.matches) listEntrance=rows.animate([
        {opacity:alpha,transform:'translateX('+(Math.abs(x)<.05?(id==='all'?-6:6):x)+'px)'},
        {opacity:1,transform:'translateX(0)'}],{duration:140,easing:'cubic-bezier(.2,0,0,1)'});
}
function updateSearch(){const old=apps.filter(matchName);
 if(world.query)for(let i=1;i<old.length;i++){const a=old[i-1];a.oldSearchTo=old[i].i;a.oldSearch=new Spring(world.searchInk.at());a.oldSearch.to(0,16)}
 world.query=$('search').value;world.searchInk.snap(0);world.searchInk.to(world.query?1:0,10);$('clear-search').hidden=!world.query;document.querySelector('kbd').hidden=!!world.query;world.scrollActive=false;list.scrollTop=0;renderRows()}
let focusBeforeMenu=null,sortTimer=0,sortEntrance=[],sortExit=null;
let connectionApp=null, connectionSampleAt=0;
function connectionAmount(bytes) {
    if(bytes<1024)return Math.round(bytes)+' B';
    if(bytes<1048576)return (bytes/1024).toFixed(1)+' KiB';
    if(bytes<1073741824)return (bytes/1048576).toFixed(1)+' MiB';
    return (bytes/1073741824).toFixed(2)+' GiB';
}
function refreshAppConnections(t,force=false) {
    if(!connectionApp||(!force&&t<connectionSampleAt))return;
    connectionSampleAt=t+.25;
    const app=connectionApp,live=world.phase==='live';
    const tunnel=world.vpn==='星云自动识别'?'VPN 网卡（自动识别）':world.vpn;
    $('connection-summary').textContent=live?'模拟出口 · '+(app.selected?tunnel:'直连上联'):
        world.phase==='preparing'?'正在等待模拟线路就绪':'分流已关闭 · 当前没有连接记录';
    $('connection-rule').textContent=app.selected?'通过 VPN 网卡':'直接联网';
    $('connection-rates').textContent=live?'↑ '+formatAdapterRate(app.sentRate)+'　 ↓ '+formatAdapterRate(app.receivedRate):'暂无活动连接';
    $('connection-bytes').textContent=connectionAmount(app.bytes);
}
function openAppConnections(app,anchor) {
    const card=$('app-connections');
    closeMenus(false,card);
    connectionApp=app;
    focusBeforeMenu=anchor;
    $('connection-name').textContent=app.name;
    $('connection-path').textContent=app.path;
    card.hidden=false;
    refreshAppConnections(time(),true);
    card.querySelector('.close-menu').focus({preventScroll:true});
}
function inspectStar(index) {
    const app=apps[index];
    setHover(index);
    if(world.observing){openAppConnections(app,$('observe'));return}
    if(world.tab==='selected'&&!app.selected)selectTab('all');
    if(!matchName(app)){$('search').value='';updateSearch()}
    const row=uiRows.get(index);
    smoothScroll(row.offsetTop-(list.clientHeight-row.offsetHeight)/2);
    openAppConnections(app,row.querySelector('.names'));
}
function resetSortEntrance() {
    for (const animation of sortEntrance) animation.cancel();
    sortEntrance=[];
    if(sortExit){sortExit.onfinish=null;sortExit.cancel();sortExit=null;}
}
function closeMenus(restore=false,except=null){clearTimeout(sortTimer);sortTimer=0;if(except!==$('app-connections'))connectionApp=null;for(const el of [sortPanel,$('vpn-menu'),$('dev'),$('history'),$('app-connections'),$('tray-menu')]){if(el===except)continue;if(!el.hidden&&el===$('dev'))world.preview=-1;el.hidden=true}
 if(except!==sortPanel){resetSortEntrance();$('sort').setAttribute('aria-expanded','false')}if(except!==$('vpn-menu'))$('vpn').setAttribute('aria-expanded','false');if(restore&&focusBeforeMenu?.isConnected)focusBeforeMenu.focus({preventScroll:true})}
function anchorMenu(id,anchor) {
    const panel=$(id), win=$('window').getBoundingClientRect(), r=anchor.getBoundingClientRect(), sc=win.width/surface.w;
    if (id==='sort-menu') {
        const w=panel.offsetWidth,h=panel.offsetHeight,below=(r.bottom-win.top)/sc+3;
        const top=below+h+17<=surface.h?below:(r.top-win.top)/sc-h;
        panel.style.left=clamp((r.right-win.left)/sc-w,0,Math.max(0,surface.w-w))+'px';
        panel.style.top=clamp(top,0,Math.max(0,surface.h-h))+'px';
    } else {
        panel.style.right=Math.max(12,(win.right-r.right)/sc)+'px';
        panel.style.top=Math.min(surface.h-panel.offsetHeight-12,(r.bottom-win.top)/sc+4)+'px';
    }
}
function unfoldSortMenu(release) {
    if (!release || switchReduced.matches || switchContrast.matches) return;
    const panel=sortPanel.getBoundingClientRect(), w=sortPanel.offsetWidth,h=sortPanel.offsetHeight;
    if (panel.width<1 || panel.height<1) return;
    const sx=w/panel.width,sy=h/panel.height;
    const cw=release.width*sx,ch=release.height*sy,cy=(release.top-panel.top)*sy;
    const center=clamp((release.left-panel.left)*sx+cw/2,.14*w,.86*w);
    const startW=Math.min(.74*w,cw,2*(Math.min(center,w-center)+5)),startH=Math.min(.52*h,.38*ch);
    const x=center-startW/2,lip=cy+ch/2>h/2?cy+2-startH:cy+ch-2;
    const y=clamp(lip,-2,h-startH+2), easeOut='cubic-bezier(.2,0,0,1)';
    // All three clocks are installed in the same event before the popup can paint at its final size.
    sortEntrance=[
        sortPanel.animate([{transform:'translate('+x+'px,'+y+'px) scale('+startW/w+','+startH/h+')'},
                           {transform:'translate(0,0) scale(1,1)'}],{duration:235,easing:'cubic-bezier(.19,.72,.23,1)',fill:'both'}),
        sortPanel.animate([{opacity:.53},{opacity:1}],{duration:190,easing:easeOut,fill:'both'}),
        $('sort-options').animate([{opacity:0},{opacity:1}],{delay:55,duration:160,easing:easeOut,fill:'both'})
    ];
}
function toggleMenu(id,anchor,release=null,keyboard=false) {
    const el=$(id), open=el.hidden || (el===sortPanel && (sortExit || sortTimer));
    closeMenus(false,open?el:null);
    if(!open)return;
    if(el===sortPanel){resetSortEntrance();sortTimer=0;}
    focusBeforeMenu=anchor;el.hidden=false;anchor?.setAttribute('aria-expanded','true');
    if(id==='dev'){updateRewards();el.querySelector('#rewards button').focus({preventScroll:true})}
    else if(id==='sort-menu'||id==='vpn-menu'){
        anchorMenu(id,anchor);
        if(el===sortPanel){
            unfoldSortMenu(release);
            (keyboard?el.querySelector('[aria-checked=true]'):el).focus({preventScroll:true});
        }
    }
}
function updateRewards(){[...$('rewards').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(world.preview===i)))}
function setSortFace(v,animate) {
    const button=$('sort'), memory=v==='memory';
    button.setAttribute('aria-label',memory?'应用列表排序，当前按内存占用从高到低':'应用列表排序，当前优先显示有窗口的应用');
    for(const face of button.querySelectorAll('.sort-face')){
        const selected=face.dataset.mode===v, style=getComputedStyle(face);
        const alpha=style.opacity, transform=style.transform==='none'?'translateX(0)':style.transform;
        for(const a of face.getAnimations()) a.cancel();
        face.style.opacity=selected?'1':'0';
        face.style.transform='translateX('+(selected?0:face.dataset.mode==='memory'?4:-4)+'px)';
        if(animate&&!switchReduced.matches&&!switchContrast.matches){
            face.animate([{opacity:alpha},{opacity:face.style.opacity}],{duration:170,easing:'cubic-bezier(.2,0,0,1)'});
            face.animate([{transform},{transform:face.style.transform}],{duration:180,easing:'cubic-bezier(.2,0,0,1)'});
        }
    }
}
function sortSelect(v){const previous=world.sort;const oldPositions=new Map([...$('rows').children].map(el=>[el,el.offsetTop]));world.sort=v;const isMemory=v==='memory';setSortFace(v,previous!==v);
 const glider=$('sort-glider'),step=$('sort-options').clientWidth/2,X=isMemory?step:0;glider.style.transform='translateX('+X+'px)';for(const b of sortPanel.querySelectorAll('button'))b.setAttribute('aria-checked',String(b.dataset.sort===v));renderRows();
 if(previous!==v){for(const [el,y] of oldPositions){const dy=y-el.offsetTop;if(dy)el.animate([{transform:'translateY('+dy+'px)'},{transform:'translateY(0)'}],{duration:280,easing:'cubic-bezier(.2,0,0,1)'})}
 const dir=isMemory?1:-1;glider.animate([{transform:'translateX('+(X-step*dir)+'px)'},{transform:'translateX('+X+'px)'}],{duration:300,easing:'cubic-bezier(.16,.8,.2,1)'});const line=$('sort-orbit').querySelector('path'),dot=$('sort-orbit').querySelector('circle');
 line.setAttribute('d',dir===1?'M54 42 Q114 -4 178 39':'M178 39 Q111 79 54 42');const len=line.getTotalLength();line.style.strokeDasharray=len;line.animate([{strokeDashoffset:String(len),opacity:.1},{strokeDashoffset:'0',opacity:1,offset:.77},{strokeDashoffset:String(-len),opacity:0}],{duration:315});dot.animate(Array.from({length:18},(_,i)=>{const p=line.getPointAtLength(i/17*len);return {transform:'translate('+p.x+'px,'+p.y+'px)',opacity:i===17?0:1}}),{duration:300,fill:'both'});}
 clearTimeout(sortTimer);
 if (switchReduced.matches) {closeMenus(true);sortTimer=0;return;}
 sortTimer=setTimeout(()=>{
     sortTimer=0;
     sortExit=sortPanel.animate([{opacity:Number(getComputedStyle(sortPanel).opacity)},{opacity:0}],{duration:120,fill:'forwards'});
     sortExit.onfinish=()=>{closeMenus(true);sortTimer=0;};
 },previous===v?70:315);
}
function updateStatus(){const phase=world.phase;const table={off:['分流已关闭','打开分流后，你选的应用会交给星云。'],preparing:['正在启用分流',world.vpn==='演示重连线路'?'正在等待演示线路重新连接…':'正在准备你选的应用和线路…'],live:['分流已启用','你选的应用会交给 VPN，其余应用直接联网。'],closing:['正在关闭分流','正在恢复应用的直连线路…']};
 const [title,copy]=table[phase];if($('mode').textContent!==title){$('mode').textContent=title;$('detail').textContent=copy;for(const el of [$('mode'),$('detail')])el.animate([{opacity:.05,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:180})}
 $('window').classList.toggle('online',phase==='live');$('branch').setAttribute('d',phase==='off'?'M3 14h19m-4-4 4 4-4 4':'M3 14h6c6 0 6-7 11-7h3m-3-3 3 3-3 3M9 14c6 0 6 7 11 7h3m-3-3 3 3-3 3');$('master').classList.toggle('busy',['preparing','closing'].includes(phase));
 $('tray-state').textContent=title;$('tray-toggle').textContent=world.desired?'关闭分流':'启用分流';$('detail-text').textContent=world.phase==='live'?'演示网卡 · 应用规则已生效':'本页使用模拟应用与流量。';for(const a of apps)if(uiRows.has(a.i))rowUpdate(a)}
function requestRefresh() {
    world.refresh++; renderRows();
    if (switchReduced.matches) return;
    $('app-count').animate([{opacity:.2},{opacity:1}],{duration:200});
    if (requestRefresh.spin) {requestRefresh.again=true;return;}
    function spin() {
        const glyph=$('refresh').querySelector('svg');
        requestRefresh.spin=glyph.animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
            {duration:500,easing:'cubic-bezier(.42,0,.58,1)'});
        requestRefresh.spin.onfinish=()=>{
            requestRefresh.spin=null;
            if (requestRefresh.again) {requestRefresh.again=false;spin();}
        };
    }
    spin();
}
function bindSortKeys() {
    const button=$('sort'), options=[...sortPanel.querySelectorAll('button')];
    button.addEventListener('keydown',e=>{
        if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        if (sortPanel.hidden) toggleMenu('sort-menu',button);
        sortPanel.querySelector('[aria-checked=true]').focus({preventScroll:true});
    });
    sortPanel.addEventListener('keydown',e=>{
        const index=options.indexOf(document.activeElement);
        if (e.key==='Escape') {e.preventDefault();e.stopPropagation();closeMenus(true);return;}
        if (index<0 && (e.key==='Enter'||e.key===' ')) {e.preventDefault();e.stopPropagation();sortSelect(world.sort);return;}
        if (!['Home','End','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
        e.preventDefault();e.stopPropagation();
        const current=index<0?(world.sort==='memory'?1:0):index;
        options[e.key==='Home'?0:e.key==='End'?1:1-current].focus({preventScroll:true});
    });
}
function initializeUI(){
 for(const a of apps)makeRow(a);bindSwitch($('master'),()=>world.desired,v=>startTransition(v));
 for (const [id,tab] of [['all-tab','all'],['selected-tab','selected']]) {
     const select=()=>selectTab(tab);
     bindHeldButton($(id),'segment',select,select);
 }
 bindHeldButton($('observe'),'observe',()=>setObserving(!world.observing),null,()=>{if(!world.observing)return false;toggleMenu('dev',$('observe'));return true});
 bindHeldButton($('sort'),'sort',(release,input)=>toggleMenu('sort-menu',$('sort'),release,input==='keyboard'));
 bindHeldButton($('refresh'),'refresh',requestRefresh);
 bindSortKeys();
 sortPanel.querySelectorAll('button').forEach(b=>b.onclick=()=>sortSelect(b.dataset.sort));$('sort-glider').style.transform='translateX(calc(100% + 4px))';sortPanel.querySelector('[data-sort=memory]').setAttribute('aria-checked','true');
 $('vpn').onclick=()=>toggleMenu('vpn-menu',$('vpn'));$('vpn-menu').querySelectorAll('button').forEach(b=>b.onclick=()=>{world.vpn=b.dataset.vpn;$('vpn').textContent=b.dataset.vpn+' ﹀';closeMenus(true)});
 $('details-button').onclick=()=>{world.details=!world.details;$('details-button').setAttribute('aria-expanded',world.details);$('details-button').querySelector('i').style.transform=world.details?'rotate(90deg)':'';$('details-content').hidden=!world.details;updateStatus()};
 $('connections').onclick=()=>{toggleMenu('history',$('connections'));$('history-items').textContent=world.phase==='live'?apps.filter(a=>a.selected).map(a=>a.name+'　→　'+world.vpn).join('　 /　'):'暂无模拟连接'};
 $('search').oninput=updateSearch;$('clear-search').onclick=()=>{$('search').value='';updateSearch();$('search').focus()};
 for(let i=0;i<5;i++){const b=document.createElement('button');b.innerHTML='<span>'+rewardLabels[i]+'</span>'+rewardNames[i];b.onclick=()=>playReward(i);$('rewards').append(b)}
 $('clear-preview').onclick=()=>playReward(-1);document.querySelectorAll('.close-menu').forEach(b=>b.onclick=()=>closeMenus(true));
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.popup,#sort,#vpn,#connections,#tray,#caption-title,#observe')){if(typeof world.preview==='number'&&!$('dev').hidden&&e.target.closest('#sky-input'))return;closeMenus(false)}});
 document.addEventListener('keydown',e=>{const input=e.target.tagName==='INPUT';if(e.key==='Home'&&!input&&!world.hiddenKind&&!world.exited){e.preventDefault();if(!e.repeat)toggleMenu('dev',$('caption-title'))}
 if(e.key==='Escape'){if(cancelHeldControls()){e.preventDefault();return}if([...buttons.values()].some(b=>b.pointer!==null||b.keyPress)){cancelSwitches();return}closeMenus(true)}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&!world.observing&&!world.hiddenKind){e.preventDefault();$('search').focus()}
 if(e.key==='Tab'&&!$('dev').hidden){const options=[...$('dev').querySelectorAll('button')],idx=options.indexOf(document.activeElement);if(e.shiftKey&&idx===0){e.preventDefault();options.at(-1).focus()}else if(!e.shiftKey&&idx===options.length-1){e.preventDefault();options[0].focus()}}});
 let th;const title=$('caption-title');title.addEventListener('pointerdown',e=>{if(e.button!==0)return;title.setPointerCapture(e.pointerId);th=setTimeout(()=>toggleMenu('dev',title),600)});for(const n of ['pointerup','pointercancel','lostpointercapture'])title.addEventListener(n,()=>clearTimeout(th));
 bindScrollGrip();bindListHover();
 $('hide').onclick=()=>startShell('tray');$('minimize').onclick=()=>startShell('task');$('zoom').onclick=()=>{world.zoomed=!world.zoomed;world.shiftX=world.shiftY=0};
 $('task').onclick=()=>{if(world.exited)relaunch();else if(world.hiddenKind||world.shell?.hiding)restoreShell();else startShell('task')};
 let trayHold,took=false;$('tray').onpointerdown=e=>{if(e.button!==0)return;took=false;trayHold=setTimeout(()=>{took=true;openTray()},550)};$('tray').onpointerup=$('tray').onpointercancel=()=>clearTimeout(trayHold);
 $('tray').oncontextmenu=e=>{e.preventDefault();openTray()};$('tray').onclick=()=>{if(!took)restoreShell()};$('tray-open').onclick=restoreShell;$('tray-toggle').onclick=()=>{startTransition(!world.desired);closeMenus()};$('quit').onclick=()=>startShell('quit');
 function openTray(){if(world.exited)return;closeMenus();const el=$('tray-menu');el.hidden=false;const r=$('tray').getBoundingClientRect();el.style.left=clamp(r.right-188,4,$('desk').clientWidth-192)+'px';el.style.top=(r.top-el.offsetHeight-6)+'px'}
 renderRows();syncSwitches();updateStatus();
}
