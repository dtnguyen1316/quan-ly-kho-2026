const test=require('node:test');
const assert=require('node:assert/strict');
const html=require('node:fs').readFileSync('index.html','utf8');
const source=html.slice(html.indexOf('const wageSelections='),html.indexOf('function payRow(c,'));
test('Worker subtotal follows the period, edits, deletion and selection across pages',()=>{
  const payments={a:{amount:132},b:{amount:13},c:{amount:498244000},old:{amount:100,hidden:true}};
  const data={workers:{w:{payments}}};
  const {selectedWages,updateWageSelection}=new Function('data','inPer','vnd',source+
    'return {selectedWages,updateWageSelection}')(data,(_,p)=>!p.hidden,String);
  const output={},all={},clear={};
  const box={dataset:{wageOwner:'w'},querySelectorAll:()=>[],querySelector:s=>s==='output'?output:s==='[data-wage-all]'?all:clear};
  const pick=(pid,checked)=>updateWageSelection({closest:()=>box,hasAttribute:()=>!!pid,dataset:{wagePid:pid},checked});
  pick('a',true);
  assert.equal(output.textContent,'Đã chọn 1 khoản · 132');
  pick('b',true);
  assert.equal(output.textContent,'Đã chọn 2 khoản · 145');
  assert.equal(selectedWages('other',Object.entries(payments)).selected.size,0);
  pick(null,true);
  assert.equal(output.textContent,'Đã chọn 3 khoản · 498244145');
  payments.a.amount=100;
  delete payments.c;
  assert.equal(selectedWages('w',Object.entries(payments)).text,'Đã chọn 2 khoản · 113');
  pick(null,false);
  assert.equal(output.textContent,'Đã chọn 0 khoản · 0');
  assert.equal(clear.disabled,true);
});
