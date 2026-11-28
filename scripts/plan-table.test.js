const test = require('node:test');
const assert = require('node:assert/strict');
const Table = require('./plan-table.js');

const plan = {
  slug: 'standard',
  platformSlug: 'minimax',
  platformName: 'MiniMax',
  name: '标准套餐',
  action: 'https://example.com/buy',
  planStatus: 'open',
  firstMonthPrice: 0,
  currency: '¥',
  supportedModels: [{ slug: 'model', name: '模型' }],
};
const selection = (row) => ({
  visible: [row],
  featured: new Set(['standard']),
  pinned: new Set(['standard']),
  effectiveState: { tokenUnit: 'yi' },
});
const cell = (html, key) =>
  html.match(new RegExp(`<td data-plan-col="${key}">([\\s\\S]*?)<\\/td>`))[1];

test('平台、首月价与套餐分列，前置按钮仍置顶套餐，平台和套餐链接各自保留语义', () => {
  const html = Table.rowsHtml(selection(plan), {});
  const platform = cell(html, 'platform'),
    identity = cell(html, 'identity');
  assert.deepEqual(
    [...html.matchAll(/<td(?: class="[^"]*")? data-plan-col="([^"]+)"/g)]
      .slice(0, 4)
      .map((match) => match[1]),
    ['platform', 'identity', 'rating', 'firstMonthPrice']
  );
  assert.match(platform, /data-plan-pin="standard"/);
  assert.ok(platform.indexOf('data-plan-pin') < platform.indexOf('data-platform-detail'));
  assert.match(platform, /href="\/platforms\/minimax\/" data-platform-detail="minimax"/);
  assert.match(platform, />MiniMax<\/a>/);
  assert.doesNotMatch(platform, /target="_blank"/);
  assert.match(identity, /href="https:\/\/example.com\/buy" target="_blank"/);
  assert.match(identity, /aria-label="开通 MiniMax 标准套餐"/);
  assert.match(identity, />标准套餐 <svg/);
  assert.doesNotMatch(identity, /data-plan-pin|>MiniMax/);
  assert.match(identity, /data-plan-featured-badge/);
  assert.match(cell(html, 'firstMonthPrice'), /¥0/);
  assert.match(html, /<td colspan="7">/);
  assert.match(Table.rowsHtml(selection(plan), {}, { showAllColumns: true }), /colspan="14"/);
});

test('下架或缺失开通地址只移除套餐购买链接，平台详情仍可查看', () => {
  for (const row of [
    { ...plan, planStatus: 'delisted' },
    { ...plan, action: '' },
  ]) {
    const html = Table.rowsHtml(selection(row), {});
    assert.match(cell(html, 'platform'), /data-platform-detail="minimax"/);
    assert.doesNotMatch(cell(html, 'identity'), /<a /);
    assert.match(cell(html, 'identity'), /<strong class="plan-title">标准套餐<\/strong>/);
  }
  const restricted = Table.rowsHtml(selection({ ...plan, planStatus: 'restricted' }), {});
  assert.match(cell(restricted, 'identity'), /aria-label="去官网查看 MiniMax 标准套餐"/);
  assert.match(cell(restricted, 'identity'), /data-plan-status="restricted"/);
});
