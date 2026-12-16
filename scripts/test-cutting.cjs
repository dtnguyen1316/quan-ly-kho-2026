const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
function section(a,b){
  const i=html.indexOf(a),end=html.indexOf(b,i);
  assert.ok(i>=0&&end>i);
  return html.slice(i,end);
}
test('Receipt wages and clothing type remain available without cutting table tracking',()=>{
  assert.doesNotMatch(html,/nav-cutting|tab-cutting|cuttingTables|validateCutReceipt|id="import-cut"|h\.cutId/);
  assert.match(html,/id="import-cut-type"/);
  assert.match(html,/window\.receiptCutPart=function/);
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
