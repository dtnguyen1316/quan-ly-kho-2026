const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('index.html', 'utf8');
const source = html.slice(html.indexOf('window.editWorkerWagePayment ='), html.indexOf('window.changeWorkerGroup ='));
const payment = {
  source: 'wage-calculator', amount: 904000, createdAt: 1796187600000,
  calculation: {categoryId:'cat', categoryName:'Tiền Cắt', lines:[]}
};
const changes = {
  createdAt: payment.createdAt, note:'Đồ lớn',
  lines: [
    {group:'Đồ lớn', name:'Số Size', quantity:4, layers:356, unitPrice:1000, amount:1424000},
    {group:'Đồ lớn', name:'Số Lớp lẻ', quantity:384, layers:0, unitPrice:1000, amount:384000}
  ]
};
function setup(override={}, online=true) {
  const window = {cloudConnected:online};
  const data = {workers:{a:{name:'An', payments:{p:{...structuredClone(payment), ...override}}}}};
  const transaction = async (path, change) => {
    assert.equal(path, 'kho_hang/luong');
    return {committed:!!change(data)};
  };
  new Function('window','database','ref','push','runTransaction','canon',source)(
    window, {}, (_,path)=>path, ()=>({key:'h'}), transaction, JSON.stringify
  );
  return {data, save:(edit=changes)=>window.editWorkerWagePayment('a','p',payment,edit)};
}
test('Sửa tiền cắt giữ mã khoản, cập nhật chi tiết và lịch sử cùng lúc', async()=>{
  const {data,save}=setup();
  assert.equal(await save(),1808000);
  assert.deepEqual(Object.keys(data.workers.a.payments),['p']);
  const updated=data.workers.a.payments.p;
  assert.equal(updated.amount,1808000);
  assert.deepEqual(updated.calculation.lines,changes.lines);
  assert.equal(data.history.h.type,'edit');
  assert.equal(data.history.h.pid,'p');
  assert.equal(data.history.h.before,904000);
  await assert.rejects(save(),/đã thay đổi/);
});
test('Từ chối ghi đè phiếu nhập, dữ liệu mới hơn, số sai hoặc mất kết nối', async()=>{
  for(const override of [{receiptId:'NK1'},{amount:3000},{source:'manual'}]){
    const {data,save}=setup(override);
    await assert.rejects(save());
    assert.equal(data.history,undefined);
  }
  await assert.rejects(setup({},false).save(),/kết nối/);
  await assert.rejects(setup().save({...changes,lines:[{...changes.lines[0],amount:5}]}));
});
