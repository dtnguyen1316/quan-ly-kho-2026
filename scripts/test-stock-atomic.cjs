const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('index.html','utf8');
const section = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));

function fixture(receiptOnly=false, prices=[]) {
  const initial = { products: [{id:'p',stock:10},{id:'f',stock:5}], history:[], other:{keep:42} };
  if(prices.length) initial.products[0].importPrice=prices[0];
  const window = { ...structuredClone(initial), historyData:[], cloudConnected:true,showToast(){} };
  const calls = [];
  const run = async (path, update, opts) => {
    calls.push(path);
    assert.equal(opts.applyLocally,false);
    assert.equal(window.listening,true);
    const next = update(initial);
    if (!next) return {committed:false};
    Object.assign(initial,next);
    return {committed:true};
  };
  const app = new Function('window','runTransaction',`
    const ref=(_,path)=>path,database={},resyncAll=async()=>{};
    const onValue=(path,ready)=>{
      window.listening=true;
      queueMicrotask(ready);
      return ()=>{window.listening=false;};
    };
    ${section('const asArr = d =>','async function txnList(')}
    const handlers={products:s=>window.products=s.val(),history:s=>window.historyData=s.val()};
    rebase('products');rebase('history');
    ${section('function buildPlan(','async function execPlan(')}
    return {commitStock, plan(receipt){return {...buildPlan(receipt),staged:{...base.maps}}}};
  `)(window,run);
  window.products[0].stock+=6;
  window.products[1].stock-=2;
  window.historyData.push({id:'NK1',timestamp:1,type:'IMPORT',items:[{id:'p',qty:6}],fabric:{id:'f',qty:2}});
  if(prices.length) window.historyData[0].items[0].importPrice=prices[1];
  if(receiptOnly){
    window.customers=[{id:'changed'}];
    window.historyData.push({type:'EXPORT',id:'other',timestamp:20});
    window.buildCustomerQtyIndex=()=>{throw Error('Unexpected sales index write');};
  }
  const job=app.plan(receiptOnly?window.historyData[0]:null);
  return {initial,window,calls,save:()=>app.commitStock(job)};
}

test('An unchanged receipt price preserves a concurrent price edit',async()=>{
  const {initial,save}=fixture(true,[100,100]);
  initial.products[0].importPrice=150;
  assert.equal(await save(),true);
  assert.equal(initial.products[0].importPrice,150);
  assert.equal(initial.history[0].items[0].importPrice,100);
});
test('Conflicting price edits reject the whole receipt',async()=>{
  const {initial,save}=fixture(true,[100,120]);
  initial.products[0].importPrice=150;
  const before=structuredClone(initial);
  assert.equal(await save(),false);
  assert.deepEqual(initial,before);
});

test('An intentional price update can merge with a concurrent stock change',async()=>{
  const {initial,save}=fixture(true,[100,120]);
  initial.products[0].stock=8;
  assert.equal(await save(),true);
  assert.equal(initial.products[0].importPrice,120);
  assert.equal(initial.products[0].stock,14);
});

test('The server must still have room for the receipt after a concurrent import',async()=>{
  const {initial,save}=fixture(true);
  initial.products[0].stock=Number.MAX_SAFE_INTEGER;
  const before=structuredClone(initial);
  assert.equal(await save(),false);
  assert.deepEqual(initial,before);
});

test('Receipt and fabric move together, retaining concurrent sales and unrelated data',async()=>{
  const {initial,calls,save}=fixture();
  initial.products[0].stock=8;
  assert.equal(await save(),true);
  assert.deepEqual(calls,['kho_hang']);
  assert.deepEqual(initial.products.map(p=>p.stock),[14,3]);
  assert.equal(initial.history.length,1);
  assert.equal(initial.other.keep,42);
  assert.equal(await save(),false);
  assert.equal(initial.products[0].stock,14);
});
for(const failure of ['offline','fabric shortage','deleted product','duplicate receipt']){
  test('No partial receipt or compensating write on '+failure,async()=>{
    const {initial,window,calls,save}=fixture();
    if(failure==='offline')window.cloudConnected=false;
    if(failure==='fabric shortage')initial.products[1].stock=1;
    if(failure==='deleted product')initial.products.shift();
    if(failure==='duplicate receipt')initial.history.push({id:'NK1',timestamp:2,type:'IMPORT'});
    const before=structuredClone(initial);
    assert.equal(await save(),false);
    assert.deepEqual(initial,before);
    assert.deepEqual(window.products.map(p=>p.stock),[10,5]);
    assert.equal(window.historyData.length,0);
    assert.equal(calls.length,failure==='offline'?0:1);
  });
}

test('Import ignores other changed records and releases the warehouse listener',async()=>{
  const {initial,window,save}=fixture(true);
  initial.customers=[{id:'changed',name:'Updated elsewhere'}];
  initial.history=[{type:'EXPORT',id:'other',timestamp:20,total:400}];
  initial.products[0].stock=12;
  assert.equal(await save(),true);
  assert.equal(window.listening,false);
  assert.equal(initial.products[0].stock,18);
  assert.equal(initial.products[1].stock,3);
  assert.equal(initial.history.length,2);
  assert.equal(initial.history[1].total,400);
  assert.equal(initial.customers[0].name,'Updated elsewhere');
});
