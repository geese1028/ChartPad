'use strict';
// Simulated extension pages and runtime ports, with no browser or hardware required.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const src = name => readFileSync(require.resolve('../extension/' + name), 'utf8');
const ext = 'abcdefghijabcdefghijabcdefghijab';
const page = 'chrome-extension://' + ext + '/touch.html';
const sender = {id: ext, frameId: 0, tab: {id: 51, windowId: 9},
  url: 'https://www.tradingview.com/chart/test/?symbol=DEMO%3ABETA', origin: 'https://www.tradingview.com'};
const open = {type: 'chartpad-open-touch'};
const bad = [{id: 'wrong'}, {frameId: 1}, {tab: undefined}, {origin: 'null'},
  ...['https://nottradingview.com/chart/', 'https://tradingview.com.fake.org/chart/',
    'https://tradingview.com/markets/', 'http://tradingview.com/chart/', 'broken']
    .map(url => ({url, origin: undefined}))].map(item => ({...sender, ...item}));
const clone = x => JSON.parse(JSON.stringify(x));
const event = () => ({addListener(fn) {this.fire = fn;}});
const flush = () => new Promise(resolve => setImmediate(resolve));

function worker(contexts) {
  const calls = [], click = event(), message = event();
  const runtime = {id:ext, getURL: name => page.replace('touch.html', name), onMessage:message};
  if (contexts) runtime.getContexts = async query => {
    assert.deepEqual(clone(query), {contextTypes:['TAB'], documentUrls:[page], frameIds:[0], incognito:false});
    return contexts;
  };
  const tabs = {
    async create(options) {calls.push(clone(options));},
    async update(id, options) {
      calls.push([id, clone(options)]);
      if (id === 10) throw new Error('closed');
    }
  };
  const windows = {async update(id, opts) {calls.push([id, clone(opts)]);}};
  runInNewContext(src('launch.js'), {chrome:{action:{onClicked:click},runtime,tabs,windows},URL});
  return {calls, click, message};
}

test('worker rejects non-chart and wrong-frame requests, merges repeated openings', async () => {
  const {calls, click, message} = worker([]);
  for (const s of bad) assert.equal(message.fire(open,s,assert.fail),false);
  assert.equal(message.fire({},sender,assert.fail),false);
  await flush();
  assert.deepEqual(calls,[]);
  click.fire(sender.tab);
  const reply = await new Promise(resolve => assert.equal(message.fire(open,sender,resolve),true));
  assert.equal(reply.ok,true);
  assert.deepEqual(calls,[{url:page,active:true,windowId:9}]);
});

test('worker reuses the first surviving extension tab, or opens on older Chrome', async () => {
  const w = worker([{tabId:10,windowId:3},{tabId:11,windowId:4}]);
  w.click.fire(sender.tab);
  await flush();
  assert.deepEqual(w.calls,[[10,{active:true}],[11,{active:true}],[4,{focused:true}]]);
  const legacy = worker();
  legacy.click.fire(sender.tab);
  await flush();
  assert.equal(legacy.calls[0].url,page);
});

function surface() {
  const handler = {};
  return {dataset:{}, textContent:'', addEventListener(k,fn) {handler[k]=fn;},
    removeEventListener(k) {delete handler[k];}, fire(k,e={}) {return handler[k]?.(e);}};
}
function setup(mode = 'normal') {
  const onConnect = event(), window = surface(), device = surface(), hid = surface();
  const els = {}, ui=id => els[id]??=surface();
  const draw = new Proxy({}, {get:() => () => {}});
  Object.assign(ui('pad'), {width:1280,height:640,getContext:()=>draw});
  let now=0, requests=0, nextFrame, accept;
  Object.assign(device, {vendorId:0x054c,productId:0x0ce6,opened:false,
    async open(){this.opened=true;}, async close(){this.opened=false;}});
  hid.requestDevice = async () => {
    requests++;
    if (mode==='cancel') return [];
    if (mode==='pending') return new Promise(resolve=>{accept=()=>resolve([device]);});
    return [device];
  };
  const ctx = {chrome:{runtime:{id:ext,onConnect}},window,URL,document:{getElementById:ui},
    navigator:mode==='unsupported'?{}:{hid},performance:{now:()=>now},
    requestAnimationFrame(fn){nextFrame=fn;return 1;},cancelAnimationFrame(){nextFrame=null;}};
  runInNewContext(src('touch.js'),ctx);
  runInNewContext(src('touch-page.js'),ctx);
  function port(s=sender,name='chartpad-touch-v1'){
    const p={name,sender:s,onDisconnect:event(),out:[],closed:false,
      postMessage(m){this.out.push(clone(m));}, disconnect(){this.closed=true;}};
    onConnect.fire(p);
    return p;
  }
  function report(t,n=1) {
    now=t;
    const data=new DataView(new ArrayBuffer(63));
    data.setUint8(32,n>0?7:128);
    data.setUint8(36,n>1?9:128);
    data.setUint8(37,255);
    device.fire('inputreport',{device,reportId:1,data});
  }
  return {ui,port,device,report,window,hid,requests:()=>requests,accept:()=>accept(),
    click:(trusted=true)=>ui('connect').fire('click',{isTrusted:trusted}),
    paint(t){now=t;nextFrame?.(t);}};
}

test('page contains two local scripts and sends nothing without a trusted confirmation', async () => {
  assert.deepEqual([...src('touch.html').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]),['touch.js','touch-page.js']);
  assert.doesNotMatch(src('touch-page.js'),/navigator\.hid|fetch\(|XMLHttpRequest|localStorage/);
  const s=setup();
  const wrong=s.port(sender,'different');
  assert.equal(wrong.closed,true);
  for(const from of bad)assert.equal(s.port(from).closed,true);
  const p=s.port();
  await s.click(false);
  assert.equal(s.requests(),0);
  s.report(0);
  assert.equal(p.out.length,0);
  for(const mode of ['unsupported','cancel']){
    const q=setup(mode), peer=q.port();
    await q.click();
    q.report(10);
    assert.equal(peer.out.length,0);
    assert.equal(q.ui('disconnect').disabled,true);
    assert.equal(q.ui('connect').disabled,mode==='unsupported');
  }
});

test('HID reports reach live ports without animation frames, capped movement and immediate all-up', async () => {
  const s=setup(), p=s.port();
  assert.equal(s.ui('charts').textContent,'1 chart connected');
  await s.click();
  const q=s.port({...sender,origin:undefined,url:'https://tradingview.com/chart/'});
  assert.equal(s.ui('charts').textContent,'2 charts connected');
  const broken=s.port();broken.postMessage=()=>{throw Error('closed');};
  for(let t=0;t<1000;t++)s.report(t,2);
  assert.ok(p.out.length>=58 && p.out.length<=60);
  assert.deepEqual(p.out,q.out);
  assert.deepEqual(p.out[0],{points:[{id:7,x:0,y:0},{id:9,x:255/1919,y:0}]});
  const n=p.out.length;
  s.report(1000,0);s.report(1001,0);
  assert.equal(p.out.length,n+1);
  assert.deepEqual(p.out.at(-1),{points:[]});
  q.onDisconnect.fire();
  assert.equal(s.ui('charts').textContent,'1 chart connected');
  s.report(1020);
  assert.equal(q.out.length,n+1);
  assert.equal(p.out.at(-1).points.length,1);
  s.paint(1020);
  assert.equal(s.ui('count').textContent,'1 touch');
  s.paint(3500);
  assert.equal(s.ui('count').textContent,'0 touches');
  s.report(3501,0);
  assert.deepEqual(p.out.at(-1),{points:[]});
});

test('manual and physical disconnects release contacts, pagehide closes ports', async () => {
  const s=setup(), p=s.port();
  await s.click();
  s.report(1,2); s.paint(2);
  assert.equal(s.ui('count').textContent,'2 touches');
  s.ui('disconnect').fire('click');
  s.report(24);
  assert.equal(p.out.length,2);
  assert.deepEqual(p.out[1],{points:[]});
  assert.equal(s.device.opened,false);
  await s.click();
  s.report(100);
  s.hid.fire('disconnect',{device:s.device});
  assert.deepEqual(p.out.at(-1),{points:[]});
  s.paint(103);
  assert.equal(s.ui('connect').disabled,false);
  await s.click();
  s.report(160);
  s.window.fire('pagehide');
  assert.equal(p.closed,true);
  assert.equal(s.device.opened,false);
  assert.equal(p.out.length,6);
  assert.deepEqual(p.out.at(-1),{points:[]});
});

test('a picker completion after pagehide cannot start a session', async () => {
  const s=setup('pending'), p=s.port();
  const pending=s.click();
  await s.click();
  assert.equal(s.requests(),1);
  s.window.fire('pagehide');
  s.accept();
  await pending;
  assert.equal(s.device.opened,false);
  assert.equal(p.out.length,0);
});
