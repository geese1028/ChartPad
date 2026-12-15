'use strict';
// Deterministic input tests only. No browser, chart, or live device required.
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../extension/pad.js');
require('../extension/replay.js');
const input=globalThis.ChartPadInput;
const suite=globalThis.ChartPadReplay;
const close=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<=eps,'expected '+a+' to be within '+eps+' of '+b);
function fixture(count=19){
  const pad={id:'Synthetic standard pad',connected:true,mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:count},()=>({pressed:false,value:0}))};
  const decoder=suite.create();
  const push=(i,v=1)=>{pad.buttons[i]={pressed:v>.55,value:v}};
  function buttons(...indices){
    pad.buttons.forEach((b,i)=>push(i,0));
    indices.forEach(i=>push(i));
  }
  function expect(t,mode,actions=[],gallery=false){
    const actual=decoder.step(pad,t,mode,gallery);
    assert.deepEqual(actual,actions,mode+' @ '+t+'ms with '+pad.buttons.flatMap((b,i)=>b.value?[i]:[])+' expected '+JSON.stringify(actions)+', got '+JSON.stringify(actual));
  }
  return {pad,decoder,push,buttons,expect};
}
for(const [mode,commands] of [
  ['view',['60','W','15','D','previous','next']],
  ['replay',['step','toggle','mark','gallery','speed','speed']],
  ['waiting',['waiting','waiting','waiting','waiting',null,null]]
]){
  for(let i=0;i<commands.length;i++)test(mode+' B'+i+' has a distinct action and edge',()=>{
    const {buttons,expect}=fixture();
    expect(0,mode);
    buttons(i);
    const wanted=commands[i]?[commands[i]]:[];
    expect(16,mode,wanted);
    expect(32,mode);
    if(mode!=='replay'||i!==0)expect(1000,mode);
    buttons();expect(1010,mode);
    buttons(i);expect(1030,mode,wanted);
  });
}
for(const [i,action] of [
  [8,'mark'],[9,'replay'],[10,'fine'],[11,'center'],[12,'larger'],[13,'smaller'],
  [14,'left'],[15,'right'],[16,'stop'],[17,'reset'],[18,'vibration']
]){
  test('common B'+i+' '+action+', no repeats',()=>{
    for(const mode of ['view','replay']){
      const {buttons,expect}=fixture();
      buttons(i);expect(0,mode,[action]);expect(900,mode);
      buttons();expect(1000,mode);
      buttons(i);expect(1200,mode,[action]);
    }
  });
}
test('PS and L3+R3 preempt other commands in every mode',()=>{
  for(const mode of ['view','replay','waiting'])for(const gallery of [false,true]){
    for(const combo of [[16],[10,11]]){
      const {buttons,expect}=fixture();
      buttons(...combo,0,5,9,15);expect(0,mode,['stop'],gallery);
    }
  }
});
test('16-button device can stop without PS and optional buttons',()=>{
  const {expect,buttons}=fixture(16);
  expect(0,'view');buttons(10,11);expect(1,'view',['stop']);
});
test('opposing directions, opposing bumpers, multiple face presses cancel',()=>{
  for(const combo of [[0,1],[0,2,3],[12,13],[14,15],[4,5]]){
    const {buttons,expect}=fixture();
    buttons(...combo);expect(0,'replay');expect(50,'replay');expect(1900,'replay');
  }
});
test('gallery ignores chart controls and uses face / dpad edges only',()=>{
  const {buttons,pad,expect}=fixture();
  pad.axes=[1,0,1,1];
  for(const [t,i,cmd] of [[0,14,'older'],[100,15,'newer'],[200,1,'gallery'],[300,3,'gallery'],[400,0],[500,4],[600,8],[700,17]]){
    buttons(i,6);expect(t,'replay',cmd?[cmd]:[],true);expect(t+40,'replay',[],true);
    buttons();expect(t+60,'replay',[],true);
  }
});
test('held × repeats with delay and exact 1, 2, 4, 8 rates',()=>{
  for(const [clicks,rate] of [[[-1],1],[[],2],[[1],4],[[1,1],8],[[1,1,1],8],[[-1,-1],1]]){
    const {decoder,buttons,expect}=fixture();
    let t=0;
    for(const dir of clicks){
      buttons(dir===1?5:4);expect(t++,'replay',['speed']);
      buttons();expect(t++,'replay');
    }
    assert.equal(decoder.rate(),rate);
    buttons(0);expect(t,'replay',['step']);
    const gap=1000/rate;
    t+=Math.max(450,gap);
    for(let i=0;i<4;i++,t+=gap){
      expect(t-1,'replay');expect(t,'replay',['step']);
    }
    buttons();expect(t,'replay');expect(t+2000,'replay');
  }
});
test('changing speed during a held advance does not retrigger a fresh press',()=>{
  const {decoder,buttons,expect}=fixture();
  buttons(0);expect(0,'replay',['step']);expect(500,'replay',['step']);
  buttons(0,5);expect(510,'replay',['speed']);assert.equal(decoder.rate(),4);
  buttons(0);expect(520,'replay');expect(1000,'replay',['step']);
  expect(1249,'replay');expect(1250,'replay',['step']);
  buttons();expect(1300,'replay');expect(1600,'replay');
});
test('waiting and gallery transitions never reinterpret a held face button',()=>{
  for(let i=0;i<4;i++){
    const {expect,buttons}=fixture();
    buttons(i);expect(0,'view',[[ '60','W','15','D' ][i]]);
    expect(20,'waiting');expect(35,'waiting');expect(120,'replay');expect(1600,'replay');
    expect(1700,'replay',[],true);expect(2400,'replay',[],true);
    expect(2500,'replay');expect(3100,'replay');expect(3210,'view');expect(3310,'view');
    buttons();expect(3400,'view');buttons(i);expect(3500,'view',[[ '60','W','15','D' ][i]]);
  }
});
test('changing layer cancels a held advance timer',()=>{
  const {buttons,expect}=fixture();
  buttons(0);expect(0,'replay',['step']);expect(520,'replay',['step']);
  expect(550,'waiting');expect(800,'replay');expect(2300,'replay');
  buttons();expect(2400,'replay');buttons(0);expect(2500,'replay',['step']);
});
test('held dpad cannot move chart a second time after layer transition',()=>{
  for(const [i,cmd] of [[14,'left'],[15,'right']]){
    const {expect,buttons}=fixture();
    buttons(i);expect(0,'view',[cmd]);expect(16,'replay');expect(32,'replay');expect(80,'replay');
    buttons();expect(96,'replay');buttons(i);expect(112,'replay',[cmd]);
  }
});
test('closing gallery with dpad down does not pan the underlying chart',()=>{
  const {buttons,expect}=fixture();
  buttons(14);expect(0,'replay',['older'],true);
  buttons(14,1);expect(16,'replay',['gallery'],true);
  buttons(14);expect(32,'replay');expect(48,'replay');expect(96,'replay');
  buttons();expect(112,'replay');buttons(14);expect(128,'replay',['left']);
});
test('held trigger cannot produce a second immediate step during a mode switch',()=>{
  const {buttons,expect}=fixture();
  buttons(6);expect(0,'view',['out']);expect(16,'replay');expect(32,'replay');
  buttons();expect(48,'replay');buttons(6);expect(64,'replay',['out']);
});
test('analog pressure below digital threshold still locks a layer change until neutral',()=>{
  const {push,expect}=fixture();
  push(7,.21);expect(0,'view',['in']);
  expect(16,'waiting');expect(32,'replay');expect(500,'replay');
  push(7,.13);expect(520,'replay');
  push(7,.21);expect(540,'replay',['in']);
});
test('right stick must re-center before driving the next layer',()=>{
  const {pad,expect}=fixture();
  pad.axes[3]=.33;expect(0,'view',['cursor']);
  expect(30,'replay');expect(90,'replay');
  pad.axes[3]=.20;expect(100,'replay');
  pad.axes[3]=.30;expect(120,'replay',['cursor']);
});
test('emergency stop beats the neutral lock during a layer change',()=>{
  for(const combo of [[16],[10,11]]){
    const {pad,buttons,expect}=fixture();
    pad.axes[0]=1;expect(0,'view',['right']);
    expect(10,'waiting');buttons(...combo);expect(20,'waiting',['stop']);
  }
});
test('disconnection and nonstandard mapping cancel timers, neutral reconnect is quiet',()=>{
  for(const reason of ['unplugged','absent','unknown']){
    const {pad,decoder,buttons,expect}=fixture();
    buttons(0);expect(0,'replay',['step']);expect(500,'replay',['step']);
    if(reason==='unplugged')pad.connected=false;
    if(reason==='unknown')pad.mapping='';
    assert.deepEqual(decoder.step(reason==='absent'?null:pad,1100,'replay'),[]);
    assert.deepEqual(input.read(reason==='absent'?null:pad),{x:0,d:0,z:0});
    pad.connected=true;pad.mapping='standard';buttons();
    expect(1200,'replay');expect(5000,'replay');
    buttons(0);expect(5050,'replay',['step']);
  }
});
test('left/right stick deadzones, right cursor and re-centering',()=>{
  const {pad,expect,buttons}=fixture();
  pad.axes=[.2,1,-.2,.2];expect(0,'view');
  pad.axes[2]=.21;expect(10,'view',['cursor']);
  pad.axes[2]=0;pad.axes[3]=-.4;expect(20,'view',['cursor']);
  pad.axes[0]=-.6;expect(30,'view',['left','cursor']);
  buttons(11);expect(40,'view',['center']);
  buttons();pad.axes.fill(0);expect(50,'view');expect(950,'view');
  pad.axes[0]=1;expect(960,'view',['right']);
  pad.axes[0]=-1;expect(961,'view',['left']);
  pad.axes[0]=0;expect(962,'view');pad.axes[0]=-1;expect(963,'view',['left']);
});
test('L3 toggles fine mode, full travel is slower, D-pad overrides stick',()=>{
  const {pad,decoder,expect,buttons}=fixture();
  buttons(10);expect(0,'view',['fine']);assert.ok(decoder.slow());
  buttons();pad.axes[0]=1;expect(1,'view',['right']);expect(125,'view');expect(126,'view',['right']);
  buttons(14);expect(130,'view',['left']);expect(1100,'view');
  pad.axes[0]=0;buttons();expect(1200,'view');
  buttons(10);expect(1300,'view',['fine']);assert.equal(decoder.slow(),false);
  buttons();pad.axes[0]=1;expect(1310,'view',['right']);expect(1332,'view',['right']);
});
test('linear throttle, threshold and saturation',()=>{
  for(const val of [-2,0,.1,.13,NaN,undefined])assert.equal(input.zoomRate(val),0);
  for(let n=1;n<=10;n++)close(input.zoomRate(.13+.087*n),1+1.1*n);
  close(input.zoomRate(1.5),12);
});
test('both triggers lock, first repeat at 280 ms, no post-release drift',()=>{
  const {pad,push,expect}=fixture();
  push(6,.13);expect(0,'view');
  push(6,.2);expect(20,'view',['out']);expect(299,'view');expect(300,'view',['out']);
  push(7,.8);assert.equal(input.read(pad).z,0);expect(301,'view');expect(1200,'view');
  push(6,0);expect(1201,'view',['in']);
  push(7,0);expect(1202,'view');expect(2200,'view');
});
test('continuous zoom rate tracks pressure across refresh rates and directions',()=>{
  for(const hz of [30,60,120,144])for(const btn of [6,7])for(const val of [.14,.33,.62,1]){
    const {pad,push}=fixture();const motion=input.create();
    push(btn,val);
    let count=0;
    for(let k=0;k<hz*5;k++){
      const moves=motion.step(pad,k*1000/hz);
      assert.ok(moves.length<=1);
      if(moves.length){assert.equal(moves[0],btn===6?'out':'in');count++}
    }
    close(count,2+(5-.280)*input.zoomRate(val),1.1);
  }
});
test('increasing pressure while held accelerates without catch-up bursts',()=>{
  const {pad,push}=fixture();const motion=input.create();
  const counts=[0,0];
  for(let t=0;t<4000;t+=5){
    push(7,t<2000?.2:1);
    counts[+(t>=2000)]+=motion.step(pad,t).length;
  }
  assert.ok(counts[0]<8&&counts[1]>=23,counts.join('/'));
  assert.ok(motion.step(pad,50000).length<=1);
  assert.deepEqual(motion.step(null,50001),[]);
  push(7,0);assert.deepEqual(motion.step(pad,50002),[]);
  push(7,.4);assert.deepEqual(motion.step(pad,50003),['in']);
});
