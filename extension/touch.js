/* Read-only coordinates. No device writes, raw report retention or automatic pairing.
   Layout reference: Linux drivers/hid/hid-playstation.c, dualsense_input_report. */
(() => {
  'use strict';
  const ids=[0x0ce6,0x0df2];
  function native(pad){
    const values=pad?.touchEvents??pad?.touches;
    if(!values)return [];
    const result=[];
    for(const p of Array.from(values).slice(0,2)){
      const pos=p?.position,x=pos?.x??pos?.[0],y=pos?.y??pos?.[1];
      if(!Number.isFinite(x)||!Number.isFinite(y)||Math.max(Math.abs(x),Math.abs(y))>1)continue;
      result.push({id:p.touchId??result.length,x:(x+1)/2,y:(y+1)/2});
    }
    return result
  }
  function parse(id,d){
    if(!d||typeof d.getUint8!=='function')return null;
    // WebHID removes the report ID. Full Bluetooth input includes one prefix byte.
    const start=id===1&&d.byteLength===63?32:id===49&&d.byteLength===77?33:-1;
    if(start<0)return null;
    const list=[];
    for(const off of [start,start+4]){
      const flag=d.getUint8(off);
      if(flag&128)continue;
      const x=d.getUint8(off+1)|((d.getUint8(off+2)&15)<<8);
      const y=(d.getUint8(off+2)>>4)|(d.getUint8(off+3)<<4);
      if(x>=1920||y>=1080)continue;
      const contact=flag&127;
      if(list.some(p=>p.id===contact))return [];
      list.push({id:contact,x:x/1919,y:y/1079});
    }
    return list;
  }
  function create(){
    const hid=globalThis.navigator?.hid;
    const supported=()=>typeof hid?.requestDevice==='function';
    const listeners=new Set();
    let device=null,last=[],lastAt=0,generation=0,message='',seeking=false,hasNative=false,full=false;
    function emit(data){
      lastAt=performance.now();last=data;
      for(const cb of listeners){try{cb(data)}catch{}}
    }
    function input(e){
      if(!device||e.device!==device)return;
      const points=parse(e.reportId,e.data);
      if(!points){
        if(!full&&e.reportId===1)message='No touch data in these reports. Try a USB data cable.';
        return
      }
      full=true;
      message=points.length?'Touch detected · '+points.length+(points.length===1?' finger':' fingers'):'Connected · Swipe on the touchpad';
      emit(points)
    }
    function close(){
      generation++;seeking=false;
      const former=device;
      device=null;full=false;message='';hasNative=false;
      hid?.removeEventListener?.('disconnect',lost);
      former?.removeEventListener?.('inputreport',input);
      if(former?.opened)void former.close().catch(()=>{});
      emit([])
    }
    function lost(e){if(e.device===device){close();message='Controller disconnected'}}
    async function request(){
      if(!supported()||seeking)return false;
      if(device?.opened)return true;
      const key=++generation;
      seeking=true;message='Select your DualSense controller.';
      try{
        const chosen=await hid.requestDevice({filters:ids.map(productId=>({vendorId:0x054c,productId,usagePage:1,usage:5}))});
        if(key!==generation)return false;
        const next=chosen.find(d=>d.vendorId===0x054c&&ids.includes(d.productId));
        if(!next){message='No DualSense selected.';return false}
        if(!next.opened)await next.open();
        if(key!==generation){if(next.opened&&device!==next)await next.close();return false}
        device=next;
        next.addEventListener('inputreport',input);hid.addEventListener('disconnect',lost);
        message='Connected · Waiting for touch data';
        return true;
      }catch(e){
        if(key===generation)message=e.name==='NotAllowedError'?'Permission denied or canceled.':'Connection failed · '+(e.name||'Try a USB data cable.');
        return false
      }finally{if(key===generation)seeking=false}
    }
    function read(pad){
      const fromPad=native(pad);
      if(fromPad.length){hasNative=true;return fromPad}
      return device?.opened && performance.now()-lastAt<180?last:[];
    }
    const status=()=>message||(hasNative?'Touch data available from the browser.':supported()?'No touch data. You can connect the DualSense touchpad.':'WebHID is unavailable in this browser.');
    return {read,request,close,status,supported,connected:()=>!!device?.opened,subscribe(cb){listeners.add(cb);return ()=>listeners.delete(cb)}}
  }
  // Transform one contact into a cursor location, two into pan/pinch steps.
  function gestures(){
    let ids='',origin=null,last=null,zoom=0,pan=0,next=0;
    function reset(){ids='';origin=last=null;zoom=pan=next=0}
    function step(points,now){
      if(!points.length){reset();return null}
      const pair=[...points].sort((a,b)=>a.id-b.id);
      const key=pair.map(x=>x.id).join(',');
      const [a,b]=pair;
      const x=b?(a.x+b.x)/2:a.x, y=b?(a.y+b.y)/2:a.y;
      const dist=b?Math.hypot(a.x-b.x,(a.y-b.y)*.5625):0;
      if(key!==ids||!last){
        reset();ids=key;origin=last={x,y,dist};return null
      }
      if(!b){
        if(Math.hypot(x-origin.x,y-origin.y)<.008&&last===origin)return null;
        if(Math.hypot(x-last.x,y-last.y)<.0012)return null;
        last={x,y,dist};return {type:'point',x,y}
      }
      zoom+=dist-last.dist;pan+=x-last.x;last={x,y,dist};
      if(now<next)return null;
      if(Math.abs(zoom)>=.047){
        next=now+85;const type=zoom>0?'in':'out';zoom=pan=0;return {type}
      }
      if(Math.abs(pan)>=.024){
        next=now+42;const type=pan>0?'left':'right';zoom=pan=0;return {type}
      }
      return null
    }
    return {step,reset}
  }
  globalThis.ChartPadTouch=Object.freeze({create,parse,native,gestures});
})();
