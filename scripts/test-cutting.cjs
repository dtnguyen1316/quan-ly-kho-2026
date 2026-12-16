const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){
  const i=html.indexOf(a),end=html.indexOf(b,i);
  assert.ok(i>=0&&end>i);
  return html.slice(i,end);
}
test('Cutting progress follows linked receipts, edits and removal without double-counting',()=>{
  new Function(section('(function cuttingTracker()', '</script>'));
  const rows=new Function(section('function cuttingRows(', 'const $=id=>')+'return cuttingRows')();
  const t={assigned:'2026-12-16',target:12,created:1};
  const h={type:'IMPORT',cutId:'a',workerId:'x',secondWorkerId:'y',timestamp:1,items:[{qty:6,occurrences:3}]};
  const history=[h,{...h,cutId:null},{...h,type:'ADJUST'},{...h,type:'EXPORT'}];
  const load=()=>rows({a:t,b:t},history);
  assert.deepEqual(load().map(r=>[r.state,r.received,r.remaining]),[['Nhập một phần',6,6],['Đang may',0,12]]);
  history.push({...h,timestamp:2,items:[{qty:6}]});
  assert.equal(load()[0].state,'Đã đủ');
  history.at(-1).items[0].qty=8;
  assert.equal(load()[0].remaining,-2);
  assert.equal(load()[0].state,'Nhập vượt');
  history.pop();
  assert.equal(load()[0].received,6);
});
test('Cutting table persistence rejects collisions and stale edits',async()=>{
  const db={},win={cloudConnected:true};
  new Function('window','cutRef','push','runTransaction','canon',
    section('window.saveCuttingTable=','window.restoreCuttingTables='))(win,{},()=>({key:'key'+Object.keys(db).length}),
    async(_,merge)=>{const next=merge(db);if(next)Object.assign(db,next);return {committed:!!next}},JSON.stringify);
  const t={code:'Bàn 01',target:1200};
  await win.saveCuttingTable(null,null,t);
  await assert.rejects(win.saveCuttingTable(null,null,{...t,code:'bàn 01'}));
  await win.saveCuttingTable('key0',t,{...t,target:1500});
  await assert.rejects(win.saveCuttingTable('key0',t,{...t,target:800}));
  assert.equal(db.key0.target,1500);
});
test('Header report uses original preview with selected date or today',()=>{
  const button={},date={value:''},opened=[];
  const refresh=()=>{date.max='2026-12-16';return date.value};
  new Function('document','date','refreshClose','photo',section("document.getElementById('header-report').onclick=", 'closing.ontoggle='))(
    {getElementById:()=>button},date,refresh,{click:()=>opened.push(date.value)});
  button.onclick();
  date.value='2026-12-14';
  button.onclick();
  assert.deepEqual(opened,['2026-12-16','2026-12-14']);
  assert.match(html,/id="close-photo"/);
});
