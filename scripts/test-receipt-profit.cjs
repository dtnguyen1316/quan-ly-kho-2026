const test = require('node:test');
const assert = require('node:assert/strict');
const html = require('node:fs').readFileSync('index.html','utf8');
const data = JSON.parse(html.split('id="profit-data">')[1].split('</script>')[0]);
const script = html.split('window.attachReceiptProfit=receiptProfit;')[0].split('<script>').pop();
const {priceRows,matchPrice,estimate} = new Function(script.slice(script.indexOf('const norm = name'),script.indexOf('function receiptProfitCalculator('))+'return {priceRows,matchPrice,estimate}')();
const choices = priceRows(data,{});

test('Gái đùi nơ và dây dùng đúng giá và chi phí Gái ko nút theo size L',()=>{
  for(const kind of ['NƠ','DÂY']){
    for(const size of [0,1,10,18]){
      const expected=choices.find(c=>c.sheet==='Gái ko nút'&&c.label==='L'+size);
      assert.ok(expected);
      assert.equal(matchPrice('GÁI ĐÙI '+kind+size,choices),expected);
    }
  }
  assert.equal(matchPrice('GAI DUI DAY L12',choices),matchPrice('GÁI LCT12',choices));
  assert.equal(matchPrice('GÁI ĐÙI NƠ19',choices),undefined);
});

test('TD Thú và lửng lớn lấy giá theo dòng tương ứng của Tole Lớn',()=>{
  for(const [name,label] of [
    ['TD Thú Babydoll XL','Babydoll Dài TD'],
    ['TD Thú 5 NÚT LÁ SEN M','Tole Lớn'],
    ['TD Thú S','Tole Lớn'],
    ['LỬNG LỚN 00','Tole Lớn Lửng CT'],
    ['Lửng lớn bông XL','Tole Lớn Lửng CT'],
    ['Lửng dây lớn 3','Tole Lớn Lửng CT']
  ]){
    const rate=matchPrice(name,choices);
    assert.equal(rate.sheet,'Tole Lớn 2');
    assert.equal(rate.label,label);
  }
  assert.equal(matchPrice('LỬNG Ren 4 nút TN1',choices),undefined);
});

test('Profit uses final stock units once and charges fabric once across products',()=>{
  const rate=matchPrice('TRAI TN0',choices);
  assert.equal(rate.key,'L0');
  assert.equal(rate.sheet,'Trai');
  const lines=[{rate,qty:1100,occurrences:2},{rate,qty:1200}];
  assert.deepEqual(estimate(lines,10,23000),{
    qty:2300,length:980,fabricCost:22540000,revenue:48300000,sew:19550000,cost:42090000,profit:6210000,perUnit:2700
  });
  assert.equal(estimate(lines,0,23000).profit,28750000);
  assert.equal(estimate(lines,1.25,20000).fabricCost,2450000);
  assert.equal(estimate(lines,15,23000).profit,-5060000);
});

test('Profit uses sheet overrides and leaves missing rates for review',()=>{
  const custom=priceRows(data,{Trai:{c:{16:'9000'},p:{16:'25000'}}});
  assert.equal(estimate([{qty:1,rate:matchPrice('TRAI TN0',custom)}],0,23000).profit,16000);
  assert.equal(matchPrice('GÁI LCT10',choices).key,'L10');
  assert.equal(matchPrice('GÁI NÚT QDTN3',choices).key,'DNT3');
  assert.equal(matchPrice('GÁI ĐÙI TN16',choices).price,51000);
  assert.equal(matchPrice('TRAI LTN1',choices),undefined);
  assert.equal(estimate([{qty:1,rate:matchPrice('Không rõ',choices)}],1,23000),null);
  assert.equal(estimate([{qty:1,rate:choices[0]}],1,NaN),null);
});

test('Giá bán cũ tăng một lần, giữ chi phí và giá sửa sau đó',()=>{
  const upgrade = new Function('window',html.split('window.upgradeProfitPrices =')[1].split('</script>')[0]
    .replace('function(data, state)', 'return function(data, state)'))({});
  const state=Object.fromEntries(Object.keys(data).map(k=>[k,{p:{0:'26000'},c:{0:'8000'}}]));
  upgrade(data,state);
  for(const k of Object.keys(data)){
    assert.equal(state[k].p[0],'27000');
    assert.equal(state[k].c[0],'8000');
  }
  state.Trai.p[0]='31000';
  upgrade(data,state);
  assert.equal(state.Trai.p[0],'31000');
  assert.equal(state['Gái ko nút'].p[0],'27000');
});
