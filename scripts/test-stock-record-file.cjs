const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('index.html','utf8');
const section = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const receiptEditPlan=new Function('const num=v=>Number(v)||0;'+section('function receiptEditPlan(', 'const fmt=n=>n.toLocaleString')+'return receiptEditPlan;')();
test('Receipt edits preserve repeated rows, apply stock differences and transfer fabric use',()=>{
  const products=[{id:'p',stock:150,importPrice:4},{id:'a',stock:20},{id:'b',stock:30}];
  const h={items:[{id:'p',qty:110,importPrice:4,prevImportPrice:2},{id:'p',qty:10,importPrice:4}],fabric:{id:'a',qty:4}};
  const rows=[{id:'p',qty:60,occurrences:2,importPrice:5},{id:'p',qty:10,occurrences:1,importPrice:7}];
  const plan=receiptEditPlan(h,rows,products,{id:'b',qty:6});
  assert.equal(plan.total,670);
  assert.equal(plan.totalQty,130);
  assert.deepEqual(plan.items.map(x=>[x.qty,x.prevImportPrice]),[[120,2],[10,5]]);
  assert.deepEqual(plan.updates.map(x=>x.patch.stock),[160,24,24]);
  assert.equal(plan.updates[0].patch.importPrice,7);
  assert.throws(()=>receiptEditPlan(h,rows,products,{id:'b',qty:31}),/Không đủ/);
  assert.throws(()=>receiptEditPlan(h,[{...rows[0],occurrences:0}],products));
  assert.throws(()=>receiptEditPlan(h,rows,[{id:'p',stock:1,importPrice:4}],null),/Không tìm thấy/);
  assert.throws(()=>receiptEditPlan(h,[rows[1]],[{id:'p',stock:1},...products.slice(1)],null),/Không đủ/);
  assert.deepEqual(products.map(p=>p.stock),[150,20,30]);
});
const build = new Function('setTimeout','document','window','showToast','confirm','renderImportItems', 'let importCart=[], selectedImportProduct=null;'+
  section('function stockRecordFile(', 'function processImport(')+
  section('function downloadStockRecord(', 'function actions(')+
  'return {downloadStockRecord,cart:()=>importCart};');
test('Stock JSON download and file picker load a draft, without stock writes', async()=>{
  const els={}, get=id=>els[id]??={value:'',dispatchEvent(){},classList:{add(){}}};
  let blob, message, allow=true;
  const doc={getElementById:get,body:{append(){}},createElement:()=>({click(){blob=this.href},remove(){}})};
  const p={id:1,code:'SP',name:'A',stock:4,importPrice:12};
  const app=build(()=>{},doc,{products:[p]},m=>message=m,()=>allow,()=>{});
  const h={type:'IMPORT',id:'NK1',workerId:'w',fabric:{id:'f',qty:1.5},items:[{...p,qty:8,importPrice:0}]};
  get('import-supplier').options=[{value:'w',text:'Thợ'}];
  get('vt-pick').options=[{value:'f'}];
  const input=get('receipt-file');
  async function load(text){ input.files=[new Blob([text])]; await input.onchange(); }
  app.downloadStockRecord(h);
  const text=await (await fetch(blob)).text();
  URL.revokeObjectURL(blob);
  await load(text);
  assert.deepEqual(app.cart(),[{id:1,code:'SP',name:'A',qty:8,importPrice:0}]);
  assert.equal(get('import-tailor-search').value,'Thợ');
  assert.equal(get('vt-use').value,1.5);
  assert.equal(get('vt-pick').value,'f');
  const draft=app.cart();
  allow=false;
  await load(text);
  assert.equal(app.cart(),draft);
  allow=true;
  for(const patch of [{qty:-1},{qty:0.5},{importPrice:-2},{id:2,code:'',name:''}]){
    await load(JSON.stringify({...JSON.parse(text),items:[{...h.items[0],...patch}]}));
    assert.equal(app.cart(),draft);
    assert.match(message,/Dòng/);
  }
  await load('{');
  assert.equal(app.cart(),draft);
  await load(JSON.stringify({...JSON.parse(text),type:'ADJUST'}));
  assert.match(message,/điều chỉnh/);
  assert.equal(app.cart(),draft);
  assert.equal(p.stock,4);
  assert.equal(p.importPrice,12);
});
test('Review mismatched receipt IDs and codes before using local product IDs',()=>{
  const {readReceiptDraft,suggestReceiptProduct}=new Function(
    section('function suggestReceiptProduct(', 'const receiptFile=')+
    'return {readReceiptDraft,suggestReceiptProduct};')();
  const products=[{id:'a',name:'TRAI SN3',code:'trai sn3',stock:7},{id:'b',name:'TRAI SN30',code:'TRAISN30',stock:9}];
  const item={id:'old',name:'TRAI SN3',code:'TRAISN3',qty:1090,importPrice:0};
  const data={format:'kho-phieu-v1',type:'IMPORT',items:[item]};
  assert.equal(readReceiptDraft(data,products).pending.length,1);
  assert.equal(suggestReceiptProduct(item,products),products[0]);
  assert.equal(suggestReceiptProduct({...item,code:'old'},products),products[0]);
  assert.equal(suggestReceiptProduct({...item,code:'TRAISN30'},products),null);
  assert.equal(suggestReceiptProduct(item,[...products,{...products[0],id:'c'}]),null);
  assert.equal(suggestReceiptProduct(item,[products[1]]),null);
  const choices=new Map([[0,'a']]);
  const result=readReceiptDraft(data,products,choices);
  assert.deepEqual(result.lines,[{id:'a',name:'TRAI SN3',code:'trai sn3',qty:1090,importPrice:0}]);
  assert.throws(()=>readReceiptDraft(data,[products[1]],choices),/Không khớp/);
  assert.deepEqual(readReceiptDraft({...data,items:[item,{...item,qty:250}]},products,new Map([[0,'a'],[1,'a']])).lines.map(i=>i.qty),[1090,250]);
  assert.equal(readReceiptDraft({...data,format:'kho-stock-v1',items:[{...item,id:'a',code:'other'}]},products).pending.length,1);
  assert.equal(products[0].stock,7);
});
test('kho-phieu-v1 prompts for existing receipts and only fills a new draft', async()=>{
  const els={}, get=id=>els[id]??={value:'',dispatchEvent(){},classList:{add(){}}};
  const products=[{id:'p1',code:'SN3',name:'SN 3',stock:5},{id:'p2',code:'SN4',name:'SN 4',stock:8}];
  const receipt={format:'kho-phieu-v1',type:'IMPORT',id:'NK1',date:'17:40:08 14/12/2026',
    workerId:'w',fabric:{id:'f',qty:50},total:0,
    items:products.map((p,i)=>({id:p.id,code:p.code,name:p.name,qty:1090*(i+1),importPrice:0}))};
  const state={products,historyData:[receipt]}, before=JSON.stringify(state);
  let allow=false, warning, message;
  const app=build(()=>{},{getElementById:get},state,m=>message=m,m=>{warning=m;return allow},()=>{});
  get('import-supplier').options=[{value:'w',text:'Thợ'}];
  get('vt-pick').options=[{value:'f'}];
  const input=get('receipt-file');
  async function load(data){input.files=[new Blob([JSON.stringify(data)])];await input.onchange()}
  await load(receipt);
  assert.match(warning,/NK1 đã có/);
  assert.deepEqual(app.cart(),[]);
  allow=true;
  await load(receipt);
  assert.deepEqual(app.cart(),receipt.items);
  assert.equal(get('import-supplier').value,'w');
  assert.equal(get('vt-use').value,50);
  get('import-supplier').options.push({value:'w2',text:'Thợ thứ hai'});
  await load({...receipt,secondWorkerId:'w2',fabric:{id:'f',qty:0}});
  assert.equal(get('import-second-worker').value,'w2');
  assert.equal(get('vt-use').value,0);
  await load(receipt);
  assert.equal(get('import-second-worker').value,'');
  await load({...receipt,format:'other'});
  assert.match(message,/Chỉ hỗ trợ/);
  assert.deepEqual(app.cart(),receipt.items);
  assert.equal(JSON.stringify(state),before);
});

test('Import occurrences multiply draft quantities once and round-trip through JSON',()=>{
  const {importUnits,readReceiptDraft,stockRecordFile}=new Function(
    section('function stockRecordFile(', 'const receiptFile=')+
    'return {importUnits,readReceiptDraft,stockRecordFile};')();
  const product={id:'p',code:'P',name:'Test',stock:5};
  const item={id:'p',code:'P',name:'Test',qty:110,importPrice:10,occurrences:3};
  assert.equal(importUnits(item),330);
  assert.equal(importUnits({qty:110}),110);
  for (const occurrences of [0,-1,1.5,NaN,Number.MAX_SAFE_INTEGER])
    assert.equal(importUnits({...item,occurrences}),0);
  const file=stockRecordFile({type:'IMPORT',items:[{...item,qty:330}]});
  const draft=readReceiptDraft(file,[product]).lines[0];
  assert.deepEqual(draft,item);
  assert.equal(importUnits(draft),330);
  file.items[0].qty=331;
  assert.throws(()=>readReceiptDraft(file,[product]),/Số lần xuất hiện/);
});
test('One receipt links both tailors and only adjusts inventory once',async()=>{
  const fields={}, get=id=>fields[id]??={value:'',focus(){},dispatchEvent(){}};
  const state={historyData:[],products:[{id:'p',stock:10},{id:'f',name:'Vải',stock:8}],
    payData:{workers:{a:{name:'An',group:'may'},b:{name:'Bình',group:'may'},c:{name:'C',group:'other'}}},
    renderFabrics(){}};
  const saved=[];
  let pending;
  const app=new Function('window','document','saveData',`
    let importCart=[];
    const $=document.getElementById, num=Number, prod=id=>window.products.find(p=>p.id===id);
    const isFab=p=>p.id==='f', generateTransactionId=()=>String(window.historyData.length);
    const showToast=()=>{},renderImportItems=()=>{},renderProducts=()=>{};
    window.fabricAdd=(id,d)=>prod(id).stock+=d;
    window.importSewingShares=cart=>cart.map(i=>i.occurrences);
    ${section('function stockRecordFile(', 'function suggestReceiptProduct(')}
    ${section('function processImport(', '</script>')}
    window.processImport=processImport;
    ${section('const original = window.processImport;', 'tab(0); window.renderFabrics()')}
    ${section('function workerImports(id)', 'window.openWorkerImports=')}
    return {workerImports,stockRecordFile,draft:()=>importCart,submit(q,second,occurrences=1,repeat=false,type='small'){
      $('import-cut-type').value=type;
      importCart=[{id:'p',qty:3,importPrice:4,occurrences}];
      if(repeat)importCart.push({...importCart[0],qty:7,occurrences:1});
      $('vt-use').valueAsNumber=q;
      $('import-second-worker').value=second;
      return window.processImport();
    }};
  `)(state,{getElementById:get},async()=>{saved.push(state.products.map(p=>p.stock));return pending ?? true;});
  get('import-supplier').value='a';
  get('vt-pick').value='f';
  for(const qty of [NaN,-1,9])await app.submit(qty,'b');
  for(const id of ['a','c','missing'])await app.submit(0,id);
  get('import-second-search').value='Chưa chọn từ danh sách';
  await app.submit(0,'');
  get('import-second-search').value='';
  assert.deepEqual(saved,[]);
  assert.equal(state.historyData.length,0);
  await app.submit(0,'b',1,false,'');
  assert.equal(saved.length,0);
  await app.submit(0,'b');
  assert.deepEqual(saved,[[13,8]]);
  const h=state.historyData[0];
  assert.equal(h.cutId,undefined);
  assert.deepEqual(h.sewingSplit,[1]);
  assert.equal(app.stockRecordFile(h).cutType,'small');
  assert.equal(get('import-cut-type').value,'');
  assert.equal(h.partner,'An + Bình');
  assert.equal(h.total,12);
  assert.equal(app.stockRecordFile(h).secondWorkerId,'b');
  assert.equal(app.stockRecordFile(h).fabric.qty,0);
  assert.deepEqual(app.workerImports('a'),[h]);
  assert.deepEqual(app.workerImports('b'),[h]);
  assert.equal(get('import-second-worker').value,'');
  await app.submit(2.5,'');
  assert.deepEqual(saved,[[13,8],[16,5.5]]);
  assert.equal(app.workerImports('a').length,2);
  assert.deepEqual(app.workerImports('b'),[h]);
  assert.equal(state.historyData[0].partner,'An');
  await app.submit(0,'',4);
  assert.deepEqual(saved[2],[28,5.5]);
  assert.equal(state.historyData[0].totalQty,12);
  assert.equal(state.historyData[0].items[0].qty,12);
  assert.equal(state.historyData[0].total,48);
  let rejectSave;
  pending=new Promise(resolve=>{rejectSave=resolve;});
  const request=app.submit(1,'b');
  assert.equal(get('tab-import').inert,true);
  await state.processImport();
  assert.equal(saved.length,4);
  rejectSave(false);
  assert.equal(await request,undefined);
  assert.equal(get('tab-import').inert,false);
  assert.equal(app.draft()[0].qty,3);
  assert.equal(get('import-second-worker').value,'b');
  pending=null;
  const before=state.products[0].stock;
  await app.submit(0,'',2,true);
  assert.deepEqual(state.historyData[0].items.map(i=>i.qty),[6,7]);
  assert.equal(state.historyData[0].total,52);
  assert.equal(state.products[0].stock,before+13);
});
test('Product imports match exact IDs, sum repeated lines and open the original receipt',()=>{
  const product={id:1,name:'L1',code:'SP1'};
  const detail={},close={},dialog={querySelector:()=>close,querySelectorAll:()=>[detail],setAttribute(){},addEventListener(){},showModal(){},close(){}};
  const doc={createElement:()=>dialog,body:{appendChild(){}},addEventListener:(_,fn)=>doc.click=fn};
  const receipt={type:'IMPORT',id:'NK1',timestamp:1,items:[{id:'1',qty:3},{id:1,qty:2},{id:10,name:'L1',qty:100}]};
  const win={products:[product],historyData:[receipt,{...receipt,type:'EXPORT'},{...receipt,type:'ADJUST'},{...receipt,id:'NK2',timestamp:2,items:[{code:'SP1',qty:4}]}],openHistoryDetail:(...args)=>win.opened=args};
  new Function('window','document','norm','esc','money',section('function productImports(product)','window.openWorkerHistory='))(win,doc,s=>String(s||'').toLowerCase(),String,String);
  doc.click({target:{closest:()=>({dataset:{productImports:'1'}})}});
  assert.match(dialog.innerHTML,/2 phiếu · 9 sản phẩm/);
  assert.ok(dialog.innerHTML.indexOf('NK2')<dialog.innerHTML.indexOf('NK1'));
  detail.dataset={receipt:'1'};
  detail.onclick();
  assert.deepEqual(win.opened,['NK1',1]);
  assert.equal(receipt.items.length,3);
});
