const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html','utf8');
const src = html.slice(html.indexOf('function setupSheetBalances()'),html.indexOf('        setupSheetBalances();'));
for(const origin of ['https://qualykho2026.web.app','https://dtnguyen1316.github.io']){
  test('Read balances once on entry and reject stale data on '+origin,()=>{
    assert.doesNotMatch(src,/setInterval|localStorage|sessionStorage|indexedDB/);
    const events={},ids={},frames=[];
    const el=()=>({children:[],append(...a){this.children.push(...a)},remove(){},classList:{remove(){},toggle(){}}});
    const grid=el();
    const win={addEventListener:(k,v)=>events[k]=v,removeEventListener:k=>delete events[k]};
    const doc={createElement:el,getElementById:k=>ids[k]??=el(),querySelector:()=>grid,body:{append:f=>frames.push(new URL(f.src))}};
    new Function('window','location','document','crypto',src+';setupSheetBalances()')(win,{origin},doc,require('node:crypto').webcrypto);
    const read=()=>grid.children.map(c=>c.children[1].textContent);
    function send(i,host='https://test-script.googleusercontent.com'){
      events.message({origin:host,data:{type:'kho-f5',nonce:frames[i].searchParams.get('nonce'),amounts:[1,2,-5,0,null]}});
    }
    assert.equal(frames.length,1);
    assert.equal(frames[0].searchParams.get('site'),origin);
    assert.equal(frames[0].hostname,'script.google.com');
    send(0,'https://example.org');
    assert(read().every(v=>v==='—'));
    send(0);
    assert(read()[2].includes('-5'));
    assert(read()[3].includes('0'));
    assert.equal(read()[4],'—');
    assert(!events.message);
    events.pageshow({persisted:false});
    assert.equal(frames.length,1);
    events.pagehide();
    assert(read().every(v=>v==='—'));
    events.pageshow({persisted:true});
    assert.equal(frames.length,2);
    send(0);
    assert(read().every(v=>v==='—'));
    send(1);
    assert(!events.message);
    ids['balance-disconnect'].onclick();
    assert(read().every(v=>v==='—'));
  });
}
