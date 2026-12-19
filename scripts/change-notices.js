(function (root, factory) {
  const api = factory(
    root.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null),
    root.CodingPlanHelp || (typeof require === 'function' ? require('./ui-help.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ChangeNotices = api;
})(globalThis, function (UI, Help) {
  'use strict';
  const esc = UI.escapeHtml;
  const dayFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const day = () => dayFormat.format(new Date());
  const url = (record) => '/updates/#change-' + encodeURIComponent(record.slug);
  function matches(target, scope) {
    // Platform summaries include their plans; a plan/point never inherits a sibling's notice.
    if (scope.type === 'platform')
      return target.type !== 'model' && (Array.isArray(scope.platformSlug)
        ? scope.platformSlug.includes(target.platformSlug)
        : target.platformSlug === scope.platformSlug);
    if (target.type === 'model')
      return scope.type === 'point' && target.modelSlug === scope.modelSlug;
    if (target.platformSlug !== scope.platformSlug) return false;
    if (target.type === 'platform') return true;
    if (target.planSlug !== scope.planSlug) return false;
    if (target.type === 'plan') return true;
    return (
      target.type === 'plan_model' && (scope.type === 'plan' || target.planModelSlug === scope.slug)
    );
  }
  function archived(record, today = day()) {
    return record.effectiveTime.type !== 'date' && !!record.archiveOn && record.archiveOn <= today;
  }
  function select(catalog, scope, today = day()) {
    return (catalog?.changes || [])
      .filter(
        (record) =>
          record.officialStatus === 'announced' &&
          !archived(record, today) &&
          record.targets.some((target) => matches(target, scope))
      )
      .sort(
        (a, b) =>
          (a.effectiveTime.date || '9999').localeCompare(b.effectiveTime.date || '9999') ||
          a.slug.localeCompare(b.slug)
      );
  }
  function timing(record) {
    const time = record.effectiveTime;
    if (time.type === 'date') return `计划生效 ${time.date}`;
    return time.type === 'relative' ? '' : '生效日期未公布';
  }
  function field(record) {
    const types = new Set(record.changes.map((change) => change.type));
    if (types.size !== 1) return 'general';
    return { price: 'price', quota: 'quota', model_support: 'models' }[[...types][0]] || 'general';
  }
  function item(record, options = {}) {
    const time = timing(record);
    const title = options.popover
      ? esc(record.title)
      : `<a href="${url(record)}">${esc(record.title)} <span aria-hidden="true">→</span></a>`;
    const tag = options.popover ? 'span' : 'article',
      line = options.popover ? 'span' : 'p',
      heading = options.popover ? 'strong' : 'h3';
    const diff = record.changes
      .map(
        (change) =>
          `<${line}>${esc(`${change.label}：${change.before} → ${change.after}`)}</${line}>`
      )
      .join('');
    const scope = options.showTargets
      ? `<${line} class="change-notice-scope">涉及：${esc([...new Set(record.targets.map((target) => target.label))].join('、'))}</${line}>`
      : '';
    return (
      `<${tag} class="change-notice" data-change-notice="${esc(record.slug)}"${record.archiveOn ? ` data-change-archive-on="${esc(record.archiveOn)}"` : ''}${record.effectiveTime.type === 'date' ? ` data-change-date="${esc(record.effectiveTime.date)}"` : ''}>` +
      `<${heading}>${title}</${heading}>${time ? `<${line} class="change-notice-time">${esc(time)}</${line}>` : ''}` +
      `${diff}${record.audience ? `<${line} class="change-notice-audience">适用：${esc(record.audience)}</${line}>` : ''}${scope}` +
      `${options.popover ? `<a href="${url(record)}">查看详情 →</a>` : ''}</${tag}>`
    );
  }
  function info(records, id, options = {}) {
    if (!records.length) return '';
    const label =
      records.length === 1 ? `${records[0].title} · 变更预告` : `${records.length} 项变更预告`;
    return Help.html(id, label, '', {
      icon: 'info',
      contentHtml: `<span class="change-info-items">${records.map((record) => item(record, { ...options, popover: true, showTargets: true })).join('')}</span>`,
    });
  }
  function forField(catalog, scope, key, options = {}) {
    const today = options.today ?? day();
    let records = (options.records ?? select(catalog, scope, today)).filter((record) => field(record) === key);
    if (options.seen) {
      records = records.filter((record) => !options.seen.has(scope.planSlug + ':' + record.slug));
      records.forEach((record) => options.seen.add(scope.planSlug + ':' + record.slug));
    }
    return info(
      records,
      ['change-info', scope.type, scope.planSlug || scope.platformSlug, scope.slug, key]
        .filter(Boolean)
        .join('-'),
      { today }
    );
  }
  function platformInfo(catalog, platformSlug) {
    return info(
      select(catalog, { type: 'platform', platformSlug }),
      'change-info-platform-' + platformSlug
    );
  }
  function section(catalog, platformSlug, options = {}) {
    const records = select(catalog, { type: 'platform', platformSlug }, options.today);
    return records.length
      ? `<div class="change-notice-list" data-change-notices>${records.map((record) => item(record, { ...options, showTargets: false })).join('')}</div>`
      : '';
  }
  function updateDates(doc, today = day()) {
    doc.querySelectorAll('[data-change-notice]').forEach((element) => {
      element.hidden =
        !!element.dataset.changeArchiveOn &&
        !element.dataset.changeDate &&
        element.dataset.changeArchiveOn <= today;
    });
    doc.querySelectorAll('.ui-help--info').forEach((wrap) => {
      if (!wrap.querySelector('[data-change-notice]')) return;
      const visible = [...wrap.querySelectorAll('[data-change-notice]')].filter(
        (element) => !element.hidden
      );
      wrap.hidden = !visible.length;
      const button = wrap.querySelector('.ui-help-button'),
        content = wrap.querySelector('.ui-help-content');
      if (!visible.length) {
        if (content?.hasAttribute('data-ui-help-open'))
          content.dispatchEvent(new Event('codingplan:close-help', { bubbles: true }));
      } else {
        const label =
          visible.length === 1
            ? `${visible[0].querySelector('h3,strong').textContent} · 变更预告`
            : `${visible.length} 项变更预告`;
        button?.setAttribute('aria-label', label);
        content?.setAttribute('aria-label', label);
      }
    });
    doc.querySelectorAll('[data-change-notices]').forEach((list) => {
      list.hidden = ![...list.querySelectorAll('[data-change-notice]')].some(
        (element) => !element.hidden
      );
      const section = list.closest('.guide-section');
      if (section) {
        section.hidden = list.hidden;
        doc.querySelectorAll(`a[href="#${section.id}"]`).forEach((link) => {
          link.hidden = list.hidden;
        });
      }
    });
  }
  if (typeof document !== 'undefined') {
    const refresh = () => updateDates(document);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
    else refresh();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refresh();
    });
    setInterval(refresh, 60000);
  }
  return {
    day,
    url,
    matches,
    archived,
    select,
    timing,
    field,
    item,
    info,
    forField,
    platformInfo,
    section,
    updateDates,
  };
});
