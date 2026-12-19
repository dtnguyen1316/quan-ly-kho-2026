const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const html = fs.readFileSync('index.html','utf8');
const src = 'const filePreview=false;'+html.slice(html.indexOf('let productsReceived = false'),html.indexOf('let sheetBalancesStarted='));
for(const origin of ['https://qualykho2026.web.app','https://dtnguyen1316.github.io']){
  test('Read balances once on entry and reject stale data on '+origin,async()=>{
    assert.doesNotMatch(src,/setInterval|localStorage|sessionStorage|indexedDB/);
    const events={},ids={},frames=[];
    const el=()=>({children:[],append(...a){this.children.push(...a)},remove(){},classList:{remove(){},toggle(){}}});
    const grid=el();
    const win={addEventListener:(k,v)=>events[k]=v,removeEventListener:k=>delete events[k]};
    const doc={createElement:el,getElementById:k=>ids[k]??=el(),querySelector:()=>grid,body:{append:f=>frames.push(new URL(f.src))}};
    let timeout,logins=0,reads=0,expired=false;
    const sdk={
      GoogleAuthProvider:class {addScope(){} static credentialFromResult(){return {accessToken:'sample'}}},
      initializeAuth:()=>({}),signInWithPopup:async()=>{logins++},signOut:async()=>{}
    };
    const fetch=async(url,options)=>{
      reads++;
      assert.equal(options.headers.Authorization,'Bearer sample');
      assert.equal(url.searchParams.getAll('ranges').length,7);
      assert.equal(url.searchParams.getAll('ranges').slice(0,2).join(','),"'HĐ MẸ OANH'!F5,'VẢI HOA'!F5");
      if(expired)return {status:401,ok:false};
      return {ok:true,json:async()=>({valueRanges:[250,100,1,2,3,4,5].map(v=>({values:[[v]]}))})};
    };
    new Function('window','location','document','crypto','setTimeout','clearTimeout','authSdk','initializeApp','firebaseConfig','fetch',src+';setupSheetBalances()')(
      win,{origin},doc,require('node:crypto').webcrypto,fn=>timeout=fn,()=>{timeout=null},sdk,()=>({}),{},fetch);
    const read=()=>grid.children.map(c=>c.children[1].textContent);
    function send(i,host='https://test-script.googleusercontent.com'){
      events.message({origin:host,data:{type:'kho-f5',nonce:frames[i].searchParams.get('nonce'),amounts:i===4?[250,100,1,2,-5,0,3]:i===1?[100,1,2,-5,0,3]:[1,2,-5,0,null]}});
    }
    assert.equal(frames.length,1);
    assert.equal(frames[0].searchParams.get('includeHdMeOanh'),'1');
    assert.equal(frames[0].searchParams.get('site'),origin);
    assert.equal(frames[0].hostname,'script.google.com');
    send(0,'https://example.org');
    assert(read().every(v=>v==='—'));
    send(0);
    assert.equal(read()[0],'—');
    assert.equal(ids['balance-connect'].hidden,false);
    assert(read()[4].includes('-5'));
    assert(read()[5].includes('0'));
    assert.equal(read()[6],'—');
    assert(!events.message);
    events.pageshow({persisted:false});
    assert.equal(frames.length,1);
    assert.equal(ids['cr-hoadon-diff-value'].textContent,'Thiếu số dư Sheets');
    events.pagehide();
    assert.equal(ids['cr-hoadon-diff-value'].textContent,'—');
    assert(read().every(v=>v==='—'));
    events.pageshow({persisted:true});
    assert.equal(frames.length,2);
    send(0);
    assert(read().every(v=>v==='—'));
    send(1);
    assert.equal(read()[0],'—');
    assert(read()[1].includes('100'));
    assert(!events.message);
    ids['balance-disconnect'].onclick();
    assert(read().every(v=>v==='—'));
    const retry=ids['balance-retry'],connect=ids['balance-connect'];
    assert.equal(retry.hidden,false);
    retry.onclick();
    timeout();
    assert.equal(connect.hidden,true);
    assert.equal(frames.length,4);
    send(2);
    assert(read().every(v=>v==='—'));
    timeout();
    assert.equal(connect.hidden,false);
    assert.equal(logins,0);
    events.online();
    send(4);
    assert(read()[0].includes('250') && read()[1].includes('100'));
    assert.equal(connect.hidden,true);
    retry.onclick();
    timeout(); timeout();
    await connect.onclick();
    await retry.onclick();
    assert.equal(logins,1);
    assert.equal(reads,2);
    assert(read()[6].includes('5'));
    assert(read()[0].includes('250') && read()[1].includes('100'));
    expired=true;
    await retry.onclick();
    assert.equal(logins,1);
    assert(read().every(v=>v==='—'));
    send(frames.length-1);
    assert(read()[4].includes('-5'));
    ids['balance-disconnect'].onclick();
    events.pagehide();
    events.pageshow({persisted:true});
    assert(!events.message);
    assert.equal(retry.hidden,false);
  });
}

test('Include all seven signed balances once and wait for missing values',()=>{
  const el={},win={__hoadon2026Inventory:{value:200}};
  const set=new Function('window','document','formatVND',src+';productsReceived=customersReceived=true;window.updateCombinedTotal(1000,30);return setSheetSum;')(win,{getElementById:()=>el},n=>n);
  set(250+100+1+2-5+0+3);
  assert.equal(el.textContent,1181);
  set(null,'missing');
  assert.equal(el.textContent,'missing');
});
