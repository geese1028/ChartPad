/* Local-only navigation for TradingView Supercharts. No account access or background process. */
(() => {
  'use strict';
  const inScope = () => location.protocol === 'https:' && /(^|\.)tradingview\.com$/.test(location.hostname) && location.pathname.startsWith('/chart/');
  if(window!==window.top || !inScope()) return;
  const control=ChartPadReplay.create(),motor=ChartPadHaptics.create();
  const mac=/Mac/i.test(navigator.platform);
  const interactive='input,textarea,select,button,a[href],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"],[role="slider"]';
  const dialogs='dialog[open],[aria-modal="true"],[role="dialog"],[role="alertdialog"],[role="listbox"],[role="menu"],[data-dialog-name],[data-name="popup-menu"],[data-name="menu-inner"],[class*="popupDialog"]';
  const host=document.createElement('div');
  host.style.cssText='all:initial;position:fixed;right:16px;bottom:62px;z-index:2147483646;pointer-events:none';
  host.lang='en';
  const panel=host.attachShadow({mode:'closed'});
  function el(tag,parent,id,text=''){
    const x=document.createElement(tag);
    if(id)x.id=id;
    if(text)x.textContent=text;
    if(tag==='button')x.type='button';
    parent.append(x);
    return x;
  }
  el('style',panel,'',`
    section,aside{font:12px/1.5 system-ui,sans-serif;background:#172232;color:#f4f6ff;border:1px solid #46546a;
      border-radius:10px;box-shadow:0 4px 15px #0003}
    [hidden]{display:none!important}
    section{pointer-events:auto;padding:4px;max-width:min(410px,85vw);max-height:calc(100vh - 90px);overflow-y:auto}
    #bar{display:flex;align-items:center;gap:3px;flex-wrap:wrap}
    button{font:inherit;color:inherit;border:none;border-radius:6px;background:#283951;cursor:pointer;padding:4px 7px;white-space:nowrap}
    button:hover{background:#42567b}button:focus-visible{outline:2px solid #9fc0ff}
    #on{background:#355388}#off{background:#8b493b}#off.live{background:#146458}
    #note{color:#ffdb9d;padding:2px 6px}#note:empty{display:none}
    #now{color:#b6d2ff;padding:2px 5px;font-variant-numeric:tabular-nums}
    #pressure{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:3px 5px 1px}
    #pressure div{background:#36445a;border-radius:3px;overflow:hidden;height:4px}
    #pressure b{display:block;height:100%;background:#71dbc6;transform-origin:left}
    #pressure div:first-child b{transform-origin:right;background:#acc8ff}
    #guide{padding:8px 6px;white-space:pre-line;color:#dbe8ff;line-height:1.65}
    aside{position:fixed;right:20px;bottom:180px;padding:10px;overflow-wrap:anywhere;width:min(45vw,590px);pointer-events:none}
    #photo canvas{display:block;margin:7px auto;width:100%;height:auto;max-height:clamp(72px,100vh - 320px,48vh);object-fit:contain;background:#10151f}
    #photo small{color:#c1d5ff;font-size:12px}
    #hair{position:fixed;overflow:hidden;pointer-events:none}
    #hair i{position:absolute;display:block;opacity:.85}
    #hx{height:100%;border-left:1px dashed #91baff}
    #hy{width:100%;border-top:1px dashed #91baff}
    #dot{width:8px;height:8px;border:2px solid #fff;background:#4679d8;border-radius:50%;transform:translate(-50%,-50%)}
  `);
  const box=el('section',panel);
  const bar=el('div',box,'bar');
  const start=el('button',bar,'on','Enable controller'),end=el('button',bar,'off','Stop');
  const mode=el('button',bar,'mode','Keys'),nowLabel=el('span',bar,'now');
  const profile=el('button',bar,'profile','Auto');
  const touchLink=el('button',bar,'link','Touchpad');
  const buzz=el('button',bar,'buzz','Rumble on'),home=el('button',bar,'home','Reset');
  const album=el('button',bar,'album','Snapshots 0'),help=el('button',bar,'help','Controls');
  const testBuzz=el('button',bar,'test','Test rumble');
  profile.title='Detect Bar Replay automatically or always use chart controls.';
  touchLink.title='Open touchpad setup in a new tab. Standard buttons need no extra permissions.';
  const pressure=el('div',box,'pressure'),gauges=[0,1].map(()=>el('b',el('div',pressure)));
  const note=el('div',box,'note');note.setAttribute('role','status');
  const guide=el('div',box,'guide',[
    'ChartPad 2.1.2 · Press Esc or L3 + R3 to stop.',
    'Click Enable controller. Auto detects Bar Replay.',
    'Choose Chart only to keep the chart controls.',
    'Left stick pans. L3 toggles precision mode.',
    'Right stick moves the crosshair. R3 centers it.',
    'L2 / R2 zoom out / in. ← → pan. ↑ ↓ change interval.',
    'Chart · × 1h   ○ 1W   □ 15m   △ 1D',
    'L1 / R1 switch symbols. Options opens Bar Replay.',
    'Replay · Tap × to step, hold to repeat. ○ plays or pauses.',
    'L1 / R1 adjust repeat speed. □ saves a snapshot. △ opens it.',
    'Create saves a snapshot in either mode. Reloading clears all.',
    'Press the touchpad to reset. Mute toggles rumble. PS stops.',
    'Optional touchpad · Slide one finger to move the crosshair.',
    'Slide two fingers to pan or pinch to zoom.',
    'Some browsers may block special buttons.'
  ].join('\n'));
  const photo=el('aside',panel,'photo'),caption=el('div',photo),mount=el('div',photo);
  const foot=el('small',photo);
  const hair=el('div',panel,'hair'),hx=el('i',hair,'hx'),hy=el('i',hair,'hy'),dot=el('i',hair,'dot');
  document.documentElement.append(host);
  guide.hidden=end.hidden=nowLabel.hidden=pressure.hidden=photo.hidden=hair.hidden=home.hidden=true;
  album.hidden=true;
  mode.title='Switch between key and wheel input for the sticks and triggers.';
  buzz.title='Toggle rumble. Click Test rumble to try two short pulses.';
  let wheel=false,feedback=true,active=false,live=false,frame=0,url='',binding=null,pressed=null,neutral=null;
  let lastPoll=0,expires=0,alertUntil=0,previousFrame=0,progress=[-1,-1],lastOperation=0;
  let offsetX=0,offsetY=0,layer='view',stepCount=0,selected=0;
  const records=[];
  const periods=ChartPadInterval;
  let switching=null,recent=null;
  let watchOnly=false,quietUntil=0,mouseDown=false,recheck=false;
  let port=null,remote=[],remoteTime=0,fingerMoveAt=-1000,stickAt=-1000;
  const gesture=ChartPadTouch.gestures();
  function endTouch(){
    const old=port;port=null;try{old?.disconnect()}catch{}
    remote=[];gesture.reset();
  }
  function listenTouch(){
    endTouch();
    if(!globalThis.chrome?.runtime?.id)return;
    try{
      const wire=chrome.runtime.connect({name:'chartpad-touch-v1'});port=wire;
      wire.onDisconnect.addListener(()=>{
        void chrome.runtime.lastError;
        if(port===wire){remote=[];port=null;gesture.reset()}
      });
      wire.onMessage.addListener(msg=>{
        if(port!==wire||!live||!Array.isArray(msg?.points))return;
        remoteTime=performance.now();
        remote=msg.points.slice(0,2).filter(v=>Number.isInteger(v?.id)&&[v.x,v.y].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
      })
    }catch{endTouch()}
  }
  function touches(p,now,dt,actions){
    let points=ChartPadTouch.native(p);
    if(!points.length&&now-remoteTime<185)points=remote;
    if(!photo.hidden||actions.length||!points.length){gesture.reset();return}
    const move=gesture.step(points,now);
    if(!move)return;
    const reason=guard();if(reason)return stop(reason);
    fingerMoveAt=now;
    if(!live)return;
    if(move.type==='point'){
      const r=binding.canvas.getBoundingClientRect();
      offsetX=move.x*r.width;offsetY=move.y*r.height;
      cursor(p,0,false);
    }else nav(move.type,p)
  }
  function neutralize(ms=0){
    if(!active)return;
    live=false;neutral=null;control.reset();gesture.reset();motor.stop();
    quietUntil=performance.now()+ms;expires=quietUntil+30000;
    hair.hidden=true;end.className='';
  }
  const set=(node,s)=>{if(node.textContent!==s)node.textContent=s};
  function status(s,ms=0){set(note,s);alertUntil=ms?performance.now()+ms:0}
  const on=(b,fn)=>b.addEventListener('click',e=>{if(e.isTrusted)fn()});
  const pulse=(p,k,v=1)=>{if(feedback)void motor.pulse(p,k,v)};
  function showHaptics(){
    const state=motor.status();
    set(buzz,!feedback?'Rumble off':state==='unsupported'?'No rumble':state==='blocked'?'Rumble blocked':'Rumble on')
  }
  function updateMode(p){
    const z=ChartPadInput.read(p).z;
    const rate=ChartPadInput.zoomRate(Math.abs(z));
    const name=layer==='replay'?'Replay × '+control.rate()+'/s':layer==='waiting'?'Pick a start bar':'Chart';
    const desc=rate?(z>0?'Zoom in ':'Zoom out ')+rate.toFixed(1)+'/s':name+(control.slow()?' · Precision':'');
    set(nowLabel,desc);
    const a=p.buttons[6].value,b=p.buttons[7].value;
    if(a!==progress[0]||b!==progress[1]){
      gauges[0].style.transform='scaleX('+a+')';gauges[1].style.transform='scaleX('+b+')';progress=[a,b]
    }
    showHaptics()
  }
  function toggleBuzz(p){
    feedback=!feedback;
    if(!feedback)motor.stop();
    else if(p)void motor.pulse(p,'snap').then(showHaptics);
    showHaptics()
  }
  function stop(msg='Paused'){
    if(!active){motor.stop();return}
    switching=recent=null;endTouch();mouseDown=recheck=false;quietUntil=0;
    active=live=false;cancelAnimationFrame(frame);frame=0;
    binding=pressed=neutral=null;url='';control.reset();motor.stop();
    start.hidden=mode.hidden=false;
    end.hidden=home.hidden=pressure.hidden=nowLabel.hidden=hair.hidden=photo.hidden=guide.hidden=true;
    end.className='';status(msg)
  }
  function visible(n){
    if(!n?.isConnected)return false;
    const r=n.getBoundingClientRect();
    if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.left>=innerWidth||r.right<=0)return false;
    if(n.checkVisibility)return n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    const s=getComputedStyle(n);return s.visibility==='visible'&&s.opacity!=='0'
  }
  function centeredHit(n){
    if(!visible(n))return false;
    const r=n.getBoundingClientRect();
    return n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  }
  const softMenus='[role="listbox"],[role="menu"],[data-name="popup-menu"],[data-name="menu-inner"]';
  function modal(n){
    if(!visible(n))return false;
    if(n.matches('dialog[open],[aria-modal="true"],[role="dialog"],[role="alertdialog"],[data-dialog-name],[class*="popupDialog"]'))return true;
    if(n.contains(document.activeElement))return true;
    if(n.matches(softMenus)){
      const s=getComputedStyle(n);
      return ['fixed','absolute'].includes(s.position)&&s.zIndex!=='auto'&&Number(s.zIndex)>1
    }
    return false
  }
  const label=c=>c.getAttribute('aria-label')||'';
  function canvasRect(c){
    if(!visible(c)||c.closest(interactive+','+dialogs))return;
    const r=c.getBoundingClientRect();
    if(Math.min(innerWidth,r.right)-Math.max(0,r.left)<320||Math.min(innerHeight,r.bottom)-Math.max(0,r.top)<160)return;
    return r
  }
  function surface(x,y){
    const hit=document.elementFromPoint(x,y);
    if(!hit||hit.closest(interactive+','+dialogs))return null;
    const c=hit instanceof HTMLCanvasElement?hit:hit.querySelector(':scope > canvas[aria-label]');
    if(!c)return null;
    const r=canvasRect(c);
    if(!r||x<=r.left||x>=r.right||y<=r.top||y>=r.bottom)return null;
    if(!label(c)&&!c.closest('[role="region"]'))return null;
    return c
  }
  function candidate(c){
    const r=canvasRect(c);if(!r)return null;
    for(const [fx,fy] of [[.5,.5],[.38,.45],[.67,.55],[.54,.66]]){
      const x=r.left+fx*r.width,y=r.top+fy*r.height;
      const actual=surface(x,y);
      if(actual===c)return {canvas:c,x,y,area:r.width*r.height,parent:c.parentElement,region:c.closest('[role="region"]'),label:label(c)}
    }
    return null
  }
  function single(){
    const list=Array.from(document.querySelectorAll('canvas')).map(candidate).filter(Boolean);
    const named=list.filter(d=>d.label);
    if(named.length)return named.length===1?named[0]:null;
    list.sort((a,b)=>b.area-a.area);
    if(!list.length||!list[0].region)return null;
    const labelRoot=list[0].canvas.closest('[role="region"][aria-label]');
    if(!labelRoot||!/^(Chart|\u56fe\u8868|\u5716\u8868)(\s|#|$)/i.test(labelRoot.getAttribute('aria-label')))return null;
    return list.length===1||list[0].area>=1.65*list[1].area?list[0]:null
  }
  function bind(pick,again=false){
    const r=pick.canvas.getBoundingClientRect();
    binding={...pick,index:again?binding.index:null,id:again?binding.id:null};
    offsetX=pick.x-r.left;offsetY=pick.y-r.top;
    pressed=null;recheck=false;neutralize();
    status(again?'Chart updated. Release all controls.':'Chart found. Waiting for a controller.');
  }
  function onSameChart(href){
    return href===url||((switching||recent?.until>performance.now())&&periods.sameURL(url,href));
  }
  function periodFocus(f){
    return !!(switching&&f&&(f===switching.node||
      (f.matches(selectors[switching.key])&&f.closest('[role="radiogroup"]')===switching.group)));
  }
  function awaitPeriod(change){
    switching={...change,until:performance.now()+6000,stable:null,checkAt:0};
    recent=null;
    neutralize();
    set(nowLabel,'Switching');
    status('Switching to '+pretty[change.key]+' · Waiting for chart');
  }
  function observedPeriod(now){
    const change=switching;
    if(now>change.until)return stop('Could not verify the symbol and interval. Enable the controller again.');
    if(now<change.checkAt)return;
    change.checkAt=now+65;
    const reason=guard();if(reason)return stop(reason);
    const root=change.before.root;
    const scope=root?.isConnected?root:document;
    const choices=[...scope.querySelectorAll('canvas')].map(candidate)
      .filter(p=>p&&periods.matches(change.before,p));
    const pick=choices.length===1?choices[0]:null;
    if(!pick||!periods.wanted(pick,change.key,find(change.key)?.getAttribute('aria-checked')==='true')){
      change.stable=null;
      return
    }
    if(change.stable!==pick.canvas){
      change.stable=pick.canvas;change.since=now;return
    }
    if(now-change.since<90)return;
    // Only release focus owned by the period command itself.
    if(periodFocus(document.activeElement))document.activeElement.blur();
    if(!active||switching!==change)return;
    url=location.href;
    switching=null;
    recent={before:periods.capture(pick),key:change.key,node:null,group:null,until:now+5000};
    bind(pick,true);
    lastPoll=0;
    status(pretty[change.key]+' · Release all controls to continue.');
  }
  function guard(){
    if(!host.isConnected||!inScope()||!onSameChart(location.href))return 'Chart page changed';
    url=location.href;
    if(!document.hasFocus()||document.hidden)return 'Window lost focus';
    const f=document.activeElement;
    if(f&&f!==host&&!periodFocus(f)&&(f.isContentEditable||f.closest(interactive)))return 'Chart lost focus';
    if([...document.querySelectorAll(dialogs)].some(modal))return 'Close any open menus or dialogs first.';
    if(switching)return '';
    if(binding){
      if(!binding.canvas.isConnected||recheck||surface(binding.x,binding.y)!==binding.canvas){
        if(recent&&performance.now()<recent.until&&!candidate(binding.canvas)){
          awaitPeriod(recent);
          return ''
        }
        const pick=candidate(binding.canvas)||single();
        if(!pick||pick.canvas!==binding.canvas&&
          (pick.parent!==binding.parent||pick.label!==binding.label||pick.region!==binding.region&&binding.region!==binding.canvas))
          return 'Chart changed. Enable the controller again.';
        if(pick.canvas!==binding.canvas||recheck){bind(pick,true)}
        else{binding.x=pick.x;binding.y=pick.y}
      }
      if(binding.canvas.isConnected&&label(binding.canvas)){
        const current=label(binding.canvas);
        if(recent&&periods.parse(current).symbol!==recent.before.symbol)recent=null;
        binding.label=current;
      }
      if(f&&f!==host&&f!==document.body&&f!==document.documentElement&&!f.contains(binding.canvas))return 'Return to the main chart.';
    }
    return ''
  }
  function readPad(){
    const pads=Array.from(navigator.getGamepads()).filter(p=>p&&p.connected);
    if(!pads.length)return {reason:'Press and release × on the controller.'};
    if(pads.length!==1)return {reason:'Connect only one controller.'};
    const p=pads[0];
    return p.mapping==='standard'&&p.axes.length>=4&&p.buttons.length>=16?{pad:p}:{reason:'Use a controller with standard button mapping.'}
  }
  function arm(){
    if(active||!inScope()||!document.hasFocus()||document.hidden)return;
    control.reset();url=location.href;active=true;lastPoll=0;lastOperation=0;
    guide.hidden=photo.hidden=start.hidden=mode.hidden=true;end.hidden=false;
    status('Click an empty spot on the main chart.');expires=performance.now()+45000;
    try{readPad()}catch{return stop('Gamepad support is unavailable in this browser.')}
    const pick=single();
    if(pick)bind(pick);
    frame=requestAnimationFrame(tick)
  }
  on(start,arm);on(end,()=>stop(''));
  on(mode,()=>{if(!active){wheel=!wheel;set(mode,wheel?'Wheel':'Keys');status('')}});
  on(profile,()=>{
    watchOnly=!watchOnly;set(profile,watchOnly?'Chart only':'Auto');
    if(active){layer=tools().mode;neutralize();status('Release the buttons and sticks.')}
    else status(watchOnly?'Chart controls only':'Auto-detecting Bar Replay',1600)
  });
  on(touchLink,async()=>{
    if(active)stop('Enable the controller again when you return.');
    try{
      const result=await chrome.runtime.sendMessage({type:'chartpad-open-touch'});
      if(!result?.ok)throw Error();
    }catch{status('Click the ChartPad extension icon to open touchpad setup.')}
  });
  on(testBuzz,async()=>{
    if(testBuzz.disabled)return;
    try{
      const {pad:p,reason}=readPad();
      if(!p)return status(reason,2300);
      if(motor.detail().cooldownMs)return status('Try again in a moment.',1000);
      testBuzz.disabled=true;status('Testing two pulses…');
      await motor.pulse(p,'test');
      const d=motor.detail();
      status(d.result==='complete'?'Browser confirmed 2/2. Did you feel both pulses?':'Browser confirmed '+d.completed+'/2 · '+(d.error||d.result),4800);
      showHaptics()
    }catch{status('Rumble is unavailable.',2200)}
    finally{testBuzz.disabled=false}
  });
  on(help,()=>{guide.hidden=!guide.hidden});
  on(buzz,()=>{let p;try{p=readPad().pad}catch{}toggleBuzz(p)});
  on(album,()=>{if(records.length)showRecords()});
  on(home,()=>{if(live&&!guard()&&live){resetView();neutralize(120)}});
  function target(e){
    if(e.button!==0||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||(!e.detail&&e.type==='click'))return null;
    return surface(e.clientX,e.clientY)
  }
  window.addEventListener('pointerdown',e=>{
    if(!active||!e.isTrusted||e.composedPath().includes(host))return;
    if(binding){
      if(target(e)!==binding.canvas)return stop('Mouse moved off the chart');
      mouseDown=true;neutralize();status('Mouse in use');return
    }
    pressed=target(e);
    if(!pressed)stop('Click an empty spot on the main chart.')
  },true);
  window.addEventListener('pointerup',e=>{
    if(active&&mouseDown&&e.isTrusted){mouseDown=false;neutralize(180)}
  },true);
  window.addEventListener('click',e=>{
    if(!active||!e.isTrusted||e.composedPath().includes(host))return;
    if(binding)return;
    if(!pressed||target(e)!==pressed)return stop('Select the same chart.');
    const reason=guard();if(reason)return stop(reason);
    const pick=candidate(pressed);
    if(!pick)return stop('Try an empty spot on the main chart.');
    bind({...pick,x:e.clientX,y:e.clientY});
  },true);
  window.addEventListener('resize',()=>{if(active&&binding){recheck=true;neutralize(120)}});
  window.addEventListener('wheel',e=>{
    if(!active||!e.isTrusted)return;
    if(!binding||surface(e.clientX,e.clientY)!==binding.canvas)return stop('Mouse moved off the chart');
    neutralize(200)
  },true);
  for(const name of ['blur','pagehide','popstate','hashchange','gamepaddisconnected']){
    window.addEventListener(name,()=>stop(name==='gamepaddisconnected'?'Controller disconnected':'Left chart'))
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop('Tab changed')});
  window.navigation?.addEventListener('navigate',e=>{
    if(!active)return;
    if(e.destination.sameDocument&&['push','replace'].includes(e.navigationType)&&onSameChart(e.destination.url))return;
    stop('Chart page changed')
  });
  for(const name of ['keydown','beforeinput','input','compositionstart','contextmenu','pointercancel']){
    window.addEventListener(name,e=>{if(active&&e.isTrusted)stop(e.key==='Escape'?'Stopped':'Keyboard or mouse in use')},true)
  }
  window.addEventListener('focusin',e=>{
    if(!active||e.composedPath().includes(host))return;
    const reason=guard();if(reason)stop(reason)
  },true);

  // Exact toolbar labels only. TV keeps hidden toolbar copies for narrower layouts.
  const labels={
    launcher:['Bar replay','Bar Replay','K\u7ebf\u56de\u653e','K\u7ebf\u91cd\u64ad','K \u7dda\u56de\u653e','K\u7dda\u56de\u653e'],
    exit:['\u9000\u51faK\u7ebf\u91cd\u64ad','\u9000\u51faK\u7ebf\u56de\u653e','Exit Bar Replay','Exit bar replay','\u9000\u51faK\u7ebf\u56de\u653e','\u9000\u51fa\u56de\u653e','\u9000\u51faK\u7dda\u56de\u653e'],
    play:['Play','\u64ad\u653e'],pause:['Pause','\u6682\u505c','\u66ab\u505c'],forward:['Forward','\u524d\u8fdb','\u5411\u524d','\u524d\u9032','\u4e0b\u4e00\u6839'],
    '15':['15 minutes','15\u5206\u949f','15 \u5206\u949f','15\u5206\u9418'], '60':['1 hour','1\u5c0f\u65f6','1 \u5c0f\u65f6','1\u5c0f\u6642'],
    D:['1 day','1\u5929','1\u65e5','1 \u65e5','1 \u5929'], W:['1 week','1\u5468','1 \u5468','1\u9031']
  };
  const levels=['15','60','D','W'],pretty={'15':'15 minutes','60':'1 hour',D:'1 day',W:'1 week'};
  const selectors={};
  for(const [k,names] of Object.entries(labels)){
    const tags=levels.includes(k)?['button[role="radio"]']:k==='launcher'?['button']:['div','button'];
    selectors[k]=names.flatMap(v=>tags.flatMap(t=>[t+'[aria-label="'+v+'"]',t+'[title="'+v+'"]'])).join(',')
  }
  function find(k){
    const matches=Array.from(document.querySelectorAll(selectors[k])).filter(centeredHit);
    return matches.length===1?matches[0]:null
  }
  const enabled=n=>!!n&&!n.disabled&&n.getAttribute('aria-disabled')!=='true'&&!/\b(?:isDisabled|disabled)\b/i.test(n.className||'');
  function tools(){
    const launch=find('launcher'),exit=find('exit');
    // Chinese Supercharts often renders only tooltips (no title) for Play and Exit.
    const rails=[...document.querySelectorAll('[class*="replayToolbar-"]')].filter(visible);
    const rail=rails.length===1?rails[0]:null;
    const open=!!rail||!!exit||launch?.getAttribute('aria-pressed')==='true'||
      !!document.querySelector('button[aria-label="Replay mode"],button[aria-label="\u56de\u653e\u6a21\u5f0f"]');
    if(!open)return {mode:'view',launch,open:false};
    let play=find('play'),pause=find('pause'),forward=find('forward'),toggle=null;
    if(rail){
      const next=rail.querySelector('[class*="controls__control_type_forward-"] > [class*="controls__button-"]');
      if(centeredHit(next))forward=next;
      if(!rail.contains(forward))forward=null;
      if(!rail.contains(play))play=null;
      if(!rail.contains(pause))pause=null;
      if(forward&&!play&&!pause){
        const prev=forward.parentElement.previousElementSibling;
        const maybe=prev?.querySelector(':scope > div[class*="controls__button-"]');
        const speed=forward.parentElement.parentElement.querySelector('button[title="\u56de\u653e\u901f\u5ea6"],button[title="Replay speed"],button[aria-label="\u56de\u653e\u901f\u5ea6"]');
        if(maybe&&speed&&centeredHit(maybe)&&rail.contains(maybe)&&!maybe.closest('a,input,button,[role="menu"]'))toggle=maybe
      }
    }
    const ready=!!(rail||exit)&&!!forward&&!!(play||pause||toggle);
    return {mode:watchOnly?'view':ready?'replay':'waiting',launch,play,pause,toggle,forward,open}
  }
  function key(name,code,mods={}){
    const c=binding.canvas;
    const init={view:window,bubbles:true,cancelable:true,key:name,code:name===' '?'Space':name==='r'?'KeyR':name,
      keyCode:code,which:code,...mods};
    c.dispatchEvent(new KeyboardEvent('keydown',init));
    c.dispatchEvent(new KeyboardEvent('keyup',init));
  }
  function resetView(){key('r',82,{altKey:true});hair.hidden=true;status('Sent reset command',1300)}
  function interval(a){
    const controls=levels.map(find);
    const ix=controls.findIndex(n=>n?.getAttribute('aria-checked')==='true');
    let target=levels.indexOf(a);
    if(target<0){
      if(ix>=0)target=ix+(a==='larger'?1:-1);
      else{
        const s=binding.canvas.getAttribute('aria-label')||'';
        const duration=periods.parse(s).minutes;
        if(!duration)return status('Use a face button to select an interval first.',1800);
        const d=[15,60,1440,10080];
        target=a==='larger'?d.findIndex(x=>x>duration):d.findLastIndex(x=>x<duration)
      }
    }
    if(target<0||target>=levels.length)return status('No further intervals in this direction.',1400);
    const n=controls[target];
    if(!enabled(n))return status('Add to your toolbar favorites · '+pretty[levels[target]],2000);
    if(target===ix)return status('Already at '+pretty[levels[target]],1100);
    // Arm before .click(): TradingView can replace the canvas synchronously.
    awaitPeriod({before:periods.capture(binding),node:n,key:levels[target],group:n.closest('[role="radiogroup"]')});
    n.click();
  }
  function nav(a,p){
    const zoom=a==='in'||a==='out',positive=a==='in'||a==='right';
    const d=ChartPadInput.down(p,14)||ChartPadInput.down(p,15);
    if(wheel&&(zoom||!d)){
      const {canvas,x:clientX,y:clientY}=binding;
      canvas.dispatchEvent(new WheelEvent('wheel',{view:window,bubbles:true,cancelable:true,clientX,clientY,
        shiftKey:!zoom,deltaX:zoom?0:positive?40:-40,deltaY:zoom?positive?-100:100:0}))
    }else{
      const code={left:37,right:39,in:38,out:40}[a];
      key(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'][code-37],code,{metaKey:zoom&&mac,ctrlKey:zoom&&!mac})
    }
    if(zoom)pulse(p,'zoom',.50+.50*Math.abs(ChartPadInput.read(p).z));
    else if(d)pulse(p,'tick');
    else{const n=performance.now();if(n-stickAt>350)pulse(p,'tick',.8);stickAt=n}
  }
  function cursor(p,dt,center){
    const c=binding.canvas,r=c.getBoundingClientRect();
    const speed=(control.slow()?140:820)*dt;
    const shift=v=>ChartPadInput.axis(v)*Math.abs(ChartPadInput.axis(v))*speed;
    const clamp=(v,m)=>Math.min(m-3,Math.max(3,v));
    offsetX=center?r.width/2:clamp(offsetX+shift(p.axes[2]),r.width);
    offsetY=center?r.height/2:clamp(offsetY+shift(p.axes[3]),r.height);
    Object.assign(hair.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    hx.style.left=dot.style.left=offsetX+'px';hy.style.top=dot.style.top=offsetY+'px';hair.hidden=false;
    const pos={view:window,clientX:r.left+offsetX,clientY:r.top+offsetY,buttons:0,bubbles:true,cancelable:true};
    c.dispatchEvent(new MouseEvent('mousemove',pos));
    if(center)pulse(p,'snap');
  }
  // Bounded, volatile review notes. Only canvases of the selected pane, never the page.
  function mark(p){
    const c=binding.canvas,r=c.getBoundingClientRect();
    let shot=null;
    try{
      const scale=Math.min(1,960/r.width,600/r.height);
      const w=Math.round(r.width*scale),h=Math.round(r.height*scale);
      const cut=document.createElement('canvas');cut.width=w;cut.height=h;
      const g=cut.getContext('2d');g.fillStyle='#11161f';g.fillRect(0,0,w,h);
      let count=0;
      for(const l of c.parentElement.querySelectorAll(':scope > canvas')){
        const b=l.getBoundingClientRect();
        if(!visible(l)||!l.width||!l.height||Math.abs(b.x-r.x)>2||Math.abs(b.y-r.y)>2||Math.abs(b.width-r.width)>2||Math.abs(b.height-r.height)>2)continue;
        g.drawImage(l,0,0,w,h);count++
      }
      if(count){
        g.getImageData(0,0,1,1);
        if(!hair.hidden){
          const x=offsetX*scale,y=offsetY*scale;
          g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.strokeStyle='#ffe29f';g.lineWidth=2;g.stroke()
        }
        shot=cut
      }
    }catch{/* Canvas restrictions: retain the plain label only. */}
    records.push({shot,title:c.getAttribute('aria-label')||'Chart',stamp:new Date().toLocaleTimeString('en-US'),steps:stepCount});
    if(records.length>20)records.shift();
    album.hidden=false;set(album,'Snapshots '+records.length);
    status((shot?'Snapshot saved':'Label saved')+' · '+records.length,1800);
    pulse(p,'mark')
  }
  function showRecords(jump=0){
    if(!records.length)return status('Press □ or Create to save a snapshot.',1600);
    if(!jump&&!photo.hidden){photo.hidden=true;return}
    selected=jump?Math.max(0,Math.min(records.length-1,selected+jump)):records.length-1;
    const item=records[selected];
    set(caption,(selected+1)+' / '+records.length+' · '+item.title+' · '+item.stamp);
    mount.replaceChildren(item.shot||document.createTextNode('Only the chart label is available.'));
    set(foot,'Step commands sent · '+item.steps+' · ← → browse · △ or Snapshots to close · Reloading clears all');
    photo.hidden=false
  }
  function act(a,p,t,dt){
    if(a==='stop')return stop('Stopped');
    if(['left','right','in','out'].includes(a))return nav(a,p);
    if(a==='cursor'||a==='center')return cursor(p,dt,a==='center');
    if(a==='fine'){status(control.slow()?'Precision mode on':'Normal speed',1300);return pulse(p,'snap')}
    if(a==='reset')return performance.now()-fingerMoveAt>250?resetView():undefined;
    if(a==='vibration')return toggleBuzz(p);
    if(a==='mark')return mark(p);
    if(a==='gallery'||a==='older'||a==='newer')return showRecords(a==='older'?-1:a==='newer'?1:0);
    if(a==='speed'){status('Hold × · '+control.rate()+' steps/s',1300);return pulse(p,'snap')}
    if(a==='replay'){
      stop(t.open?'Replay is open. Pick a start bar, then enable the controller again.':'Pick a start bar, then enable the controller again.');
      if(!t.open){
        if(enabled(t.launch))t.launch.click();
        else status('Click Bar Replay in the toolbar, then enable the controller again.')
      }
      return
    }
    if(a==='waiting'||t.mode==='waiting')return status('Use Bar Replay to pick a start bar.',1700);
    if(a==='step'||a==='toggle'){
      if(t.mode!=='replay')return;
      if(a==='step'&&t.pause)return status('Press ○ to pause first.',1150);
      const button=a==='step'?t.forward:t.pause||t.play||t.toggle;
      if(!enabled(button))return status('Replay controls are still loading.',1300);
      button.click();
      if(a==='step'){
        stepCount++;pulse(p,'tick');status('Step command '+stepCount,800)
      }else{pulse(p,t.pause?'pause':'play');status(t.toggle?'Sent play/pause command':t.pause?'Sent pause command':'Sent play command',1000)}
      return
    }
    if(a==='previous'||a==='next'){
      if(t.open)return status('Symbol locked during replay.',1300);
      if(t.mode!=='view')return;
      recent=null;key(' ',32,{shiftKey:a==='previous'});status(a==='previous'?'Previous watchlist symbol requested':'Next watchlist symbol requested',1100);return
    }
    if(levels.includes(a)||a==='larger'||a==='smaller'){
      if(t.pause)return status('Press ○ to pause first.',1300);
      if(t.mode!=='view'&&levels.includes(a))return;
      return interval(a)
    }
  }
  function tick(now){
    if(!active)return;
    try{
      if(!document.hasFocus()||document.hidden)return stop('Left chart');
      const inspect=now-lastPoll>=180||!lastPoll;
      if(inspect){
        const reason=guard();if(reason)return stop(reason);
        lastPoll=now;
        layer=tools().mode
      }
      if(alertUntil&&now>=alertUntil)status('');
      if(!live&&now>expires)return stop('Timed out. Enable the controller again.');
      const dt=Math.max(0,Math.min(.045,(now-previousFrame)/1000));previousFrame=now;
      if(binding){
        const {pad:p,reason}=readPad();
        if(!p){
          if(binding.index!==null)return stop(reason);
          status(reason)
        }else{
          if(binding.index===null){
            binding.index=p.index;binding.id=p.id;motor.probe(p)
          }
          if(p.index!==binding.index||p.id!==binding.id)return stop('Controller changed');
          if(switching){
            if(ChartPadInput.down(p,16)||(ChartPadInput.down(p,10)&&ChartPadInput.down(p,11)))return stop('Stopped');
            observedPeriod(now);
            if(active)frame=requestAnimationFrame(tick);
            return
          }
          if(!live){
            if(mouseDown||now<quietUntil){frame=requestAnimationFrame(tick);return}
            const rest=p.axes.every(v=>Math.abs(v)<=.2)&&p.buttons.every(b=>!b.pressed&&b.value<=.13);
            neutral=rest?(neutral??now):null;
            status('Release the sticks, triggers and buttons.');
            if(neutral!==null&&now-neutral>=200){
              live=true;if(!port)listenTouch();end.className='live';nowLabel.hidden=pressure.hidden=home.hidden=false;
              status('Connected · Esc to stop',1500);pulse(p,'snap',.6);updateMode(p)
            }
          }else{
            let t=null;
            const edges=[0,1,2,3,4,5,9,12,13].some(i=>ChartPadInput.down(p,i));
            if(edges&&now-lastOperation>=60){t=tools();layer=t.mode;lastOperation=now}
            const actions=control.step(p,now,layer,!photo.hidden);
            touches(p,now,dt,actions);
            for(const a of actions){
              if(!active||!live)break;
              const reason=guard();if(reason)return stop(reason);if(!live)break;
              if(!t&&['step','toggle','replay','previous','next','larger','smaller',...levels].includes(a)){
                t=tools();
                if(t.mode!==layer){layer=t.mode;break}
              }
              act(a,p,t||{mode:layer},dt)
            }
            if(active&&live&&(inspect||actions.length||p.buttons[6].value||p.buttons[7].value||progress[0]||progress[1]))updateMode(p)
          }
        }
      }
      if(active)frame=requestAnimationFrame(tick)
    }catch{return stop('Input interrupted. Enable the controller again.')}
  }
})();
