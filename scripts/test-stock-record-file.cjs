const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('index.html','utf8');
const section = (a,b) => html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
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
  for(const patch of [{qty:-1},{qty:0.5},{importPrice:-2},{id:2},{code:'other'}]){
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
