'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../extension/interval.js');
const h=ChartPadInterval;
const root=name=>({isConnected:true,getAttribute:()=>name});
const chart=(label,r,parent={})=>({label,canvas:{closest:()=>r,getAttribute:()=>label},parent});
test('Chinese and English units, including non-favorite starting intervals',()=>{
  for(const [title,minutes] of [['1 \u65e5',1440],['15 \u5206\u949f',15],['1 \u5c0f\u65f6',60],['1 \u5468',10080],['6 hours',360],['30 minutes',30],['1 day',1440],['1 week',10080]]){
    const cn='DEMO:ALPHA\uff0c'+title+'\u7684\u56fe\u8868';
    assert.deepEqual(h.parse(cn),{symbol:'DEMO:ALPHA',minutes});
    assert.deepEqual(h.parse('Chart for DEMO:ALPHA, '+title),h.parse(cn));
  }
});
test('new element in the same slot, matching symbol and target duration only',()=>{
  const r=root('\u56fe\u8868 #1'),a=chart('DEMO:ALPHA\uff0c1 \u65e5\u7684\u56fe\u8868',r),b=chart('DEMO:ALPHA\uff0c1 \u5c0f\u65f6\u7684\u56fe\u8868',r);
  const old=h.capture(a);
  assert.equal(h.matches(old,b),true);
  assert.equal(h.wanted(a,'60',true),false);
  assert.equal(h.wanted(b,'60',true),true);
  assert.equal(h.matches(old,chart('DEMO:ALPHA\uff0c1 \u5c0f\u65f6\u7684\u56fe\u8868',root('\u56fe\u8868 #2'))),false);
  assert.equal(h.matches(old,chart('ALT:ALPHA\uff0c1 \u5c0f\u65f6\u7684\u56fe\u8868',r)),false);
  assert.equal(h.matches(old,chart('',r)),false);
  r.isConnected=false;
  assert.equal(h.matches(old,chart(b.label,root('\u56fe\u8868 #1'))),true);
  assert.equal(h.matches(old,chart(b.label,root('\u56fe\u8868 #2'))),false);
});
test('unlabelled canvas may not switch to a different pane',()=>{
  const a=chart('',null),b=chart('',null),c=chart('',null,a.parent);
  assert.equal(h.matches(h.capture(a),b),false);
  assert.equal(h.matches(h.capture(a),c),true);
  assert.equal(h.wanted(c,'D',false),false);
});
test('only interval query parameters may vary inside a transition',()=>{
  const url='https://cn.tradingview.com/chart/A1/?symbol=DEMO%3AALPHA';
  assert.ok(h.sameURL(url,url+'&interval=60'));
  assert.ok(h.sameURL(url+'&resolution=1D',url+'&interval=60'));
  for(const destination of [url.replace('ALPHA','BETA'),url.replace('cn.','www.'),url.replace('A1','B2'),url+'#other',url+'&something=60','invalid']){
    assert.equal(h.sameURL(url,destination),false);
  }
});
