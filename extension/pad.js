/* Standard gamepad axes. Trigger autorepeat integrates the analog pressure over time. */
(() => {
  'use strict';
  const down = (pad, i) => !!pad.buttons[i]?.pressed || pad.buttons[i]?.value > .55;
  const trigger = (pad, i) => Math.min(1,Math.max(0,Number(pad.buttons[i]?.value ?? +!!pad.buttons[i]?.pressed)||0));
  const zoomRate = value => value > .13 ? 1 + 11 * (Math.min(1,value) - .13) / .87 : 0;
  const valid = p => p && p.connected !== false && p.mapping === 'standard';
  const axis = v => Math.sign(v) * Math.max(0,Math.min(1,(Math.abs(v)-.2)/.8)) || 0;
  function read(pad) {
    if (!valid(pad)) return {x:0,d:0,z:0};
    const a=trigger(pad,6), b=trigger(pad,7);
    return {x:axis(pad.axes[0]), d:+down(pad,15)-+down(pad,14),
      z: a>.13 && b>.13 ? 0 : b>.13 ? b : a>.13 ? -a : 0};
  }
  function create(){
    let lastD,xDir,zDir,xAt,zAt,phase,prev;
    function reset(){lastD=xDir=zDir=xAt=zAt=phase=0;prev=null}
    reset();
    function step(pad,now,fine=false) {
      const actions=[];
      if(!valid(pad)){reset();return actions}
      const {x,d,z}=read(pad);
      const dir=Math.sign(x), zoom=Math.sign(z);
      if(down(pad,14)||down(pad,15)){
        if(d && d!==lastD)actions.push(d===1?'right':'left');
        xDir=0;
      } else {
        if(dir && (dir!==xDir || now>=xAt)){
          actions.push(dir===1?'right':'left');
          const gap=1000/(fine ? 1+7*x*x : 3+46*x*x);
          xAt=dir===xDir?Math.max(now+1,xAt+gap):now+gap;
        }
        xDir=dir;
      }
      lastD=d;
      if(zoom!==zDir){
        if(zoom)actions.push(zoom===1?'in':'out');
        zAt=now+280;phase=1;
      } else if(zoom && now>=zAt){
        phase+=Math.min(80,Math.max(0,now-Math.max(zAt,prev??now))) * zoomRate(Math.abs(z))/1000;
        if(phase>=1){actions.push(zoom===1?'in':'out');phase-=1}
      }
      prev=now; zDir=zoom;
      return actions;
    }
    return {reset,step};
  }
  globalThis.ChartPadInput=Object.freeze({create,read,down,axis,zoomRate});
})();
