const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('./number-display.js');
const M = require('./model-comparison-core.js');
const F = require('./filter-state.js');

test('官方分项参考价保留小数精度、零价和未知，不影响套餐价格格式', () => {
  assert.equal(N.referencePrice(0.125, '$'), '$0.125');
  assert.equal(N.referencePrice(0.001, '¥'), '¥0.001');
  assert.equal(N.referencePrice(0, '$'), '$0');
  assert.equal(N.referencePrice(null, '$'), '未知');
  assert.equal(N.referencePrice(-1, '$'), '未知');
  assert.equal(N.referencePrice(0.00000125, '$'), '$0.00000125');
  assert.equal(N.referencePrice(1e-10, '$'), '<$0.00000001');
  assert.equal(N.referencePrice(0.123456789, '$'), '$0.12345679');
  assert.equal(N.monthlyFee(0.123456789, '$'), '$0.123');
});

test('非价格的额度、次数和金额按数值分段，不再保留特殊尾数', () => {
  const samples = [
    [1234.56, '1,235'],
    [100.1, '100'],
    [100.5, '101'],
    [100.9, '101'],
    [100.99, '101'],
    [199.9, '200'],
    [199.99, '200'],
    [1999.9, '2,000'],
    [1999.99, '2,000'],
    [199.89, '200'],
    [199.91, '200'],
    [199.89999, '200'],
    [199.98999, '200'],
    [199.99001, '200'],
    [100, '100'],
    [99, '99'],
    [99.999, '100'],
    [12.5, '12.5'],
    [1.005, '1.01'],
    [0.016, '0.016'],
    [0.01, '0.01'],
    [0.00123456, '0.00123'],
    [0.000123456, '0.000123'],
    [0.001, '0.001'],
    [0.0001, '0.0001'],
    [0.00999999, '0.01'],
    [0.000999999, '0.001'],
    [0.00009999, '0.0001'],
    [1e-12, '0.000000000001'],
    [0, '0'],
    [-0, '0'],
  ];
  for (const [value, expected] of samples) {
    for (const formatter of [N.tokens, N.count, N.amount]) assert.equal(formatter(value), expected);
  }
});

test('小额价格最多三位有效数字，满一的非整数价格保留两位小数', () => {
  for (const [value, expected] of [
    [0, '0'],
    [-0, '0'],
    [199, '199'],
    [1234, '1,234'],
    [199.9, '199.90'],
    [199.99, '199.99'],
    [283.2, '283.20'],
    [289.52, '289.52'],
    [579.92, '579.92'],
    [1234.56, '1,234.56'],
    [1.005, '1.01'],
    [99.999, '100.00'],
    [199.89999, '199.90'],
    [0.0012, '0.0012'],
    [0.0001, '0.0001'],
    [1e-12, '0.000000000001'],
  ]) {
    assert.equal(N.price(value), expected);
    assert.equal(N.unitPrice(value), '¥' + expected);
    assert.equal(N.monthlyFee(value, '$'), '$' + expected);
  }
});

test('单位换算后分别应用价格与非价格规则，保留负数和字符串语义', () => {
  assert.equal(N.amount(-199.9), '-200');
  assert.equal(N.tokens(-199.99), '-200');
  assert.equal(N.unitPrice(-199.99), '—');
  assert.equal(N.monthlyFee('199.9000', '$'), '$199.90');
  assert.equal(N.monthlyFee('199.9900', '$'), '$199.99');
  assert.equal(N.tokenAmount(19990, 'yi'), '200');
  assert.equal(N.tokenPrice(199.99, 'M'), '¥199.99');
  assert.equal(N.tokenPrice(1.9999, 'yi'), '¥199.99');
  assert.equal(N.tokenPrice(0.0012, 'M'), '¥0.0012');
  assert.equal(N.tokenPrice(0.0012, 'B'), '¥1.20');
});

test('不适用、未知、不限量和真实零保持独立含义', () => {
  assert.equal(N.monthlyFee('不适用'), '不适用');
  assert.equal(N.unitPrice('不适用'), '不适用');
  for (const value of [null, undefined, '', ' ', false, NaN, Infinity, 'unknown', {}]) {
    assert.equal(N.unitPrice(value), '—');
    assert.equal(N.price(value), '—');
    assert.equal(N.tokens(value), '—');
  }
  assert.equal(N.tokens('unlimited'), '不限量');
  assert.equal(N.unitPrice(-1), '—');
  assert.equal(N.price(-1), '—');
  assert.equal(N.tokens('unknown', '未知'), '未知');
  assert.equal(N.monthlyFee(0, '$'), '$0');
});

test('单位换算后格式化，范围使用实际端点，原始数值不变', () => {
  const values = [0.10094, 0.6107, null, 'unknown'];
  assert.equal(
    N.range(values, (value) => N.tokenPrice(value, 'yi')),
    '¥10.09～¥61.07'
  );
  assert.deepEqual(values, [0.10094, 0.6107, null, 'unknown']);
  assert.equal(N.range([1.931, 1.932], N.tokens), '1.93');
  assert.equal(N.range([null, 'unknown'], N.tokens), null);
  const priceEnd = (value) => N.unitPrice(value, '');
  assert.equal(N.range([10.09, 61.07], N.unitPrice, priceEnd), '¥10.09～61.07');
  assert.equal(N.range([0, 0.00001], N.unitPrice, priceEnd), '¥0～0.00001');
  assert.equal(N.tokenAmount(1.23456, 'B'), '0.00123');
  assert.equal(M.formatTokenAmount(12345, 'M'), '12,345M');
  assert.equal(M.formatUnitPrice(0, 'M'), '¥0 / M');
  assert.equal(M.formatUnitPrice(0.0001, 'M'), '¥0.0001 / M');
  assert.equal(
    M.formatApiPricing({ inputPerM: 0, cachePerM: null, outputPerM: 1.2 }),
    '输入 ¥0 · 缓存 — · 输出 ¥1.20 / M'
  );
  const plan = {
    monthlyTokenOptions: [
      { modelSlug: 'm', value: 193.2 },
      { modelSlug: 'm', value: 1170 },
    ],
  };
  assert.equal(F.formatMonthlyTokens(plan, F.normalizeState({ tokenUnit: 'yi' })), '1.93–11.7 亿');
});

test('月额度汇总区分未收录、未知、零、部分与不限量', () => {
  assert.equal(N.quotaRange([], 'M'), '未收录');
  assert.equal(N.quotaRange([null, undefined], 'M'), '未知');
  assert.equal(N.quotaRange([0, 0], 'M'), '0 M');
  assert.equal(N.quotaRange([100, 200, null], 'yi'), '1–2 亿（部分）');
  assert.equal(N.quotaRange(['unlimited'], 'M'), '不限量');
  assert.equal(N.quotaRange(['unlimited', null], 'M'), '不限量（部分）');
  assert.equal(N.quotaRange([200, 'unlimited', 0, null], 'M'), '0 M–不限量（部分）');
  assert.equal(N.quotaRange([100, 200], 'yi', { compact: true }), '1～2亿');
});
