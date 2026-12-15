(()=>{
'use strict';
const $=id=>document.getElementById(id), clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const ctx=el=>el.getContext('2d'), chart=$('chart'), strip=$('strip'), manual=$('manual'), decode=ChartPadInput.create();
const size=2400,baseVisible=104,baseCenter=2013,mono='ui-monospace, Menlo, monospace';
let seed=728,random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const candles=[];let last=183;
for(let i=0;i<size;i++){
 const noise=(random()+random()+random()-1.5),phase=Math.sin(i/12)*.29+Math.sin(i/5)*.25+Math.sin(i/61)*.20;
 const o=last,c=o+noise*(1.05+Math.cos(i/17)*.23)+phase+(random()<.035? (random()-.5)*4.4:0);
 candles.push({o,c,h:Math.max(o,c)+.1+random()*.77,l:Math.min(o,c)-.1-random()*.77,v:1+random()*.8+Math.abs(o-c)*1.9});last=c;
}
candles.forEach((v,i)=>{let w=candles.slice(Math.max(i-19,0),i+1);v.ma=w.reduce((a,b)=>a+b.c,0)/w.length});
const date=i=>new Date(Date.UTC(2026,10,17,0,i*15)).toISOString().slice(5,16).replace('-','/').replace('T',' ');
const boundMin=Math.min(...candles.map(c=>c.l)),boundMax=Math.max(...candles.map(c=>c.h));
let center=baseCenter, vis=baseVisible, lastAction=0, lastMsg='', stick=0, dragging=null,curPad=null, armed=false, driving=false, readyAt=null, demoAt=0;
let need=true, manualX=0,prevState='', keys=new Set(), pointerKeys=new Map(),lastGlow='';
const allActions=Array.from(document.querySelectorAll('[data-cmd]'));
function limits(){vis=clamp(Math.round(vis),18,460);center=clamp(Math.round(center),Math.floor(vis/2),size-Math.ceil(vis/2));need=true}
function show(msg){lastAction=performance.now();if(msg!==lastMsg){$('action').textContent=msg;lastMsg=msg}}
function apply(action){
 if(action==='left'||action==='right'){let p=center;center+=action==='right'?1:-1;limits();show(p===center?'End of chart':(center<p?'Pan left':'Pan right')+' · '+date(center))}
 else if(action==='in'||action==='out'){let old=vis;vis=action==='in'?vis/1.145:vis*1.145;limits();show(old===vis?'Zoom limit reached':(vis>old?'Zoom out':'Zoom in')+' · '+vis+' bars visible')}
}
function fit(el){
 let r=el.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 let w=r.width,h=r.height;if(!w||!h)return null;
 if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
 const g=ctx(el);g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);return {g,w,h};
}
function paint(){
 let s=fit(chart);if(!s)return;
 const {g,w,h}=s,r=w-67,b=h-29,start=center-Math.floor(vis/2),end=start+vis,dx=(r-9)/vis;
 const rows=candles.slice(start,end),lo=Math.min(...rows.map(c=>Math.min(c.l,c.ma))),hi=Math.max(...rows.map(c=>Math.max(c.h,c.ma))),dv=hi-lo||1;
 const x=i=>9+(i-start+.5)*dx, y=v=>18+(hi-v)/dv*(b*.78-18);
 const line=(x1,y1,x2,y2,color,width=1)=>{g.beginPath();g.strokeStyle=color;g.lineWidth=width;g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()};
 g.font='11px '+mono;g.textBaseline='middle';g.textAlign='left';
 const n=Math.max(3,Math.floor((b*.78)/54));
 for(let j=0;j<=n;j++){const p=lo+j*dv/n,py=y(p);line(0,py,r,py,'#242a35');g.fillStyle='#8998ac';g.fillText(p.toFixed(2),r+8,py)}
 const pitch=Math.max(2,Math.ceil(vis/(r/118)));
 g.textAlign='center';for(let i=start+(pitch-start%pitch)%pitch;i<end;i+=pitch){let px=x(i);line(px,5,px,b,'#222830');if(Math.abs(px-x(center))>108&&px>=48&&px<r-33){g.fillStyle='#8694a8';g.fillText(date(i),px,b+15)}}
 line(0,b,r,b,'#313949');line(r,0,r,b,'#2d3540');
 const maxVol=Math.max(...rows.map(c=>c.v));
 rows.forEach((v,j)=>{
  const px=x(start+j),col=v.c>=v.o?'#47d4b5':'#fa8085';
  const bw=Math.max(1,Math.min(32,dx*.72)),vy=b-4-v.v/maxVol*b*.14;
  line(px,y(v.h),px,y(v.l),col,dx>12?1.5:1);
  g.fillStyle=col;g.fillRect(px-bw/2,Math.min(y(v.o),y(v.c)),bw,Math.max(1.1,Math.abs(y(v.o)-y(v.c))));
  g.globalAlpha=.38;g.fillRect(px-bw/2,vy,bw,b-4-vy);g.globalAlpha=1;
 });
 g.beginPath();g.strokeStyle='#dcb778';g.lineWidth=1.4;
 rows.forEach((v,j)=>{let px=x(start+j);if(j)g.lineTo(px,y(v.ma));else g.moveTo(px,y(v.ma))});g.stroke();
 const v=candles[center],fy=y(v.c),fx=x(center);g.setLineDash([4,5]);line(fx,1,fx,b,'#a9b9d689');line(0,fy,r,fy,'#a9b9d668');g.setLineDash([]);
 g.fillStyle='#bdd0ff';g.fillRect(fx-52,b+2,104,24);g.fillRect(r,fy-10,66,21);
 g.fillStyle='#111c35';g.font='bold 11px '+mono;g.fillText(date(center),fx,b+15);g.fillText(v.c.toFixed(2),r+32,fy+1);
 g.beginPath();g.arc(fx,fy,4,0,Math.PI*2);g.fillStyle='#d1defe';g.fill();
 $('count').textContent=vis+' bars';$('lens').textContent=(baseVisible/vis).toFixed(2)+'×';
 $('ohlc').textContent='O '+v.o.toFixed(2)+'  H '+v.h.toFixed(2)+'  L '+v.l.toFixed(2)+'  C '+v.c.toFixed(2);
 $('first').textContent=date(start).slice(0,5);$('last').textContent=date(end-1).slice(0,5);
 const mini=fit(strip);if(mini){
  const {g:g2,w:sw,h:sh}=mini;g2.beginPath();g2.lineWidth=1;g2.strokeStyle='#67778f';
  candles.forEach(({c},i)=>{g2.lineTo(sw*i/size,3+(boundMax-c)/(boundMax-boundMin)*(sh-6))});g2.stroke();
  let left=sw*start/size,ww=sw*vis/size;g2.fillStyle='#82acff32';g2.fillRect(left,0,ww,sh);g2.strokeStyle='#afc8fb';g2.strokeRect(left,.6,ww,sh-1.2);
 }
 need=false;
}
function hints(s,d,z){
 const sig=[Math.round(s*22),d,Math.round(z*20)].join();if(lastGlow===sig)return;lastGlow=sig;
 $('stickMove').setAttribute('transform','translate('+Math.round(s*22)+' 0)');
 $('rim').setAttribute('stroke',s?'#69edd0':'#adc8ff');
 const symbols={left:d<0,right:d>0,out:z<0,in:z>0,panL:s<0,panR:s>0};
 for(const b of allActions)b.classList.toggle('on',!!symbols[b.dataset.cmd]);
}
function clearDemo(){demoAt=0;$('start').textContent='▶ Play demo';decode.reset()}
function release(){
 keys.clear();pointerKeys.clear();dragging=null;manualX=0;clearDemo();armed=false;readyAt=null;hints(0,0,0);
}
function restore(){release();center=baseCenter;vis=baseVisible;limits();show('View reset')}
const setStatus=(s,on=false)=>{const sig=s+on;if(sig===prevState)return;prevState=sig;$('padStatus').textContent=s;$('status').classList.toggle('live',on)};
function game(now){
 let raw=null,err=false;
 try {raw=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected&&p.mapping==='standard')||null}
 catch{err=true}
 const ident=raw?raw.index+'|'+raw.id:null;
 if(ident!==curPad){curPad=ident;armed=false;readyAt=null;decode.reset()}
 let val=raw?ChartPadInput.read(raw):{x:0,d:0,z:0};
 const focus=document.hasFocus()&&!document.hidden&&!manual.open;
 if(!raw){setStatus(err||!navigator.getGamepads?'Open in Chrome':'Press × on your controller')}
 else {
   if(!focus){armed=false;readyAt=null}
   if(!armed&&focus){
     if(!val.x&&!val.d&&!val.z){if(readyAt===null)readyAt=now;armed=now-readyAt>=190}
     else readyAt=null;
   }
   setStatus(armed?(/dualsense|054c|sony/i.test(raw.id)?'DualSense connected':'Controller connected'):'Release sticks and triggers',armed);
 }
 return armed?raw:null;
}
const fake={connected:true,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
function fakeInput(now,pad){
 let held=new Set([...keys,...pointerKeys.values()]);
 let x=manualX||(.72*(Number(held.has('panR'))-Number(held.has('panL'))));
 let d=Number(held.has('right'))-Number(held.has('left')),z=Number(held.has('in'))-Number(held.has('out'));
 if(demoAt){
  let t=now-demoAt;if(t<1850)x=-.94;else if(t<3100)z=.85;else if(t<4600)x=.65;else if(t<5860)d=t%380<130?1:0;else if(t<7210)z=-.82;else{clearDemo();show('Your turn!')}
 }
 if(!x&&!d&&!z)return pad;
 fake.axes[0]=x;
 for(const [index,value] of [[14,Number(d<0)],[15,Number(d>0)],[6,Math.max(-z,0)],[7,Math.max(0,z)]]){
   fake.buttons[index].value=value;fake.buttons[index].pressed=value>.5;
 }
 return fake;
}
function loop(now){
 const real=game(now);
 if(real&&demoAt){const {x,d,z}=ChartPadInput.read(real);if(x||d||z)clearDemo()}
 const p=fakeInput(now,real);
 if(driving!==(p===fake)){driving=p===fake;decode.reset()}
 for(let op of decode.step(p,now))apply(op);
 let {x,d,z}=ChartPadInput.read(p);hints(x,d,z);
 if(now-lastAction>1700&&!x&&!d&&!z&&!demoAt){let s='Drag the stick or tap a button';if(s!==lastMsg){lastMsg=s;$('action').textContent=s}}
 if(need)paint();requestAnimationFrame(loop)
}
$('start').onclick=()=>{if(demoAt){clearDemo();show('Demo stopped');return}restore();demoAt=performance.now();$('start').textContent='■ Stop demo'};
$('reset').onclick=restore;$('help').onclick=()=>{release();manual.showModal()};$('closeHelp').onclick=()=>manual.close();
for(const el of allActions){
 const cmd=el.dataset.cmd;
 el.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();clearDemo();el.setPointerCapture(e.pointerId);pointerKeys.set(e.pointerId,cmd);loopInput()});
 el.addEventListener('lostpointercapture',e=>{pointerKeys.delete(e.pointerId);decode.reset()});
 if(el.tagName==='BUTTON')el.addEventListener('click',e=>{if(e.detail===0){clearDemo();apply(cmd==='panL'?'left':cmd==='panR'?'right':cmd)}})
}
function loopInput(){const now=performance.now(),pad=fakeInput(now,null);driving=true;for(const op of decode.step(pad,now))apply(op)}
function setStick(e){let r=$('padart').getBoundingClientRect();let unit=Math.min(r.width/460,r.height/265);manualX=clamp((e.clientX-r.left-r.width/2+74*unit)/(39*unit),-1,1)}
const nub=$('stick');nub.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();clearDemo();nub.setPointerCapture(e.pointerId);setStick(e)};
nub.onpointermove=e=>{if(nub.hasPointerCapture(e.pointerId))setStick(e)};nub.onlostpointercapture=()=>{manualX=0;decode.reset()};
const km={arrowleft:'left',arrowright:'right',a:'panL',d:'panR','+':'in','=':'in','-':'out','_':'out'};
window.addEventListener('keydown',e=>{
 if(manual.open||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.key==='Escape'){release();show('Stopped');return}
 if(e.key==='0'){restore();return}
 const cmd=km[e.key.toLowerCase()];if(!cmd)return;
 e.preventDefault();if(e.repeat)return;clearDemo();keys.add(cmd);loopInput();
});
window.addEventListener('keyup',e=>{const cmd=km[e.key.toLowerCase()];if(cmd){keys.delete(cmd);decode.reset()}});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
for(const el of [chart,strip]){
 const motion=e=>{
   if(!dragging||dragging.el!==el||dragging.id!==e.pointerId)return;
   let r=el.getBoundingClientRect();
   center=el===chart?dragging.from-(e.clientX-dragging.x)*vis/(r.width-76):(e.clientX-r.x)/r.width*size;
   limits();show('Center · '+date(center));
 };
 el.onpointerdown=e=>{if(e.button!==0)return;clearDemo();el.setPointerCapture(e.pointerId);dragging={el,id:e.pointerId,x:e.clientX,from:center};motion(e)};
 el.onpointermove=motion;el.onlostpointercapture=()=>{dragging=null};
}
chart.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey)return;e.preventDefault();clearDemo();if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){center+=Math.sign(e.deltaX)*Math.max(1,Math.round(Math.abs(e.deltaX)*vis/800));limits()}else if(e.deltaY)apply(e.deltaY<0?'in':'out')},{passive:false});
window.addEventListener('resize',()=>need=true);requestAnimationFrame(loop)
})();
