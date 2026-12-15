'use strict';
// Synthetic Gamepad and WebHID fixtures only. No real browser or hardware.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const src = readFileSync(require.resolve('../extension/touch.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const next = () => new Promise(resolve => setImmediate(resolve));

class Events {
  listeners = new Map();
  addEventListener(type, cb) {
    if (!this.listeners.has(type)) this.listeners.set(type,new Set());
    this.listeners.get(type).add(cb);
  }
  removeEventListener(type, cb) { this.listeners.get(type)?.delete(cb); }
  send(type, detail) { for (const cb of this.listeners.get(type) || []) cb(detail); }
  count(type) { return this.listeners.get(type)?.size || 0; }
}

function fixture(withHID = true) {
  const hid = new Events(), requests = [], writes = [];
  const device = Object.assign(new Events(), {
    vendorId: 0x054c, productId: 0x0ce6, productName: 'PRIVATE-DEVICE',
    opened: false, opens: 0, closes: 0,
    collections: [{usagePage:1, usage:5}],
    async open() { this.opens++; this.opened = true; },
    async close() { this.closes++; this.opened = false; },
    async sendReport() { writes.push('sendReport'); },
    async sendFeatureReport() { writes.push('sendFeatureReport'); },
    async receiveFeatureReport() { writes.push('receiveFeatureReport'); },
    async forget() { writes.push('forget'); }
  });
  hid.getDevices = async () => { writes.push('getDevices'); return [device]; };
  hid.requestDevice = async opts => { requests.push(plain(opts)); return [device]; };
  let now = 10;
  const ctx = {navigator: withHID ? {hid} : {}, performance:{now:()=>now}};
  runInNewContext(src,ctx);
  const api = ctx.ChartPadTouch;
  const report = (reportId, data, source = device) =>
    device.send('inputreport',{device:source,reportId,data});
  return {api, t:api.create(), hid, device, report, requests, writes, advance:ms=>now+=ms};
}

// Literal HID payloads, with report IDs already stripped. The nonzero DataView
// offset and unrelated bytes before and after each contact catch buffer misreads.
function payload(bt, one = [23,0x67,0x15,0x32], two = [89,0x7f,0x77,0x43]) {
  const length = bt ? 77 : 63;
  const bytes = new Uint8Array(length + 12).fill(0xab);
  const data = new DataView(bytes.buffer,7,length);
  const offset = bt ? 33 : 32;
  [...one,...two].forEach((v,i) => data.setUint8(offset+i,v));
  return data;
}
const up = [0x80,0,0,0], origin = [0,0,0,0], corner = [127,0x7f,0x77,0x43];
const decoded = [{id:23,x:1383/1919,y:801/1079},{id:89,x:1,y:1}];

test('USB report 1 and Bluetooth 0x31 decode two contacts at payload offsets 32 and 33', () => {
  const {api} = fixture();
  for (const bt of [false,true]) {
    const id = bt ? 49 : 1;
    assert.deepEqual(plain(api.parse(id,payload(bt))), decoded);
    assert.deepEqual(plain(api.parse(id,payload(bt,origin,corner))),
      [{id:0,x:0,y:0},{id:127,x:1,y:1}]);
    assert.deepEqual(plain(api.parse(id,payload(bt,up,corner))), [{id:127,x:1,y:1}]);
    assert.deepEqual(plain(api.parse(id,payload(bt,origin,up))), [{id:0,x:0,y:0}]);
    assert.equal(api.parse(id,payload(bt,up,up)).length,0);
    assert.equal(api.parse(id,payload(bt,corner,corner)).length,0);
    assert.equal(api.parse(id,payload(bt,[7,0x80,7,0],[8,0,0x80,0x43])).length,0);
  }
});

test('wrong ID, malformed length and short packets never decode as touches', () => {
  const {api} = fixture();
  for (const length of [0,9,31,32,33,38,39,40,41,62,63,64,76,77,78]) {
    const data = new DataView(new ArrayBuffer(length));
    if (length!==63) assert.equal(api.parse(1,data),null);
    if (length!==77) assert.equal(api.parse(49,data),null);
    assert.equal(api.parse(50,data),null);
  }
  assert.equal(api.parse(1,null),null);
  assert.equal(api.parse(1,new Uint8Array(63)),null);
});

test('native x/y and typed arrays scale to unit coordinates and do not request HID', async () => {
  const {t,api,requests} = fixture(false);
  assert.equal(t.supported(),false);
  assert.equal(await t.request(),false);
  const a = {position:{x:-1,y:1},touchId:12,pressure:65};
  const b = {position:new Float32Array([0,-.5]),touchId:8,surfaceId:123};
  assert.deepEqual(plain(t.read({touchEvents:[a,b,a]})),[{id:12,x:0,y:1},{id:8,x:.5,y:.25}]);
  assert.deepEqual(plain(api.native({touches:[b]})),[{id:8,x:.5,y:.25}]);
  assert.equal(api.native({touchEvents:[{position:[2,0]},{position:[NaN,1]}]}).length,0);
  assert.equal(t.read(null).length,0);
  assert.equal(requests.length,0);
});

test('request is explicit, limited to Sony DualSense / Edge gamepads, and read-only', async () => {
  for (const id of [0x0ce6,0x0df2]) {
    const {t,device,requests,writes,hid} = fixture();
    device.productId = id;
    assert.equal(t.supported(),true);
    assert.equal(t.connected(),false);
    assert.equal(t.read(null).length,0);
    assert.equal(requests.length,0);
    assert.equal(await t.request(),true);
    assert.equal(t.connected(),true);
    assert.deepEqual(requests,[{filters:[
      {vendorId:0x054c,productId:0x0ce6,usagePage:1,usage:5},
      {vendorId:0x054c,productId:0x0df2,usagePage:1,usage:5}
    ]}]);
    assert.equal(await t.request(),true);
    assert.equal(requests.length,1);
    assert.equal(device.opens,1);
    assert.equal(device.count('inputreport'),1);
    assert.equal(hid.count('disconnect'),1);
    t.close(); t.close();
    assert.equal(t.connected(),false);
    assert.equal(device.closes,1);
    assert.equal(device.count('inputreport'),0);
    assert.equal(hid.count('disconnect'),0);
    assert.deepEqual(writes,[]);
  }
});

test('cancel, denied, open failure, non-Sony and non-DualSense never attach or retain data', async () => {
  for (const mode of ['cancel','denied','open-error','vendor','product']) {
    const {t,device,hid,writes} = fixture();
    if (mode==='cancel') hid.requestDevice = async () => [];
    if (mode==='denied') hid.requestDevice = async () => { throw new DOMException('private','NotAllowedError'); };
    if (mode==='open-error') device.open = async () => { throw Error('private'); };
    if (mode==='vendor') device.vendorId = 1;
    if (mode==='product') device.productId = 0x09cc;
    assert.equal(await t.request(),false);
    assert.equal(t.connected(),false);
    assert.equal(device.count('inputreport'),0);
    assert.equal(hid.count('disconnect'),0);
    assert.equal(device.opened,false);
    assert.equal(device.opens,0);
    assert.doesNotMatch(t.status(),/private/i);
    assert.equal(t.read(null).length,0);
    assert.deepEqual(writes,[]);
  }
});

test('cancel in-flight picker or open; no late registration or duplicate selection', async () => {
  for (const phase of ['choose','open']) {
    const {t,device,hid} = fixture();
    let finish;
    if (phase==='choose') hid.requestDevice = () => new Promise(resolve=>{finish=()=>resolve([device]);});
    else device.open = () => new Promise(resolve=>{finish=()=>{device.opened=true;resolve();};});
    const pending=t.request();
    await next();
    assert.equal(await t.request(),false);
    t.close();
    finish();
    assert.equal(await pending,false);
    assert.equal(device.opened,false);
    assert.equal(device.closes,phase==='open'?1:0);
    assert.equal(device.count('inputreport'),0);
    assert.equal(hid.count('disconnect'),0);
  }
});

test('old open completion cannot close a newer successful connection to the same device',async () => {
  const {t,device,hid} = fixture();
  let finish;
  const original=device.open;
  device.open=() => new Promise(resolve=>{ finish=()=>{device.opened=true;resolve();}; });
  const stale=t.request();
  await next();
  t.close();
  device.open=original;
  assert.equal(await t.request(),true);
  finish();
  assert.equal(await stale,false);
  assert.equal(device.opened,true);
  assert.equal(device.count('inputreport'),1);
  assert.equal(hid.count('disconnect'),1);
  t.close();
});

test('no raw report, identity or extra fields escape; ignore unrelated sources, expire at 180ms',async () => {
  const {t,device,hid,report,writes,advance} = fixture();
  const updates=[];
  t.subscribe(()=>{throw Error('faulty observer');});
  const unsubscribe=t.subscribe((...args)=>updates.push(args));
  assert.equal(await t.request(),true);
  report(1,payload(false),{});
  report(1,new DataView(new ArrayBuffer(9)));
  assert.equal(updates.length,0);
  assert.equal(t.read(null).length,0);
  const data=payload(true);
  report(49,data);
  assert.equal(updates.length,1);
  assert.equal(updates[0].length,1);
  assert.deepEqual(plain(updates[0][0]),decoded);
  for (const point of updates[0][0]) {
    assert.deepEqual(Reflect.ownKeys(point).sort(),['id','x','y']);
    assert.ok(Object.values(point).every(Number.isFinite));
  }
  assert.doesNotMatch(t.status(),/PRIVATE-DEVICE/);
  new Uint8Array(data.buffer).fill(0);
  assert.deepEqual(plain(t.read(null)),decoded);
  assert.deepEqual(plain(t.read({touchEvents:[{position:{x:0,y:0},touchId:17}]})),[{id:17,x:.5,y:.5}]);
  advance(179);
  assert.equal(t.read(null).length,2);
  advance(1);
  assert.equal(t.read(null).length,0);
  report(1,payload(false));
  report(1,payload(false,up,up));
  assert.equal(t.read(null).length,0);
  assert.equal(updates.at(-1)[0].length,0);
  report(49,payload(true));
  hid.send('disconnect',{device:{}});
  assert.equal(t.read(null).length,2);
  hid.send('disconnect',{device});
  const n=updates.length;
  assert.equal(updates.at(-1)[0].length,0);
  assert.equal(t.read(null).length,0);
  report(49,payload(true));
  assert.equal(updates.length,n);
  assert.equal(await t.request(),true);
  unsubscribe();
  report(1,payload(false));
  assert.equal(updates.length,n);
  t.close();
  assert.equal(t.read(null).length,0);
  assert.equal(t.connected(),false);
  report(1,payload(false));
  assert.equal(t.read(null).length,0);
  assert.deepEqual(writes,[]);
});

test('one finger ignores first touch and jitter; switch/release/reset cannot jump the cursor', () => {
  const {api}=fixture(), g=api.gestures();
  const point=(x,y=.4,id=2)=>[{id,x,y}];
  assert.equal(g.step(point(.5),0),null);
  assert.equal(g.step(point(.505),10),null);
  assert.deepEqual(plain(g.step(point(.55,.8),20)),{type:'point',x:.55,y:.8});
  assert.equal(g.step(point(.5504,.8),30),null);
  assert.equal(g.step(point(.21,.3,9),40),null);
  assert.equal(g.step([],50),null);
  assert.equal(g.step(point(.9),60),null);
  g.reset();
  assert.equal(g.step(point(.3),70),null);
});

test('two-finger pinch/spread and pan debounce, reorder, release and contact changes', () => {
  const {api}=fixture(), g=api.gestures();
  const pair=(a,b)=>[{id:4,x:a,y:.4},{id:7,x:b,y:.4}];
  assert.equal(g.step(pair(.4,.6),0),null);
  assert.equal(g.step(pair(.39,.61).reverse(),10),null);
  assert.equal(g.step(pair(.35,.65),20).type,'in');
  assert.equal(g.step(pair(.4,.6),25),null);
  assert.equal(g.step(pair(.4,.6),105).type,'out');
  assert.equal(g.step(pair(.45,.65),120),null);
  assert.equal(g.step(pair(.45,.65),190).type,'left');
  assert.equal(g.step(pair(.35,.55),240).type,'right');
  assert.equal(g.step([pair(.05,.99)[0]],250),null);
  assert.equal(g.step(pair(.1,.9),260),null);
  assert.equal(g.step([],270),null);
  assert.equal(g.step(pair(.4,.6),280),null);
  assert.equal(g.step([{id:4,x:.4,y:.2},{id:7,x:.6,y:.8}],300).type,'in');
});
