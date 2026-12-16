const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){
  const i=html.indexOf(a),j=html.indexOf(b,i);
  assert(i>=0&&j>i);
  return html.slice(i,j);
}
const {receiptBand,receiptAmounts,addReceiptWages,reverseReceiptWages,receiptCutPart,addReceiptCut,defaultCutter,cutDefaults,sewingGroups,splitSewing,importSewingGroups,previousSewingShare}=new Function(`
  const window={};
  ${section('function importUnits(', 'function suggestReceiptProduct(')}
  ${section('const CATS=[','const readCloudRates=')}
  ${section('function tgNorm(', '\n')}
  const foldWorker=s=>s.toLowerCase();
  ${section('const asArr = d =>','const COLLS =')}
  ${section('function receiptBand(', 'window.reviewReceiptWages=function')}
  ${section('function addReceiptWages(', 'window.postReceiptWages =')}
  return {receiptBand,receiptAmounts,addReceiptWages,reverseReceiptWages,receiptCutPart:window.receiptCutPart,addReceiptCut,defaultCutter,cutDefaults,sewingGroups,splitSewing,importSewingGroups,previousSewingShare};
`)();
const workers=[{id:'a',name:'An',group:'may'},{id:'b',name:'Ba',group:'may'}];
const receipt={id:'NK1',timestamp:123,type:'IMPORT',workerId:'a',secondWorkerId:'b',
  items:[{id:'p',name:'TRAI TN2',qty:1740,occurrences:3}]};
const store={history:[receipt],products:[{id:'p',stock:2000}],luong:{workers:{a:workers[0],b:workers[1]}}};
const row={...receipt.items[0],second:740,prices:[5500,6000],labels:['Thường','Thường']};
const parts=receiptAmounts([row],workers);
test('Editing restores the amount per size, including zero and separate odd rows',()=>{
  const cart=[{qty:55,occurrences:2},{qty:55},{qty:10},{qty:10}];
  const groups=importSewingGroups(cart,[]);
  const split=[60,30,0,4];
  assert.deepEqual(groups.map(g=>previousSewingShare(g,split)),['30','0','4']);
  assert.equal(previousSewingShare(groups[0],[60,31]),'');
  assert.equal(previousSewingShare(groups[0],[120,60]),'');
  assert.equal(previousSewingShare(groups[0],null),'');
  assert.equal(previousSewingShare(groups[1],[60,30,null]),'');
});
test('Cutting uses per-line layers and rates, independent of sewing and stock',()=>{
  const saved=addReceiptWages(store,receipt,parts,456,'key');
  saved.luong.workers.c={name:'Chi',group:'cut'};
  const h=saved.history[0], rows=cutDefaults(h,store.products);
  assert.equal(rows[0].layers,580);
  const draft={workerId:'c',workerName:'Chi',rows,cutType:'small',odd:2};
  draft.preview=receiptCutPart(h,store.products,draft);
  assert.equal(draft.preview.amount,871000);
  const result=addReceiptCut(saved,h,draft,457,'cut1');
  assert.equal(result.luong.workers.c.payments.cut1.amount,871000);
  assert.throws(()=>addReceiptCut(result,result.history[0],draft,458,'cut2'));
  assert.deepEqual(reverseReceiptWages(result,result.history[0],459,'cutWageRecord').history,saved.history);
  assert.deepEqual(result.products,store.products);
  const both={...h,items:[...h.items,{...h.items[0],qty:60,occurrences:2}]};
  const two=cutDefaults(both,store.products);
  both.cutType='large';
  assert.equal(receiptCutPart(both,store.products,{...draft,rows:two,odd:two[0].odd},{cat:{'1_0':1200}}).amount,2160000);
  saved.luong.meta={wageCalculatorRates:{cat:{'0_0':600}}};
  assert.throws(()=>addReceiptCut(saved,h,draft,457,'cut1'));
});
test('Sewing rate suggestions respect size bands and leave unknown types for review',()=>{
  for(const [name,expected] of [['TRAI TN7','may:0_0'],['GÁI TD8','may:0_1'],['GÁI ĐÙI NƠ0','may:1_0'],['GÁI ĐÙI DÂY18','may:1_1'],['NHUNG DCT6',''],['GÁI ĐÙI TN BABYDOLL 3',''],['ĐẦM 1','']])
    assert.equal(receiptBand({name},workers[0]),expected);
  assert.equal(receiptAmounts([{...row,second:0}],workers.slice(0,1))[0].amount,9570000);
});
test('Quantity is allocated once and duplicate posting fails',()=>{
  assert.deepEqual(parts.map(p=>p.amount),[5500000,4440000]);
  const result=addReceiptWages(store,receipt,parts,456,'key');
  assert.equal(result.luong.workers.b.payments.key_1.amount,4440000);
  assert.equal(result.products[0].stock,2000);
  assert.throws(()=>addReceiptWages(result,receipt,parts,457,'other'));
  assert.throws(()=>addReceiptWages(store,{...receipt,timestamp:222},parts,457,'other'));
  assert.throws(()=>receiptAmounts([{...row,second:1800}],workers));
  assert.throws(()=>receiptAmounts([{...row,prices:[0,100]}],workers));
  assert.throws(()=>addReceiptWages(store,receipt,receiptAmounts([{...row,qty:1800}],workers),457,'other'));
});
test('Reversal keeps inventory intact and refuses already settled wages',()=>{
  const saved=addReceiptWages(store,receipt,parts,456,'key');
  const undone=reverseReceiptWages(saved,saved.history[0],500);
  assert.deepEqual(undone.history,[receipt]);
  assert.deepEqual(undone.products,store.products);
  assert.equal(undone.luong.workers.a.payments.key,undefined);
  delete saved.luong.workers.b.payments.key_1;
  assert.throws(()=>reverseReceiptWages(saved,saved.history[0],500));
  assert.equal(saved.luong.workers.a.payments.key.amount,5500000);
});

test('Group equal layers, select Tâm Nhã and use receipt type for sizes and odd layers',()=>{
  assert.equal(defaultCutter([['a',{name:'An'}],['c',{name:' TÂM NHÃ '}]]),'c');
  assert.equal(defaultCutter([['a',{name:'An'}]]),'');
  const h={...receipt,cutType:'large',items:[...receipt.items,{name:'B',qty:580},{name:'C',qty:20,occurrences:2}]};
  const rows=cutDefaults(h,store.products);
  assert.deepEqual(rows.map(r=>[r.sizes,r.layers,r.odd]),[[4,580,20]]);
  const draft={rows,odd:rows[0].odd,cutType:'small'};
  const result=receiptCutPart(h,store.products,draft,{cat:{'1_1':1300}});
  assert.deepEqual(result.lines.map(l=>l.amount),[2320000,20000]);
  assert.equal(result.amount,2340000);
  assert.throws(()=>receiptCutPart({...h,cutType:null},store.products,{rows,odd:0}));
});
test('Most frequent layer count wins, other sizes contribute their full quantities once',()=>{
  const h={cutType:'small',items:[66,55,55,55].map(qty=>({qty}))};
  const rows=cutDefaults(h,[]);
  assert.deepEqual(rows.map(r=>[r.layers,r.sizes,r.odd]),[[55,3,66]]);
  assert.equal(receiptCutPart(h,[],{rows,odd:rows[0].odd}).amount,115500);
  const split=receiptCutPart(h,[],{rows,odd:66,oddSizes:2});
  assert.equal(split.amount,148500);
  assert.deepEqual([split.lines[1].quantity,split.lines[1].layers],[2,66]);
  assert.equal(receiptCutPart(h,[],{rows,odd:0,oddSizes:1}).amount,82500);
  for(const oddSizes of [0,-1,1.5,NaN])assert.throws(()=>receiptCutPart(h,[],{rows,odd:66,oddSizes}));
  const tied=cutDefaults({items:[{qty:20},{qty:40},{qty:30}]},[]);
  assert.deepEqual(tied.map(r=>[r.layers,r.sizes,r.odd]),[[20,1,70]]);
});

test('Split sewing per occurrence with independent exceptions and valid totals',()=>{
  const rows=[[1740,3],[1100,2],[1100,2],[550,1]].map(([qty,occurrences])=>({...row,qty,item:{qty,occurrences}}));
  const [main,other]=sewingGroups(rows);
  assert.equal(main.units,550);
  assert.equal(main.count,5);
  assert.equal(splitSewing(main,300),250);
  assert.equal(splitSewing(other,200),380);
  assert.deepEqual(rows.map(r=>r.second),[600,600,600,300]);
  assert.deepEqual(receiptAmounts(rows,workers).map(p=>p.amount),[2390*5500,2100*6000]);
  for(const n of [NaN,551,-1,0.1]){
    splitSewing(main,n);
    assert.throws(()=>receiptAmounts(rows,workers));
  }
  splitSewing(main,550);
  assert.equal(rows[0].second,600);
  assert.equal(rows[1].second,1100);
  splitSewing(other,NaN);
  assert.throws(()=>receiptAmounts(rows,workers));
  assert.equal(splitSewing(other,0),580);
  assert.deepEqual(receiptAmounts(rows,workers).map(p=>p.amount),[1740*5500,2750*6000]);
});

test('Import splits group by quantity per size and keep each exceptional row separate',()=>{
  const cart=[[550,2],[550,1],[580,1],[580,1],[320,1]].map(([qty,occurrences],id)=>({id,qty,occurrences}));
  const groups=importSewingGroups(cart,[{id:4,fabricStock:true}]);
  assert.deepEqual(groups.map(g=>[g.units,g.count]),[[550,3],[580,1],[580,1]]);
  groups.forEach((g,i)=>splitSewing(g,[300,200,150][i]));
  assert.deepEqual(groups.flatMap(g=>g.rows.map(r=>r.second)),[600,300,200,150]);
});

test('Tiền Cắt selects Tâm Nhã after sync, preserves manual changes and isolates other categories',()=>{
  const win={payData:{workers:{}}},sel={value:''},search={setAttribute(){}};
  let switchTab;
  const controls={'wc-worker':sel,'wc-worker-search':search,'wc-categories':{addEventListener:(_,fn)=>switchTab=id=>fn({target:{closest:()=>({dataset:{wcCat:id}})}})}};
  controls['wc-worker-options']={classList:{toggle(){}}};
  const choose=new Function('window','document','$','defaultCutter',[
    "let current='cat';const esc=String,renderForm=()=>{},renderRecent=()=>{};",
    section('function workers(){return Object.entries((window.payData','function renderRecent(){'),
    section("$('wc-categories').addEventListener('click'", "$('wc-fields').addEventListener('input'"),
    'return chooseWorker;'
  ].join('\n'))(win,{},id=>controls[id],defaultCutter);
  win.refreshWageCalculatorWorkers();
  assert.equal(sel.value,'');
  win.payData.workers={a:{name:'Tâm Nhã',group:'cut'},b:{name:'An',group:'cut'},c:{name:'Mai',group:'may'}};
  win.refreshWageCalculatorWorkers();
  assert.equal(search.value,'Tâm Nhã');
  assert.equal(sel.value,'a');
  choose('b');
  win.refreshWageCalculatorWorkers();
  assert.equal(sel.value,'b');
  switchTab('may');
  assert.equal(sel.value,'');
  choose('c');
  switchTab('cat');
  assert.equal(sel.value,'a');
  switchTab('may');
  assert.equal(sel.value,'c');
});
