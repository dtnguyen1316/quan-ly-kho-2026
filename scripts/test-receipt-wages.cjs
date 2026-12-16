const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){
  const i=html.indexOf(a),j=html.indexOf(b,i);
  assert(i>=0&&j>i);
  return html.slice(i,j);
}
const {receiptBand,receiptAmounts,addReceiptWages,reverseReceiptWages,receiptCutPart,addReceiptCut,defaultCutter,cutDefaults}=new Function(`
  const window={};
  ${section('const CATS=[','const readCloudRates=')}
  ${section('function tgNorm(', '\n')}
  const foldWorker=s=>s.toLowerCase();
  ${section('const asArr = d =>','const COLLS =')}
  ${section('function receiptBand(', 'window.reviewReceiptWages=function')}
  ${section('function addReceiptWages(', 'window.postReceiptWages =')}
  return {receiptBand,receiptAmounts,addReceiptWages,reverseReceiptWages,receiptCutPart:window.receiptCutPart,addReceiptCut,defaultCutter,cutDefaults};
`)();
const workers=[{id:'a',name:'An',group:'may'},{id:'b',name:'Ba',group:'may'}];
const receipt={id:'NK1',timestamp:123,type:'IMPORT',workerId:'a',secondWorkerId:'b',
  items:[{id:'p',name:'TRAI TN2',qty:1740,occurrences:3}]};
const store={history:[receipt],products:[{id:'p',stock:2000}],luong:{workers:{a:workers[0],b:workers[1]}}};
const row={...receipt.items[0],second:740,prices:[5500,6000],labels:['Thường','Thường']};
const parts=receiptAmounts([row],workers);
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
  assert.equal(receiptCutPart(both,store.products,{...draft,rows:two},{cat:{'1_0':1200}}).amount,2162000);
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
  assert.deepEqual(rows.map(r=>[r.sizes,r.layers]),[[4,580],[2,10]]);
  const draft={rows,odd:5,cutType:'small'};
  const result=receiptCutPart(h,store.products,draft,{cat:{'1_1':1300}});
  assert.deepEqual(result.lines.map(l=>l.amount),[2320000,20000,6500]);
  assert.equal(result.amount,2346500);
  assert.throws(()=>receiptCutPart({...h,cutType:null},store.products,{rows,odd:0}));
});
