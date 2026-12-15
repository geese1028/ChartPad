/* One physical press, one command. Only the guarded advance key repeats. */
(() => {
  'use strict';
  const {down, axis, create:pan}=globalThis.ChartPadInput;
  const speeds=[1,2,4,8];
  const face=['60','W','15','D'], review=['step','toggle','mark','gallery'];
  function create(){
    const motion=pan();
    let previous=[],last=null,advanceAt=0,speed=1,slow=false,held=false,locked=false;
    function reset(){previous=[];last=null;held=false;locked=false;advanceAt=0;motion.reset()}
    function step(p,now,layer='view',gallery=false){
      if(!p||p.mapping!=='standard'||p.connected===false){reset();return []}
      const buttons=Array.from({length:19},(_,i)=>down(p,i));
      const edge=i=>buttons[i]&&!previous[i];
      const mode=gallery?'gallery':layer;
      const changed=last!==null&&mode!==last;
      last=mode;
      if(changed)locked=true;
      if(locked&&!buttons.some(Boolean)&&!p.axes.some(v=>Math.abs(v)>.2)&&p.buttons[6].value<=.13&&p.buttons[7].value<=.13)locked=false;
      const a=[];
      if(edge(16)||buttons[10]&&buttons[11])a.push('stop');
      else if(changed||locked){held=false;motion.reset()}
      else if(gallery){
        if(edge(3)||edge(1))a.push('gallery');
        else if(edge(14)!==edge(15))a.push(edge(14)?'older':'newer');
      } else if(edge(9))a.push('replay');
      else if(edge(17))a.push('reset');
      else {
        if(edge(10)){slow=!slow;a.push('fine')}
        if(edge(11))a.push('center');
        if(edge(18))a.push('vibration');
        if(edge(8))a.push('mark');
        if(edge(12)!==edge(13))a.push(edge(12)?'larger':'smaller');
        if(edge(4)!==edge(5)){
          if(layer==='replay'){speed=Math.max(0,Math.min(3,speed+(edge(5)?1:-1)));a.push('speed')}
          else if(layer==='view')a.push(edge(4)?'previous':'next');
        }
        const only=buttons.slice(0,4).filter(Boolean).length===1;
        if(!buttons[0]||!only||layer!=='replay')held=false;
        if(only&&!a.length){
          const f=buttons.findIndex(Boolean);
          if(edge(f)){
            if(layer==='replay'||layer==='view')a.push((layer==='replay'?review:face)[f]);
            else a.push('waiting');
            if(layer==='replay'&&f===0){held=true;advanceAt=now+Math.max(450,1000/speeds[speed])}
          }else if(held&&now>=advanceAt){
            a.push('step');advanceAt=now+1000/speeds[speed]
          }
        }
        if(!a.length){
          a.push(...motion.step(p,now,slow));
          if(axis(p.axes[2])||axis(p.axes[3]))a.push('cursor')
        }
      }
      previous=buttons;
      return a;
    }
    return {reset,step,slow:()=>slow,rate:()=>speeds[speed]};
  }
  globalThis.ChartPadReplay=Object.freeze({create});
})();
