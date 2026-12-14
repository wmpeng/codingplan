(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.NumberDisplay = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const small = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });
  const quantity = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: true });
  const decimal = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: true,
  });
  function finite(value) {
    if (value == null || typeof value === 'boolean' || (typeof value === 'string' && !value.trim()))
      return null;
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const number = Number(value);
    return Number.isFinite(number) ? (number === 0 ? 0 : number) : null;
  }
  function format(value, unknown = '—') {
    const number = finite(value);
    if (number === null) return unknown;
    const magnitude = Math.abs(number);
    if (magnitude < 1) return small.format(number);
    return (magnitude >= 100 ? integer : quantity).format(number);
  }
  const tokens = (value, unknown) => (value === 'unlimited' ? '不限量' : format(value, unknown));
  function percentage(value) {
    const number = finite(value);
    if (number === null) return '—';
    const magnitude = Math.abs(number);
    const text = magnitude >= 0.01 && magnitude < 100 && !Number.isInteger(number)
      ? decimal.format(number) : format(number);
    return text + '%';
  }
  const count = format;
  const amount = format;
  function price(value, unknown = '—') {
    const number = finite(value);
    if (number === null || number < 0) return unknown;
    if (number < 1) return small.format(number);
    return (Number.isInteger(number) ? integer : decimal).format(number);
  }
  function money(value, currency, unknown) {
    if (value === '不适用') return value;
    const number = finite(value);
    if (number === null || number < 0) return unknown;
    return `${currency}${price(number)}`;
  }
  const unitPrice = (value, currency = '¥', unknown = '—') => money(value, currency, unknown);
  const monthlyFee = (value, currency = '¥', unknown = '—') => money(value, currency, unknown);
  // Raw reference quotes can be smaller than 0.01; keep their published precision.
  const referenceDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });
  function referencePrice(value, currency = '¥', unknown = '未知') {
    const number = finite(value);
    if (number === null || number < 0) return unknown;
    if (number > 0 && number < 1e-8) return `<${currency}0.00000001`;
    return `${currency}${referenceDecimal.format(number)}`;
  }
  const tokenFactor = (unit) => (unit === 'B' ? 1000 : unit === 'yi' ? 100 : 1);
  const tokenUnit = (unit) => (unit === 'B' ? 'B' : unit === 'yi' ? '亿' : 'M');
  function tokenAmount(value, unit, unknown) {
    if (value === 'unlimited') return tokens(value);
    const number = finite(value);
    return tokens(number === null ? null : number / tokenFactor(unit), unknown);
  }
  // 汇总同一范围的不同档位，保留无上限和未公布两种独立状态。
  function quotaRange(values, unit, { compact = false } = {}) {
    if (!values.length) return '未收录';
    const known = values.map(finite).filter(n => n !== null && n >= 0);
    const unlimited = values.filter(v => v === 'unlimited').length;
    const partial = known.length + unlimited < values.length ? '（部分）' : '';
    if (!known.length) return unlimited ? '不限量' + partial : '未知';
    const low = tokenAmount(Math.min(...known), unit);
    const high = tokenAmount(Math.max(...known), unit);
    const text = low === high || unlimited ? low : low + (compact ? '～' : '–') + high;
    return text + (compact ? '' : ' ') + tokenUnit(unit) + (unlimited ? '–不限量' : '') + partial;
  }
  function tokenPrice(value, unit, unknown) {
    const number = finite(value);
    return unitPrice(number === null ? null : number * tokenFactor(unit), '¥', unknown);
  }
  function range(values, formatter, endFormatter = formatter) {
    const known = values.map(finite).filter((value) => value !== null && value >= 0);
    if (!known.length) return null;
    const min = formatter(Math.min(...known)),
      max = formatter(Math.max(...known));
    return min === max ? min : `${min}～${endFormatter(Math.max(...known))}`;
  }
  return {
    finite,
    tokens,
    count,
    percentage,
    amount,
    price,
    unitPrice,
    monthlyFee,
    referencePrice,
    tokenFactor,
    tokenUnit,
    tokenAmount,
    quotaRange,
    tokenPrice,
    range,
  };
});
