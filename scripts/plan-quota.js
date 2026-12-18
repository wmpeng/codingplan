(function (root, factory) {
  const api = factory(
    root.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null),
    root.NumberDisplay || (typeof require === 'function' ? require('./number-display.js') : null),
    root.EntityData || (typeof require === 'function' ? require('./entity-data.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PlanQuota = api;
})(globalThis, function (UI, Numbers, EntityData) {
  'use strict';
  const esc = UI.escapeHtml;
  const Value = globalThis.ComparisonValue || require('./comparison-value.js');
  const Directory = globalThis.PlanDirectory || require('./plan-directory.js');
  const windows = [
    ['fiveHourTokenInM', '5 小时'],
    ['weeklyTokenInM', '每周'],
    ['monthlyTokenInM', '每月'],
  ];
  const known = (value) => value === 'unlimited' || Numbers.finite(value) !== null;
  function cycleSort(sort, key) {
    if (!windows.some(([field]) => field === key)) return null;
    return sort?.key !== key
      ? { key, direction: 'asc' }
      : sort.direction === 'asc'
        ? { key, direction: 'desc' }
        : null;
  }
  function rows(plan, context, state, sort) {
    const selected = state.modelSlugs;
    const { models } = Directory.orderedModels(
      plan.supportedModels || EntityData.supportedModels(context, [plan]),
      context,
      state
    );
    const order = new Map(models.map((model, index) => [model.slug, index]));
    const rank = (row) => order.get(row.modelSlug) ?? order.size;
    const items = (context.relationsByPlanSlug.get(plan.slug) || [])
      .filter((row) => !selected?.length || selected.includes(row.modelSlug))
      .sort((a, b) => rank(a) - rank(b) || EntityData.tierOrder(a, b));
    if (!windows.some(([key]) => key === sort?.key)) return items;
    const value = (row) =>
      row.usage?.[sort.key] === 'unlimited' ? Infinity : Numbers.finite(row.usage?.[sort.key]);
    return items.sort((a, b) => {
      const av = value(a),
        bv = value(b);
      if (av === null || bv === null) return av === bv ? 0 : av === null ? 1 : -1;
      return (av < bv ? -1 : av > bv ? 1 : 0) * (sort.direction === 'desc' ? -1 : 1);
    });
  }
  function render(
    plan,
    context,
    state,
    { notesOpen = false, sort = null, usdToCnyRate, priceBasis, evidence = '' } = {}
  ) {
    const items = rows(plan, context, state, sort);
    const values = new Map(
      Value.selected(plan, context, state, usdToCnyRate, priceBasis).map((point) => [
        point.slug,
        point,
      ])
    );
    const columns = windows.filter(
      ([key]) => key === 'monthlyTokenInM' || items.some((row) => known(row.usage?.[key]))
    );
    const requestQuota = ['fiveHours', 'weekly', 'monthly']
      .map((key, index) => {
        const value = plan.requestQuota?.[key];
        return known(value)
          ? `<span>${windows[index][1]} <strong>${esc(value === 'unlimited' ? '无限制' : Numbers.count(value))}</strong> 次</span>`
          : '';
      })
      .filter(Boolean)
      .join('');
    const notes = new Map();
    const body = items
      .map((row) => {
        const presentation = EntityData.billingPresentation(
          context.modelBySlug.get(row.modelSlug),
          row
        );
        const note = (row.note || '').trim();
        if (note && note !== (plan.note || '').trim()) {
          if (!notes.has(note)) notes.set(note, []);
          notes.get(note).push(presentation.relationLabel);
        }
        return `<tr data-quota-relation="${esc(row.slug)}"><th scope="row"><span>${esc(presentation.modelName)}</span>${presentation.tierLabel ? `<small>${esc(presentation.tierLabel)}</small>` : ''}</th>${columns.map(([key]) => `<td data-quota-window="${key}"${known(row.usage?.[key]) ? ' class="is-known-quota"' : ''}>${esc(Numbers.tokenAmount(row.usage?.[key], state.tokenUnit, '未知'))}${Numbers.finite(row.usage?.[key]) !== null ? ` ${esc(Numbers.tokenUnit(state.tokenUnit))}` : ''}</td>`).join('')}<td data-plan-value="${esc(row.slug)}">${Value.detail(values.get(row.slug))}</td></tr>`;
      })
      .join('');
    const table = items.length
      ? `<div class="plan-quota-table-scroll" tabindex="0" role="region" aria-label="额度与价值明细，可横向滚动"><table class="plan-quota-table" aria-label="${esc(plan.platformName + ' ' + plan.name)} Token 额度明细"><thead><tr><th scope="col">模型 / 档位</th>${columns
          .map(([key, label]) => {
            const active = sort?.key === key;
            const action = !active
              ? '升序排列'
              : sort.direction === 'asc'
                ? '降序排列'
                : '恢复默认顺序';
            return `<th scope="col" aria-sort="${active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}"><button type="button" class="table-sort-button${active ? ' is-active-sort' : ''}" data-plan-quota-sort="${key}" aria-label="${label}额度：${action}">${label}</button></th>`;
          })
          .join('')}<th scope="col">月价值</th></tr></thead><tbody>${body}</tbody></table></div>`
      : '<p class="plan-quota-empty">暂无所选模型的 Token 额度明细。</p>';
    const explanation = [
      plan.note ? `<p>${UI.formatInlineMarkdown(plan.note)}</p>` : '',
      ...[...notes].map(
        ([note, names]) =>
          `<div><strong>${esc(names.join('、'))}</strong><p>${UI.formatInlineMarkdown(note)}</p></div>`
      ),
    ].join('');
    return `${requestQuota ? `<div class="plan-quota-requests"><span>请求额度</span>${requestQuota}</div>` : ''}${table}<div class="plan-quota-footer">${items.length ? '<span>各模型参考额度不相加。</span>' : ''}<a href="${esc(UI.route('pricing', { platform: plan.platformSlug, plan: plan.slug }))}">完整价格与额度 →</a>${evidence}</div>${explanation ? `<details class="plan-quota-notes" data-plan-quota-notes="${esc(plan.slug)}"${notesOpen ? ' open' : ''}><summary>额度说明与限制</summary><div>${explanation}</div></details>` : ''}`;
  }
  return { rows, render, cycleSort };
});
