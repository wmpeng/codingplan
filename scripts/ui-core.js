(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CodingPlanUI = api;
})(globalThis, function () {
  'use strict';
  // 只归一化用于匹配的副本，保留输入框、URL 和业务标识的原值。
  function searchKey(value) {
    const text = String(value ?? '')
      .trim()
      .toLowerCase();
    return text.replace(/[\s._‐‑–—-]+/g, '') || text;
  }
  // text 已由 searchKey 归一化。先检查原有字段，别名只记新增的命中。
  function platformMatch(row, text, scope = 'platform') {
    const platform = row.searchPlatform || row;
    const name = row.platformName || platform.name;
    const slug = row.platformSlug || platform.slug;
    if (!text || searchKey(name).includes(text)) return { kind: 'name' };
    if (scope === 'price') {
      if (searchKey(`${name} ${row.planName} ${row.modelName} ${row.relationLabel}`).includes(text))
        return { kind: 'other' };
    } else if (scope === 'plan' &&
      (searchKey(`${name} ${row.name}`).includes(text) || searchKey(row.slug).includes(text))) {
      return { kind: 'other' };
    }
    if (searchKey(slug).includes(text)) return { kind: 'slug' };
    const exact = (word) => searchKey(word) === text;
    const latin = /[a-z]/.test(text);
    const alias =
      platform.aliases?.find(exact) ||
      (scope !== 'price' && platform.modelAliases?.find(exact)) ||
      (text.length >= (latin ? 3 : 2) &&
        platform.aliases?.find((word) =>
          latin ? searchKey(word).startsWith(text) : searchKey(word).includes(text)
        ));
    return alias ? { kind: 'alias', alias, slug } : null;
  }
  const escapeHtml = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
  const escapeHtmlPreserveBreaks = (value) =>
    escapeHtml(String(value ?? '').replace(/\r\n?/g, '\n')).replace(/\n/g, '<br>');
  function sanitizeUrl(value, fallback = null) {
    const url = typeof value === 'string' ? value.trim() : '';
    return /^(https?:\/\/|\/(?!\/))/i.test(url) ? url : fallback;
  }
  function formatInlineMarkdown(text) {
    if (text === null || text === undefined) return '';
    const linkPlaceholders = [];
    const withLinkPlaceholders = String(text).replace(
      /\[([^\]]+)\]\(([^\s)]+)\)/g,
      (match, label, url) => {
        const safeUrl = sanitizeUrl(url);
        if (!safeUrl) return match;
        const external = /^https?:\/\//i.test(safeUrl);
        const placeholder = `__INLINE_MD_LINK_${linkPlaceholders.length}__`;
        linkPlaceholders.push(
          external
            ? `<a href="${escapeHtml(safeUrl)}" target="_blank">${escapeHtml(label)}</a>`
            : `<a href="${escapeHtml(safeUrl)}">${escapeHtml(label)}</a>`
        );
        return placeholder;
      }
    );
    let formatted = escapeHtml(withLinkPlaceholders);
    formatted = formatted.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    formatted = formatted.replace(/__INLINE_MD_LINK_(\d+)__/g, (_, index) => {
      return linkPlaceholders[Number(index)] || '';
    });
    return formatted;
  }
  function formatInlineMarkdownPreserveBreaks(text) {
    return formatInlineMarkdown(text)
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n/g, '<br>');
  }
  function route(page, params = {}) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (value != null && value !== '') query.set(key, value);
    return `/${page}/${query.size ? '?' + query : ''}`;
  }
  const statusLabels = Object.freeze({
    open: '可以购买',
    restricted: '购买受限',
    delisted: '已下架',
  });
  // Keep storage mechanics shared; each directory owns its key and ordering policy.
  function pinStore(key, normalize) {
    const sanitizePins = (ids, items) => {
      const valid = new Set(items.map((item) => item.slug));
      return [
        ...new Set(
          (Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && valid.has(id))
        ),
      ];
    };
    const readPins = (storage, items) => {
      try {
        const ids = JSON.parse(storage.getItem(key));
        return normalize ? normalize(ids) : sanitizePins(ids, items);
      } catch (_) {
        return [];
      }
    };
    const writePins = (storage, ids) => {
      try {
        storage.setItem(key, JSON.stringify(normalize ? normalize(ids) : ids));
        return true;
      } catch (_) {
        return false;
      }
    };
    const subscribe = (refresh) => {
      const onStorage = (event) => {
        if (event.key === key || event.key === null) refresh();
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    };
    return { sanitizePins, readPins, writePins, subscribe };
  }
  // Geometry only: callers retain their own opening, sizing and focus behavior.
  function anchoredPanelPosition({
    anchor,
    panel,
    viewport,
    minTop,
    gap = 8,
    inset = 14,
    preferredLeft = anchor.left,
  }) {
    return {
      left: Math.max(
        viewport.left + inset,
        Math.min(preferredLeft, viewport.left + viewport.width - panel.width - inset)
      ),
      top: Math.max(
        minTop,
        Math.min(anchor.bottom + gap, viewport.top + viewport.height - panel.height - inset)
      ),
    };
  }
  function modelGroupLabel(groups, id) {
    const group = (groups || []).find((group) => group.id === id);
    return group?.label || group?.title || '精选分组';
  }
  function modelPresetSlugs(groups = [], id = 'featured', models) {
    const order = { 'sota-models': 0, 'high-volume-models': 1 };
    const valid = models ? new Set(models.map((model) => model.slug)) : null;
    return [
      ...new Set(
        groups
          .filter((group) => group.enabled !== false && (id === 'featured' || group.id === id))
          .sort((a, b) => (order[a.id] ?? 2) - (order[b.id] ?? 2))
          .flatMap((group) => group.modelSlugs || [])
      ),
    ].filter((slug) => !valid || valid.has(slug));
  }
  function prioritizeFeaturedModels(models, groups = []) {
    const order = new Map(modelPresetSlugs(groups).map((slug, index) => [slug, index]));
    return [...models].sort(
      (a, b) => (order.get(a.slug) ?? order.size) - (order.get(b.slug) ?? order.size)
    );
  }
  function orderedModels(supported, context, selected = []) {
    const models = prioritizeFeaturedModels(supported, context.modelGroups);
    if (!selected?.length || selected.length >= context.models?.length)
      return { models, highlightCount: 0 };
    const order = new Map(selected.map((slug, index) => [slug, index]));
    const rank = (model) => order.get(model.slug) ?? order.size;
    models.sort((a, b) => rank(a) - rank(b));
    return { models, highlightCount: models.filter((model) => order.has(model.slug)).length };
  }

  function modelParams(selected, match) {
    if (!selected?.length) return {};
    if (selected.length === 1) return { model: selected[0] };
    return { models: selected.join(','), match: match === 'all' ? 'all' : null };
  }
  const externalLinkIcon =
    '<svg class="link-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>';
  const expandIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10 3H3v7M21 14v7h-7"></path></svg>';
  const collapseIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 3v7h7M3 14h7v7"></path></svg>';
  const closeIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18"></path></svg>';
  function pinIcon(pinned = false) {
    return `<svg viewBox="0 0 24 24" fill="${pinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`;
  }
  function pinButton({ pinned = false, label, className = '', attributes = {} } = {}) {
    const action = pinned ? '取消置顶' : '置顶';
    const data = Object.entries(attributes)
      .map(([key, value]) => {
        if (!/^data-[a-z][a-z0-9-]*$/.test(key)) throw new Error(`不支持的置顶按钮属性: ${key}`);
        return ` ${key}="${escapeHtml(value)}"`;
      })
      .join('');
    return `<button type="button" class="ui-icon-button ui-pin-button ${escapeHtml(className)}${pinned ? ' is-pinned' : ''}"${data} aria-pressed="${!!pinned}" aria-label="${escapeHtml(label || action)}" title="${action}">${pinIcon(pinned)}</button>`;
  }
  function columnsControl({ attribute, staticDisabled = false }) {
    if (!/^data-[a-z][a-z0-9-]*$/.test(attribute))
      throw new Error(`不支持的字段开关属性: ${attribute}`);
    return `<label class="plan-columns-control"><input type="checkbox" role="switch" ${attribute}${staticDisabled ? ' disabled data-static-disabled' : ''}><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.75" y="3.75" width="14.5" height="12.5" rx="1.5"/><path d="M7.5 4v12M12.5 4v12"/></svg><span class="plan-columns-text">更多字段</span><span class="plan-columns-switch" aria-hidden="true"></span></label>`;
  }
  function modelTags(labels, options = {}) {
    const models = Array.isArray(labels)
      ? labels.filter((name) => typeof name === 'string' && name.trim())
      : [];
    if (!models.length) return '';
    const modelLimit = options.limit == null ? models.length : Math.max(0, options.limit);
    const maxRows =
      Number.isInteger(options.maxRows) && options.maxRows > 0 ? options.maxRows : null;
    // Reserve a row for the toggle in the static fallback; layout restores fitting tags.
    const limit =
      maxRows && models.length > maxRows
        ? Math.min(modelLimit, Math.max(0, maxRows - 1))
        : modelLimit;
    const extra = Math.max(0, models.length - limit),
      expanded = !!options.expanded;
    const toggle = options.toggleAttribute || 'data-toggle-models';
    const tags = models
      .map(
        (name, index) =>
          `<span class="model-tag${index < options.highlightCount ? ' is-selected' : ''}"${index >= limit ? ` data-extra-model${expanded ? '' : ' hidden'}` : ''}>${escapeHtml(name)}</span>`
      )
      .join('');
    const button = extra
      ? `<button type="button" class="model-tag model-tag-more" ${toggle} data-extra-count="${extra}" aria-expanded="${expanded}"${options.id ? ` aria-controls="${escapeHtml(options.id)}"` : ''} aria-label="${expanded ? '收起额外模型' : `展开其余 ${extra} 个模型`}">${expanded ? '收起' : '+' + extra}</button>`
      : '';
    return `<div${options.id ? ` id="${escapeHtml(options.id)}"` : ''} class="ui-model-tags ${escapeHtml(options.className || '')}" data-model-tags${maxRows ? ` data-model-max-rows="${maxRows}" data-model-limit="${modelLimit}"` : ''} aria-label="${escapeHtml(options.ariaLabel || '支持模型')}">${tags}${button}</div>`;
  }
  const modelTagLayouts = new WeakMap();
  function fitModelTagRows(groups, force = false) {
    // Read widths first, then fit all changed groups in shared layout passes.
    const jobs = [];
    for (const group of groups) {
      const maxRows = Number(group.dataset.modelMaxRows),
        width = group.clientWidth;
      if (!maxRows || !width) continue;
      const tags = [...group.querySelectorAll('span.model-tag')],
        button = group.querySelector('.model-tag-more');
      if (!button || !tags.length) continue;
      const style = getComputedStyle(tags[0]),
        groupStyle = getComputedStyle(group);
      const signature = [
        width,
        maxRows,
        style.font,
        style.letterSpacing,
        groupStyle.columnGap,
        groupStyle.rowGap,
      ].join('|');
      if (!force && modelTagLayouts.get(group) === signature) continue;
      modelTagLayouts.set(group, signature);
      if (button.getAttribute('aria-expanded') === 'true') continue;
      const high = Math.min(tags.length, Number(group.dataset.modelLimit));
      jobs.push({ tags, button, maxRows, low: 0, high, shown: high });
    }
    function apply(job) {
      const { tags, button, shown } = job;
      tags.forEach((tag, index) => {
        const hidden = index >= shown;
        if (tag.hidden !== hidden) tag.hidden = hidden;
        if (tag.hasAttribute('data-extra-model') !== hidden)
          tag.toggleAttribute('data-extra-model', hidden);
      });
      const extra = tags.length - shown;
      button.hidden = !extra;
      button.dataset.extraCount = extra;
      if (button.textContent !== '+' + extra) button.textContent = '+' + extra;
      button.setAttribute('aria-label', `展开其余 ${extra} 个模型`);
    }
    function fits(job) {
      let rows = 0,
        bottom = -Infinity;
      for (const item of [...job.tags, job.button].filter((item) => !item.hidden)) {
        const box = item.getBoundingClientRect();
        if (box.top >= bottom - 1) rows++;
        bottom = Math.max(bottom, box.bottom);
        if (rows > job.maxRows) return false;
      }
      return true;
    }
    // Binary search the largest fitting prefix; never alternate writes and reads per tag.
    let pending = jobs;
    while (pending.length) {
      pending.forEach(apply);
      const results = pending.map(fits);
      pending = pending.filter((job, index) => {
        if (results[index]) job.low = job.shown;
        else job.high = job.shown - 1;
        job.shown = Math.ceil((job.low + job.high) / 2);
        return job.low < job.high;
      });
    }
    jobs.forEach(apply);
  }
  function observeModelTagRows(host) {
    const observed = new Set();
    const refresh = (force = false) => {
      const groups = new Set(host.querySelectorAll('[data-model-max-rows]'));
      if (observer) {
        for (const group of observed)
          if (!groups.has(group)) {
            observer.unobserve(group);
            observed.delete(group);
          }
        for (const group of groups)
          if (!observed.has(group)) {
            observer.observe(group);
            observed.add(group);
          }
      }
      fitModelTagRows(groups, force);
    };
    const observer = globalThis.ResizeObserver
      ? new ResizeObserver((entries) => {
          fitModelTagRows(entries.map((entry) => entry.target));
        })
      : null;
    const resize = () => refresh();
    const fontsChanged = () => refresh(true);
    if (!observer) globalThis.addEventListener('resize', resize);
    globalThis.document?.fonts?.addEventListener('loadingdone', fontsChanged);
    refresh();
    return {
      refresh: resize,
      disconnect: () => {
        if (observer) observer.disconnect();
        else globalThis.removeEventListener('resize', resize);
        globalThis.document?.fonts?.removeEventListener('loadingdone', fontsChanged);
      },
    };
  }
  function setModelsExpanded(button, expanded) {
    button
      .closest('[data-model-tags]')
      .querySelectorAll('[data-extra-model]')
      .forEach((tag) => {
        tag.hidden = !expanded;
      });
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute(
      'aria-label',
      expanded ? '收起额外模型' : `展开其余 ${button.dataset.extraCount} 个模型`
    );
    button.textContent = expanded ? '收起' : '+' + button.dataset.extraCount;
    fitModelTagRows([button.closest('[data-model-tags]')], true);
  }
  function toggleModels(event, selector = '[data-toggle-models]') {
    const button = event.target.closest(selector);
    if (!button) return false;
    event.preventDefault();
    event.stopPropagation();
    setModelsExpanded(button, button.getAttribute('aria-expanded') !== 'true');
    return true;
  }
  function notePreview(text, { expanded = false, attrName, attrValue } = {}) {
    if (!text) return '—';
    if (attrName && !/^data-[a-z][a-z0-9-]*$/.test(attrName))
      throw new Error(`不支持的备注属性: ${attrName}`);
    const attr = attrName ? ` ${attrName}="${escapeHtml(attrValue ?? '')}"` : '';
    return `<div class="usage-note-preview${expanded ? ' is-expanded' : ' is-clamped'}" data-note-preview${attr}><div class="usage-note-text">${formatInlineMarkdown(text)}</div><button type="button" class="usage-note-toggle" data-note-toggle aria-expanded="${expanded}" hidden>${expanded ? '收起' : '展开'}</button></div>`;
  }
  // Keep only the current render. Each entry is a complete, unique <tr> including its identity.
  const renderedRows = new WeakMap();
  function updateTableRows(body, rows) {
    const previous = renderedRows.get(body);
    if (!previous || !rows.length) {
      body.innerHTML = rows.join('');
      renderedRows.set(body, new Map(rows.map((html, index) => [html, body.rows[index]])));
      return;
    }
    const next = new Map();
    const fresh = body.ownerDocument.createElement('tbody');
    fresh.innerHTML = rows.filter((html) => !previous.has(html)).join('');
    let cursor = body.firstElementChild;
    for (const html of rows) {
      const row = previous.get(html) || fresh.firstElementChild;
      if (row !== cursor) body.insertBefore(row, cursor);
      else cursor = cursor.nextElementSibling;
      next.set(html, row);
    }
    while (cursor) {
      const stale = cursor;
      cursor = cursor.nextElementSibling;
      stale.remove();
    }
    renderedRows.set(body, next);
  }
  // In-place edits (e.g. expanded quotas or a new chart scale) invalidate the old markup.
  function invalidateTableRows(body) {
    renderedRows.delete(body);
  }
  function syncNotePreviews(container) {
    if (!container) return;
    const items = [];
    container.querySelectorAll('[data-note-preview]').forEach((box) => {
      const text = box.querySelector('.usage-note-text');
      const button = box.querySelector('[data-note-toggle]');
      if (!text || !button) return;
      const expanded = box.classList.contains('is-expanded');
      if (expanded) box.classList.remove('is-expanded');
      box.classList.toggle('is-clamped', true);
      items.push({ box, text, button, expanded, overflow: false });
    });
    items.forEach((item) => {
      const height = item.text.clientHeight;
      item.overflow = height > 0 && item.text.scrollHeight > height + 1;
    });
    items.forEach(({ box, button, expanded, overflow }) => {
      box.classList.toggle('is-clamped', overflow);
      box.classList.toggle('is-expanded', overflow && expanded);
      if (button.hidden === overflow) button.hidden = !overflow;
      const open = overflow && expanded;
      if (button.getAttribute('aria-expanded') !== String(open))
        button.setAttribute('aria-expanded', String(open));
      const label = open ? '收起' : '展开';
      if (button.textContent !== label) button.textContent = label;
    });
  }
  function toggleNotePreview(event) {
    const button = event.target.closest('[data-note-toggle]');
    if (!button) return null;
    const box = button.closest('[data-note-preview]');
    if (!box) return null;
    const expanded = !box.classList.contains('is-expanded');
    box.classList.toggle('is-expanded', expanded);
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? '收起' : '展开';
    return { box, expanded };
  }
  return {
    searchKey,
    platformMatch,
    escapeHtml,
    escapeHtmlPreserveBreaks,
    formatInlineMarkdown,
    formatInlineMarkdownPreserveBreaks,
    sanitizeUrl,
    route,
    statusLabels,
    pinStore,
    anchoredPanelPosition,
    modelGroupLabel,
    modelPresetSlugs,
    prioritizeFeaturedModels,
    orderedModels,
    modelParams,
    externalLinkIcon,
    expandIcon,
    collapseIcon,
    closeIcon,
    pinIcon,
    pinButton,
    columnsControl,
    modelTags,
    setModelsExpanded,
    toggleModels,
    observeModelTagRows,
    notePreview,
    syncNotePreviews,
    updateTableRows,
    invalidateTableRows,
    toggleNotePreview,
  };
});
