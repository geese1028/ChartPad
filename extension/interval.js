/* Normalize the public chart title without treating the period as the symbol. */
(() => {
  'use strict';
  const minutes = new Map();
  for(const [n,names] of [
    [1/60,'second seconds 秒'],[1,'minute minutes 分钟 分鐘 分'],
    [60,'hour hours 小时 小時'],[1440,'day days 日 天'],
    [10080,'week weeks 周 週'],[43200,'month months 月']
  ])for(const unit of names.split(' ')) minutes.set(unit,n);

  function parse(label){
    const text=String(label||'').normalize('NFKC').replace(/^Chart for\s+/i,'')
      .replace(/\s*的[图圖]表$/,'').trim();
    const m=text.match(/^(.+),\s*(\d+)\s*([^\d\s,]+)$/);
    const scale=m&&minutes.get(m[3].toLowerCase());
    if(!scale)return {symbol:text,minutes:null};
    return {symbol:m[1].trim(),minutes:Number(m[2])*scale}
  }
  function sameURL(before,after){
    if(before===after)return true;
    try{
      const a=new URL(before),b=new URL(after);
      for(const u of [a,b])for(const k of ['interval','resolution'])u.searchParams.delete(k);
      return a.href===b.href
    }catch{return false}
  }
  function region(c){
    const scope=c.closest('[role="region"][aria-label]');
    if(!scope||scope===c)return null;
    return scope
  }
  function capture(pick){
    const root=region(pick.canvas);
    return {
      canvas:pick.canvas,parent:pick.parent,root,
      rootName:root?.getAttribute('aria-label')||'',
      ...parse(pick.canvas.getAttribute('aria-label')||pick.label)
    }
  }
  // Do not follow a different chart slot or a lookalike from a different exchange.
  function matches(before,pick){
    const root=region(pick.canvas);
    if(before.root?.isConnected&&root!==before.root)return false;
    if(before.rootName&&root?.getAttribute('aria-label')!==before.rootName)return false;
    const after=parse(pick.label);
    if(!before.symbol)return !after.symbol&&before.parent===pick.parent;
    return before.symbol===after.symbol
  }
  function wanted(pick,key,selected){
    const mins=parse(pick.label).minutes;
    if(mins===null)return selected;
    return mins===({'15':15,'60':60,D:1440,W:10080})[key]
  }
  globalThis.ChartPadInterval=Object.freeze({parse,sameURL,capture,matches,wanted});
})();
