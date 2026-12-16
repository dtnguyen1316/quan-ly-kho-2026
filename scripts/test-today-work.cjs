const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>=0&&end>start);
  return html.slice(start,end);
}
const code=section('(function installTodayWork()', '</script>');
new Function(code);
test('Fabric counts stay above the collapsed tasks and refresh independently of price',()=>{
  const tab=section('<section id="tab-customer-revenue"', '<details id="today-work">');
  const fields={},stock={nhung:57,trai:281,gai:150};
  const types=Object.keys(stock).map(kind=>({kind}));
  const update=new Function('$','TYPES','typeProd','num',section('function renderFabricCounts()', 'window.renderFabrics = function')+'return renderFabricCounts;')(
    id=>fields[id]??={},types,t=>t.kind in stock?{stock:stock[t.kind]}:null,Number);
  update();
  for(const [kind,n] of Object.entries(stock)){
    const id='fabric-count-'+kind;
    assert.ok(tab.includes('id="'+id+'"'));
    assert.equal(fields[id].textContent,String(n));
  }
  stock.trai=0;delete stock.gai;stock.nhung=1200;
  update();
  assert.equal(fields['fabric-count-trai'].textContent,'0');
  assert.equal(fields['fabric-count-gai'].textContent,'—');
  assert.equal(fields['fabric-count-nhung'].textContent,'1.200');
});
test('Today work starts collapsed in the active Tổng quan tab and refreshes on return',()=>{
  const tab=section('<section id="tab-customer-revenue"', '<div class="inventory-ledger');
  assert.match(tab,/<details id="today-work">[\s\S]*id="today-list"/);
  assert.equal(html.match(/id="today-work"/g).length,1);
  assert.match(html,/window\.renderCustomerRevenue = function \(\) \{\s*window\.scheduleTodayWork\?\.\(\)/);
});
const tasks=new Function('window','localStorage',
  section('function salesCustomerGroup(', '(function installIssueHD()')+
  section('const firstSaleTime=', 'const el=id=>document.getElementById(\'hd-')+
  code.slice(code.indexOf('const money='),code.indexOf('const root=document'))+
  'return todayTasks;');
const now=Date.parse('2027-02-01T12:00:00+07:00'),day=86400000;
const ready=new Set(['products','customers','history']);
test('Today tasks distinguish loading, empty and last local backup',()=>{
  const run=tasks({},{getItem(){throw Error('blocked')}});
  assert.deepEqual(run(now,new Set()).map(t=>t.status),[...Array(2).fill('Đang tải…'),'Chưa ghi nhận']);
  const empty=tasks({historyData:[],payData:{employees:{}}},
    {getItem:()=>new Date(now-2*day).toISOString()});
  assert.deepEqual(empty(now,ready).map(t=>t.tone),['ok','ok','warn']);
});
test('Dashboard task counters show invoices, grouped Toa CK and backup',()=>{
  const sale={type:'EXPORT',id:'HD1',customerId:1,timestamp:now};
  const run=tasks({
    historyData:[sale,{...sale,paid:true},{...sale,type:'IMPORT',workerId:1}],
    customers:[{id:'1',group:'HĐ'}],
    payData:{employees:{
      a:{name:'An',payments:{p:{amount:50},q:{amount:10,createdAt:now}}},
      b:{name:'An',payments:{r:{amount:'1000'}}},c:{payments:{}}
    }}
  },{getItem:()=>new Date(now).toISOString()});
  const rows=run(now,ready);
  assert.deepEqual(rows.map(t=>t.status),['1 đơn','3 khoản · 1.060 ₫','Đã tạo hôm nay']);
  assert.deepEqual(rows[1].groups.map(g=>[g.id,g.total]),[['b',1000],['a',60]]);
  assert.equal(rows[1].groups[1].entries[0].time,now);
  assert.equal(rows[1].groups[1].entries[0].pid,'q');
});
test('Manual Toa CK settlement is atomic, cancelable and checks the original entry',async()=>{
  const payment={amount:50000,createdAt:now};
  const db={employees:{a:{name:'An',payments:{p:payment,q:payment}}},history:{}};
  let approved=false,writes=0;
  const win={cloudConnected:true};
  const transaction=async(merge,path)=>{
    assert.equal(path,'kho_hang/luong');
    Object.assign(db,merge(structuredClone(db)));
    writes++;
  };
  new Function('window','transactWarehouse','confirm','ref','push','database',
    'let saveChain=Promise.resolve();const canon=JSON.stringify;'+
    section('const settlingToa=new Set()', 'window.addWorkerWagePayment = async function')
  )(win,transaction,()=>approved,()=>null,()=>({key:'h'}),{});
  const pay=(p=payment)=>win.confirmToaPayment('a','An','p',p);
  assert.equal(await pay(),false);
  approved=true;
  win.cloudConnected=false;
  await assert.rejects(pay(),/Mất kết nối/);
  win.cloudConnected=true;
  await assert.rejects(pay({...payment,amount:10}),/thay đổi/);
  assert.equal(writes,0);
  assert.deepEqual(await Promise.all([pay(),pay()]),[true,false]);
  assert.deepEqual(db.employees.a.payments,{q:payment});
  assert.equal(db.history.h.type,'paid');
  assert.equal(db.history.h.pid,'p');
  assert.equal(db.history.h.amount,50000);
  await assert.rejects(pay(),/không còn/);
  assert.equal(writes,1);
});
test('Batch checks all entries before settlement and reversal preserves each original',async()=>{
  const win={cloudConnected:true};
  const first={amount:1200,createdAt:now,note:'Ghi chú'},second={amount:900,createdAt:now-day};
  const db={employees:{a:{name:'An',payments:{x:first}},b:{name:'Bình',payments:{y:second}}}};
  const entries=[{eid:'a',name:'An',pid:'x',payment:first},{eid:'b',name:'Bình',pid:'y',payment:second}];
  let seq=0;
  new Function('window','transactWarehouse','confirm','ref','push','database',
    'let saveChain=Promise.resolve();const canon=JSON.stringify;'+
    section('const settlingToa=new Set()', 'window.addWorkerWagePayment = async function')
  )(win,async merge=>merge(db),()=>true,()=>null,()=>({key:'k'+seq++}),{});
  await assert.rejects(win.confirmToaBatch([entries[0],entries[0]]),/trùng/);
  await assert.rejects(win.confirmToaBatch([entries[0],{...entries[1],payment:first}]),/thay đổi/);
  assert.equal(db.employees.a.payments.x,first);
  assert.equal(db.history,undefined);
  assert.equal(await win.confirmToaBatch(entries),true);
  const [id,record]=Object.entries(db.history)[0];
  assert.equal(Object.keys(db.history).length,2);
  assert.deepEqual(db.employees.a.payments,{});
  assert.equal(await win.undoToaPayment(id,record),true);
  assert.deepEqual(db.employees.a.payments.x,first);
  assert.deepEqual(db.employees.b.payments,{});
  assert.equal(db.history[id].type,'reversed');
  await assert.rejects(win.undoToaPayment(id,record),/hoàn tác/);
  assert.equal(await win.confirmToaBatch([entries[0]]),true);
  await assert.rejects(win.undoToaPayment(id,record),/hoàn tác/);
});
test('Daily close excludes other days, adjustments and undone payments',()=>{
  const summary=new Function(section('function dailySummary(', 'const closing=document')+'return dailySummary')();
  const timestamp=new Date(2026,11,16).getTime();
  const sale={type:'EXPORT',timestamp,total:500,items:[{qty:2}]};
  const event={type:'paid',coll:'employees',amount:200,time:timestamp};
  const rows=summary('2026-12-16',[sale,{...sale,paid:true},{...sale,adjust:true},
    {...sale,timestamp:timestamp+day},{...sale,timestamp:timestamp-1},{...sale,type:'IMPORT'}],
    [{debt:400},{debt:-10}],[event,{...event,type:'reversed'},{...event,coll:'workers',type:'add'}]);
  assert.deepEqual(rows.map(r=>r[1]),[2,4,1000,500,1,2,500,200,0,0,0,200,400]);
});
test('Daily close counts CK additions separately from settlement and wages',()=>{
  const summary=new Function(section('function dailySummary(', 'const closing=document')+'return dailySummary')();
  const add={type:'add',coll:'employees',time:new Date(2026,11,16).getTime(),amount:200,pid:'a'};
  const rows=summary('2026-12-16',[],[],[add,{...add,type:'paid'},
    {...add,pid:'b',amount:'350',time:add.time+day-1},{...add,coll:'workers'},
    {...add,time:add.time+day},{...add,time:add.time-1},{...add,type:'edit'}]);
  assert.deepEqual(rows.filter(([label])=>label.includes('CK')),[
    ['Số toa CK đã thêm',2,'toa'],['Tổng tiền toa CK đã thêm',550,'₫'],['Toa CK đã đối soát',200,'₫']
  ]);
});
test('Rejecting a same-day duplicate leaves cart, inventory and history untouched',async()=>{
  const sale={type:'EXPORT',id:'HD1',customerId:7,total:105,items:[{qty:2}],timestamp:Date.now()};
  const win={historyData:[sale],products:[{id:'p',stock:9}]};
  const cart=[{id:'p',qty:2,price:50}];
  let count=0;
  const api=new Function('window','cart','confirm',`
    const document={getElementById:()=>null},cartBelowCost=()=>false,formatVND=String,
      getSelectedCustomerName=()=>'An',getSelectedCustomerId=()=>'7',cartTaxInfo=()=>({grand:105});
    ${section('function possibleDuplicate(', 'currentInvoiceOrder = {')}
    throw Error('continued');}
    return {possibleDuplicate,processExport};
  `)(win,cart,msg=>{count++;assert.match(msg,/HD1/);return false;});
  await api.processExport();
  assert.equal(count,1);
  assert.equal(win.products[0].stock,9);
  assert.equal(cart.length,1);
  assert.equal(win.historyData.length,1);
  for(const patch of [{customerId:8},{total:100},{totalQty:1},{timestamp:sale.timestamp-day}])
    assert.equal(api.possibleDuplicate([sale],{...sale,totalQty:2,...patch}),undefined);
});
test('Closing details match seven totals and keep the CSV summary compact',()=>{
  const summary=new Function(section('function dailySummary(', 'const closing=document')+'return dailySummary')();
  const time=new Date(2026,11,16,12).getTime();
  const wage={empName:'An',coll:'workers',type:'add',time,amount:2043000};
  const ck={...wage,empName:'Bình',coll:'employees',amount:550000};
  const details=new Map();
  const sale={type:'EXPORT',timestamp:time,id:'HD1',partner:'Lan',total:500,items:[{qty:2},{qty:3}]};
  const rows=summary('2026-12-16',[sale,{...sale,id:'HD2',paid:true,total:700},
    {...sale,adjust:true},{...sale,timestamp:time-day}],[],[wage,ck,{...ck,type:'paid'},{...wage,type:'paid',time:time-day}],details);
  assert.equal(details.size,7);
  const orders=details.get('Đơn bán');
  assert.equal(orders,details.get('Doanh số theo đơn'));
  assert.deepEqual(orders.map(o=>[o.orderId,o.quantity,o.paid]),[['HD1',5,false],['HD2',5,true]]);
  assert.deepEqual(details.get('Giá trị đơn ngày này chưa thanh toán'),[orders[0]]);
  assert.deepEqual(rows.slice(0,4).map(r=>r[1]),[2,10,1200,500]);
  assert.deepEqual(details.get('Tiền công ghi thêm trong ngày'),[wage]);
  assert.deepEqual(details.get('Tiền công đã thanh toán'),[]);
  assert.deepEqual(details.get('Số toa CK đã thêm'),[ck]);
  assert.equal(details.get('Số toa CK đã thêm'),details.get('Tổng tiền toa CK đã thêm'));
  assert.ok(rows.every(row=>row.length===3));
});
test('Daily PNG uses selected date, all totals, no identities and supports copy or download',async()=>{
  const render=new Function('document',section('function dailyReportCanvas(', 'function previewReport(')+'return dailyReportCanvas;');
  const calls=[];
  const ctx={fillRect(){},fillText(...args){calls.push(args);}};
  const canvas={getContext:()=>ctx,toBlob:(cb,type)=>cb({type})};
  const summary=new Function(section('function dailySummary(', 'const closing=document')+'return dailySummary')();
  const stamp=new Date(2026,11,16,10,30);
  const rows=summary('2026-12-16',[{type:'EXPORT',partner:'Private customer',timestamp:+stamp,total:277421990}],
    [{debt:4747108420}],[{type:'add',coll:'workers',empName:'Private worker',amount:2043000,time:+stamp}]);
  render({createElement:()=>canvas})(rows,'2026-12-16',stamp);
  const labels=calls.map(c=>c[0]);
  assert.ok(labels.includes('16/12/2026'));
  assert.ok(labels.includes('277.421.990 ₫'));
  assert.ok(labels.includes('2.043.000 ₫'));
  assert.ok(!labels.join(' ').includes('Private'));
  for(const [label] of rows)assert.ok(labels.includes(label));
  assert.ok(calls.every(([,x,y])=>x>0&&x<canvas.width&&y>0&&y<canvas.height));
  const copy=new Function('navigator','ClipboardItem','downloadPng','setTimeout',
    section('async function copyPng(', 'const gridColumns=')+'return copyPng;');
  let copied,saved;
  const button={textContent:'Sao chép ảnh'};
  for(const success of [true,false]){
    const fn=copy({clipboard:{write:async items=>{if(!success)throw Error();copied=await items[0].data['image/png'];}}},
      class{constructor(data){this.data=data}},(blob,name)=>saved=[blob.type,name],cb=>cb());
    await fn(()=>canvas,button,'chot-so-2026-12-16.png');
    assert.equal(button.disabled,false);
    if(success)assert.equal(copied.type,'image/png');
    else assert.deepEqual(saved,['image/png','chot-so-2026-12-16.png']);
  }
});
