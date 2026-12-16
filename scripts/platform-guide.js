/* 静态介绍页保留无 JS 的亿 Token 数据，增强后跟随全站显示设置。 */
(() => {
  'use strict';
  const quotaRenderers = [];
  const PIN_SYNC_EVENT = 'codingplan:guide-pins-changed';
  const FEATURED_SYNC_EVENT = 'codingplan:guide-featured-changed';

  function guidePinStorageKey(platformSlug) {
    return `codingplan-guide-model-pins:${platformSlug || 'default'}`;
  }

  function collectPageModelSlugs(platformSlug) {
    const slugs = new Set();
    document
      .querySelectorAll(
        `[data-guide-model-matrix][data-platform-slug="${platformSlug}"] [data-guide-model-slug], [data-guide-quota-board][data-platform-slug="${platformSlug}"] [data-guide-quota-row]`
      )
      .forEach((el) => {
        const slug = el.dataset.guideModelSlug || el.dataset.modelSlug || '';
        if (slug) slugs.add(slug);
      });
    return [...slugs].map((slug) => ({ slug }));
  }

  function syncTocOffset() {
    const nav = document.querySelector('.site-header');
    if (!nav) return;
    const apply = () => {
      const height = Math.ceil(nav.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--guide-toc-top', `${height + 16}px`);
      }
    };
    apply();
    window.addEventListener('resize', apply, { passive: true });
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(apply);
      observer.observe(nav);
    }
  }

  function mountGuideToc() {
    const wrap = document.querySelector('.guide-toc-wrap');
    const button = wrap?.querySelector('.guide-toc-toggle');
    const panel = wrap?.querySelector('.guide-toc');
    if (!wrap || !button || !panel || wrap.dataset.guideTocMounted) return;
    wrap.dataset.guideTocMounted = '1';
    const narrow = window.matchMedia('(max-width: 800px)');
    function layoutPanel() {
      if (!narrow.matches) {
        panel.style.removeProperty('max-height');
        delete panel.dataset.side;
        return;
      }
      const rect = button.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 20;
      const headerBottom =
        document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
      const above = Math.max(0, rect.top - headerBottom - 20);
      const up = below < 220 && above > below;
      panel.dataset.side = up ? 'above' : 'below';
      panel.style.maxHeight = `${Math.max(44, Math.min(360, up ? above : below))}px`;
    }
    function setOpen(open, restoreFocus = false) {
      if (open || !narrow.matches) layoutPanel();
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? '收起本页目录' : '展开本页目录');
      if (restoreFocus) button.focus({ preventScroll: true });
    }
    button.hidden = false;
    button.disabled = false;
    wrap.classList.add('is-collapsible');
    button.addEventListener('click', () =>
      setOpen(button.getAttribute('aria-expanded') !== 'true')
    );
    panel.addEventListener('click', (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || !narrow.matches) return;
      setOpen(false);
      const id = decodeURIComponent(link.hash.slice(1));
      const target = document.getElementById(id);
      if (target) {
        if (!target.hasAttribute('tabindex')) {
          target.setAttribute('tabindex', '-1');
          target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
        }
        target.focus({ preventScroll: true });
      }
    });
    document.addEventListener('click', (event) => {
      if (!wrap.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (
        narrow.matches &&
        event.key === 'Escape' &&
        button.getAttribute('aria-expanded') === 'true'
      ) {
        setOpen(false, true);
      }
    });
    wrap.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !wrap.contains(event.relatedTarget)) setOpen(false);
    });
    narrow.addEventListener('change', () => {
      const wasInside = panel.contains(document.activeElement);
      setOpen(false, narrow.matches && wasInside);
    });
    const layoutWhenOpen = () => {
      if (button.getAttribute('aria-expanded') === 'true') layoutPanel();
    };
    window.addEventListener('resize', layoutWhenOpen, { passive: true });
    window.addEventListener('scroll', layoutWhenOpen, { passive: true });
  }
  function updateUnits() {
    const unit = window.CodingPlanDisplaySettings?.getTokenUnit() || 'yi';
    document.querySelectorAll('[data-guide-token-m]').forEach((element) => {
      element.textContent = NumberDisplay.tokenAmount(Number(element.dataset.guideTokenM), unit);
    });
    document.querySelectorAll('[data-guide-token-unit]').forEach((element) => {
      element.textContent = NumberDisplay.tokenUnit(unit);
    });
    quotaRenderers.forEach((render) => render());
  }
  window.addEventListener('codingplan:token-unit-changed', updateUnits);

  const WINDOW_LABELS = {
    monthly: '每月参考额度',
    weekly: '每周参考额度',
    fiveHours: '每 5 小时参考额度',
  };

  function parseQuotaMetric(raw) {
    if (raw === 'unlimited') return 'unlimited';
    if (raw === undefined || raw === null || raw === '') return null;
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  }

  function formatQuotaRatio(value, base) {
    if (typeof value !== 'number' || typeof base !== 'number' || !(value > 0) || !(base > 0))
      return '';
    const ratio = value / base;
    if (!Number.isFinite(ratio)) return '';
    return `${NumberDisplay.amount(ratio)}×`;
  }

  function computeQuotaAxis(valuesInUnit, scale) {
    const positives = valuesInUnit.filter(
      (v) => typeof v === 'number' && Number.isFinite(v) && v > 0
    );
    if (!positives.length) return { ticks: [], pct: () => 0 };
    const minVal = Math.min(...positives);
    const maxVal = Math.max(...positives);
    if (scale === 'linear') {
      const rawStep = maxVal / 3.2;
      const pow = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
      const norm = rawStep / pow;
      const niceNorm =
        [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => candidate >= norm) || 10;
      const step = niceNorm * pow;
      const axisMax = Math.max(step, Math.ceil(maxVal / step) * step);
      const ticks = [];
      const count = Math.round(axisMax / step);
      const labelStep = count > 4 ? Math.ceil(count / 4) : 1;
      for (let i = 0; i <= count; i += labelStep) {
        const val = i * step;
        const pos = (val / axisMax) * 100;
        ticks.push({ value: val, label: NumberDisplay.tokens(val), pos });
      }
      if (ticks[ticks.length - 1]?.pos < 99.5) {
        ticks.push({ value: axisMax, label: NumberDisplay.tokens(axisMax), pos: 100 });
      }
      return {
        ticks,
        pct: (value) =>
          typeof value === 'number' && Number.isFinite(value) && value > 0
            ? Math.min(100, (value / axisMax) * 100)
            : 0,
      };
    }
    const rawMin = Math.log10(minVal);
    const rawMax = Math.log10(maxVal);
    const minExp = Math.floor(rawMin);
    const maxExp = Math.floor(rawMax);
    const logMin = Math.min(rawMin - 0.25, minExp - 0.15);
    const logMax = Math.max(rawMax + 0.08, logMin + 1);
    const span = logMax - logMin;
    const exps = [];
    for (let exp = minExp; exp <= maxExp; exp++) exps.push(exp);
    if (!exps.length) exps.push(minExp);
    const step = exps.length > 5 ? Math.ceil(exps.length / 4) : 1;
    const ticks = [];
    for (let i = 0; i < exps.length; i += step) {
      const val = Math.pow(10, exps[i]);
      const pos = ((exps[i] - logMin) / span) * 100;
      if (pos >= 0 && pos <= 100) ticks.push({ value: val, label: NumberDisplay.tokens(val), pos });
    }
    return {
      ticks,
      pct: (value) => {
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
        return Math.max(2, Math.min(100, ((Math.log10(value) - logMin) / span) * 100));
      },
    };
  }

  function buildQuotaGridCss(ticks) {
    if (!ticks.length) return 'none';
    return ticks
      .map(
        (tick) =>
          `linear-gradient(to right, transparent calc(${tick.pos.toFixed(2)}% - 0.5px), rgba(148, 163, 184, 0.24) calc(${tick.pos.toFixed(2)}% - 0.5px), rgba(148, 163, 184, 0.24) calc(${tick.pos.toFixed(2)}% + 0.5px), transparent calc(${tick.pos.toFixed(2)}% + 0.5px))`
      )
      .join(', ');
  }

  function mountQuotaBoards() {
    document.querySelectorAll('[data-guide-quota-board]').forEach((host) => {
      if (host.dataset.quotaBoardMounted) return;
      host.dataset.quotaBoardMounted = '1';
      const table = host.querySelector('table');
      const body = table.tBodies[0];
      const controls = host.querySelector('[data-guide-quota-controls]');
      const search = host.querySelector('[data-guide-quota-search]');
      const featuredToggle = host.querySelector('[data-guide-quota-featured]');
      const windowButtons = [...host.querySelectorAll('[data-guide-quota-window]')];
      const scaleButtons = [...host.querySelectorAll('[data-guide-quota-scale]')];
      const planButtons = [...host.querySelectorAll('[data-guide-quota-plan]')];
      const expand = host.querySelector('[data-guide-quota-expand]');
      const count = host.querySelector('[data-guide-quota-count]');
      const scroll = host.querySelector('.guide-table-wrap');
      const sorters = [...table.querySelectorAll('[data-guide-quota-sort]')];
      const tokenHeading = table.querySelector('[data-guide-quota-token-heading]');
      const scaleNote = table.querySelector('[data-guide-quota-scale-note]');
      const axisTrack = table.querySelector('[data-guide-quota-axis]');

      const planOrder = planButtons.length
        ? planButtons.map((btn) => btn.dataset.guideQuotaPlan)
        : [
            ...new Set(
              [...body.querySelectorAll('.guide-quota-credit-cell .guide-quota-subrow')].map(
                (sub) => sub.dataset.planSlug
              )
            ),
          ];
      const selectedPlans = new Set(planOrder);
      const hasCredits = host.dataset.hasCredits !== '0';
      let activeWindow = 'monthly';
      let activeScale = 'log';
      let featuredOnly = false;
      let sort = null;
      let expanded = false;
      let sticky;

      const rows = [...body.querySelectorAll('[data-guide-quota-row]')].map((element, order) => {
        const creditSubs = new Map();
        element
          .querySelectorAll('.guide-quota-credit-cell .guide-quota-subrow')
          .forEach((sub) => {
            creditSubs.set(sub.dataset.planSlug, {
              el: sub,
              missing: sub.classList.contains('is-missing'),
              credit: parseQuotaMetric(sub.dataset.creditNum),
              ratioEl: sub.querySelector('[data-credit-ratio]'),
            });
          });
        const tokenSubs = new Map();
        element
          .querySelectorAll('.guide-quota-token-cell .guide-quota-subrow')
          .forEach((sub) => {
            tokenSubs.set(sub.dataset.planSlug, {
              el: sub,
              missing: sub.classList.contains('is-missing'),
              monthly: parseQuotaMetric(sub.dataset.tokenMonthly),
              weekly: parseQuotaMetric(sub.dataset.tokenWeekly),
              fiveHours: parseQuotaMetric(sub.dataset.tokenFiveHours),
              trackEl: sub.querySelector('[data-guide-quota-track]'),
              valEl: sub.querySelector('[data-guide-quota-token-val]'),
              ratioEl: sub.querySelector('[data-token-ratio]'),
            });
          });
        const name = element.dataset.modelName || '';
        const tier = element.dataset.tierLabel || '';
        const modelSlug = element.dataset.modelSlug || '';
        const id = element.dataset.quotaRowId || `${modelSlug}::${tier}`;
        const pinBtn = element.querySelector('[data-guide-quota-pin]');
        return {
          element,
          order,
          id,
          modelSlug,
          slug: modelSlug,
          featured: element.dataset.guideFeatured === '1',
          name,
          tier,
          displayName: tier ? `${name} ${tier}` : name,
          pinBtn,
          searchKey: window.CodingPlanUI.searchKey(`${name} ${tier}`),
          creditSubs,
          tokenSubs,
        };
      });

      const platformSlug = host.dataset.platformSlug || 'default';
      const storageKey = guidePinStorageKey(platformSlug);
      const pinStore = window.CodingPlanUI?.pinStore?.(storageKey);
      const allValidModels = () => {
        const items = collectPageModelSlugs(platformSlug);
        return items.length ? items : rows;
      };
      let pinnedIds = pinStore ? pinStore.readPins(window.localStorage, allValidModels()) : [];
      let pinnedSet = new Set(pinnedIds);

      function syncPinButton(row) {
        if (!row.pinBtn) return;
        const pinned = pinnedSet.has(row.modelSlug);
        row.element.classList.toggle('is-pinned', pinned);
        row.pinBtn.hidden = false;
        row.pinBtn.classList.toggle('is-pinned', pinned);
        row.pinBtn.setAttribute('aria-pressed', String(pinned));
        const action = pinned ? '取消置顶' : '置顶';
        row.pinBtn.title = action;
        row.pinBtn.setAttribute('aria-label', `${action} ${row.displayName}`);
        if (window.CodingPlanUI?.pinIcon) row.pinBtn.innerHTML = window.CodingPlanUI.pinIcon(pinned);
      }

      function togglePin(row) {
        const latest = pinStore ? pinStore.readPins(window.localStorage, allValidModels()) : pinnedIds;
        if (latest.includes(row.modelSlug))
          pinnedIds = latest.filter((slug) => slug !== row.modelSlug);
        else pinnedIds = [row.modelSlug, ...latest];
        pinnedSet = new Set(pinnedIds);
        pinStore?.writePins(window.localStorage, pinnedIds);
        render();
        window.dispatchEvent(
          new CustomEvent(PIN_SYNC_EVENT, { detail: { platformSlug, source: host } })
        );
        row.pinBtn?.focus({ preventScroll: true });
      }

      const empty = document.createElement('tr');
      empty.dataset.guideQuotaEmpty = '';
      const emptyCell = document.createElement('td');
      emptyCell.colSpan = 3;
      empty.append(emptyCell);

      function rowMetric(row, key) {
        let best = null;
        for (const slug of planOrder) {
          if (!selectedPlans.has(slug)) continue;
          const val =
            key === 'credit' ? row.creditSubs.get(slug)?.credit : row.tokenSubs.get(slug)?.[activeWindow];
          if (val === 'unlimited') return Infinity;
          if (typeof val === 'number' && Number.isFinite(val)) {
            if (best === null || val > best) best = val;
          }
        }
        return best;
      }

      function renderAxisDom(container, ticks) {
        if (!container) return;
        const fragment = document.createDocumentFragment();
        ticks.forEach((tick) => {
          const span = document.createElement('span');
          const edge = tick.pos < 8 ? ' is-left' : tick.pos > 92 ? ' is-right' : '';
          span.className = `guide-quota-tick${edge}`;
          span.style.left = `${tick.pos.toFixed(2)}%`;
          span.textContent = tick.label;
          fragment.append(span);
        });
        container.replaceChildren(fragment);
      }

      function syncStickyHead(ticks, unitLabel) {
        const floating = host.querySelector('.sticky-table-header');
        if (!floating) return;
        const fHeading = floating.querySelector('[data-guide-quota-token-heading]');
        if (fHeading) fHeading.textContent = WINDOW_LABELS[activeWindow];
        const fUnit = floating.querySelector('[data-guide-token-unit]');
        if (fUnit) fUnit.textContent = unitLabel;
        const fNote = floating.querySelector('[data-guide-quota-scale-note]');
        if (fNote) fNote.textContent = activeScale === 'log' ? '对数比例' : '线性比例';
        renderAxisDom(floating.querySelector('[data-guide-quota-axis]'), ticks);
      }

      function render() {
        const unit = window.CodingPlanDisplaySettings?.getTokenUnit() || 'yi';
        const factor = NumberDisplay.tokenFactor(unit);
        const unitLabel = NumberDisplay.tokenUnit(unit);
        const showRatio = selectedPlans.size > 1;
        const isLinear = activeScale === 'linear';
        host.dataset.quotaScale = activeScale;
        host.dataset.quotaSingle = showRatio ? '0' : '1';

        // 全表（当前已勾选套餐 + 当前窗口）归一化，保证展开/搜索不扭曲条长尺度。
        const allPositiveInUnit = [];
        rows.forEach((row) => {
          for (const slug of planOrder) {
            if (!selectedPlans.has(slug)) continue;
            const val = row.tokenSubs.get(slug)?.[activeWindow];
            if (typeof val === 'number' && Number.isFinite(val) && val > 0)
              allPositiveInUnit.push(val / factor);
          }
        });
        const axis = computeQuotaAxis(allPositiveInUnit, activeScale);
        host.style.setProperty('--quota-grid-bg', buildQuotaGridCss(axis.ticks));

        if (tokenHeading) tokenHeading.textContent = WINDOW_LABELS[activeWindow];
        if (scaleNote) scaleNote.textContent = isLinear ? '线性比例' : '对数比例';
        table.querySelectorAll('[data-guide-token-unit]').forEach((el) => {
          el.textContent = unitLabel;
        });
        renderAxisDom(axisTrack, axis.ticks);

        const query = window.CodingPlanUI.searchKey(search?.value);
        const matches = rows.filter((row) => {
          if (featuredOnly && !row.featured) return false;
          if (query && !row.searchKey.includes(query)) return false;
          for (const slug of planOrder) {
            const sub = row.creditSubs.get(slug);
            if (selectedPlans.has(slug) && sub && !sub.missing) return true;
          }
          return false;
        });

        matches.forEach((row) => {
          let baseCredit = null;
          let baseToken = null;
          if (showRatio) {
            for (const slug of planOrder) {
              if (!selectedPlans.has(slug)) continue;
              const c = hasCredits ? row.creditSubs.get(slug)?.credit : null;
              if (baseCredit === null && typeof c === 'number' && c > 0) baseCredit = c;
              const t = row.tokenSubs.get(slug)?.[activeWindow];
              if (baseToken === null && typeof t === 'number' && t > 0) baseToken = t;
            }
          }
          let creditBaseDone = false;
          let tokenBaseDone = false;
          for (const slug of planOrder) {
            const visible = selectedPlans.has(slug);
            const cSub = row.creditSubs.get(slug);
            const tSub = row.tokenSubs.get(slug);
            if (cSub) {
              cSub.el.hidden = !visible;
              if (visible && cSub.ratioEl) {
                let ratioText = '';
                if (showRatio && typeof cSub.credit === 'number' && cSub.credit > 0 && baseCredit) {
                  if (!creditBaseDone) creditBaseDone = true;
                  else ratioText = formatQuotaRatio(cSub.credit, baseCredit);
                }
                cSub.ratioEl.textContent = ratioText;
              }
            }
            if (tSub) {
              tSub.el.hidden = !visible;
              if (visible) {
                const val = tSub[activeWindow];
                const isUnlimited = val === 'unlimited';
                const isNum = typeof val === 'number' && Number.isFinite(val);
                tSub.el.classList.toggle('is-unlimited', isUnlimited);
                if (tSub.valEl) {
                  tSub.valEl.textContent = tSub.missing
                    ? '未收录'
                    : isUnlimited
                      ? '不限量'
                      : isNum
                        ? NumberDisplay.tokenAmount(val, unit)
                        : '未知';
                  tSub.valEl.classList.toggle('is-muted', tSub.missing || isUnlimited || !isNum);
                }
                if (tSub.trackEl) {
                  if (tSub.missing) {
                    tSub.trackEl.replaceChildren();
                  } else if (isUnlimited) {
                    if (!tSub.trackEl.querySelector('.guide-quota-unlimited-tag')) {
                      const tag = document.createElement('span');
                      tag.className = 'guide-quota-unlimited-tag';
                      tag.textContent = '不限量';
                      tSub.trackEl.replaceChildren(tag);
                    }
                  } else {
                    let bar = tSub.trackEl.querySelector('[data-guide-quota-bar]');
                    if (!bar) {
                      bar = document.createElement('span');
                      bar.className = 'guide-quota-bar';
                      bar.dataset.guideQuotaBar = '';
                      tSub.trackEl.replaceChildren(bar);
                    }
                    const pct = isNum && val > 0 ? axis.pct(val / factor) : 0;
                    bar.style.width = `${pct.toFixed(2)}%`;
                    bar.classList.toggle('is-nonzero', isNum && val > 0);
                  }
                }
                if (tSub.ratioEl) {
                  let ratioText = '';
                  if (showRatio && isNum && val > 0 && baseToken) {
                    if (!tokenBaseDone) tokenBaseDone = true;
                    else ratioText = formatQuotaRatio(val, baseToken);
                  }
                  tSub.ratioEl.textContent = ratioText;
                }
              }
            }
          }
        });

        matches.forEach((row) => syncPinButton(row));

        matches.sort((a, b) => {
          const ap = pinnedSet.has(a.modelSlug) ? 0 : 1;
          const bp = pinnedSet.has(b.modelSlug) ? 0 : 1;
          if (ap !== bp) return ap - bp;
          if (sort) {
            if (sort.key === 'name') {
              const delta =
                a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' }) ||
                a.tier.localeCompare(b.tier, 'zh-CN', { numeric: true, sensitivity: 'base' });
              if (delta) return sort.direction === 'asc' ? delta : -delta;
            } else {
              const av = rowMetric(a, sort.key);
              const bv = rowMetric(b, sort.key);
              if (av !== bv) {
                if (av === null) return 1;
                if (bv === null) return -1;
                const delta = av < bv ? -1 : 1;
                return sort.direction === 'asc' ? delta : -delta;
              }
            }
          }
          if (ap === 0) {
            const pinDelta = pinnedIds.indexOf(a.modelSlug) - pinnedIds.indexOf(b.modelSlug);
            if (pinDelta) return pinDelta;
          }
          return a.order - b.order;
        });

        const pinnedMatchCount = matches.filter((row) => pinnedSet.has(row.modelSlug)).length;
        const collapseLimit = Math.max(10, pinnedMatchCount);
        const visibleRows = expanded ? matches : matches.slice(0, collapseLimit);
        body.replaceChildren(...visibleRows.map((row) => row.element));
        if (!matches.length) {
          emptyCell.textContent = featuredOnly ? '没有找到匹配的精选模型' : '没有找到匹配的模型';
          body.append(empty);
        }
        if (featuredToggle) featuredToggle.setAttribute('aria-pressed', String(featuredOnly));
        if (count) count.textContent = `共 ${matches.length} 项`;
        expand.hidden = matches.length <= collapseLimit;
        expand.setAttribute('aria-expanded', String(expanded));
        expand.textContent = expanded ? '收起模型' : `展开全部 ${matches.length} 项`;

        windowButtons.forEach((btn) =>
          btn.setAttribute('aria-pressed', String(btn.dataset.guideQuotaWindow === activeWindow))
        );
        scaleButtons.forEach((btn) =>
          btn.setAttribute('aria-pressed', String(btn.dataset.guideQuotaScale === activeScale))
        );
        planButtons.forEach((btn) => {
          const active = selectedPlans.has(btn.dataset.guideQuotaPlan);
          btn.setAttribute('aria-pressed', String(active));
          btn.title = active && selectedPlans.size === 1 ? '至少保留一个套餐' : '';
        });
        sorters.forEach((button) => {
          const active = sort?.key === button.dataset.guideQuotaSort;
          button
            .closest('th')
            .setAttribute(
              'aria-sort',
              active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
            );
        });

        syncStickyHead(axis.ticks, unitLabel);
        sticky?.refresh();
      }

      if (controls) controls.hidden = false;
      const nojsDetails = host.querySelector('[data-guide-quota-nojs-details]');
      if (nojsDetails) nojsDetails.hidden = true;
      sorters.forEach((button) => {
        button.disabled = false;
        button.addEventListener('click', () => {
          const key = button.dataset.guideQuotaSort;
          const firstDir = key === 'name' ? 'asc' : 'desc';
          const secondDir = key === 'name' ? 'desc' : 'asc';
          sort =
            sort?.key !== key
              ? { key, direction: firstDir }
              : sort.direction === firstDir
                ? { key, direction: secondDir }
                : null;
          render();
        });
      });
      search?.addEventListener('input', () => {
        expanded = false;
        render();
      });
      featuredToggle?.addEventListener('click', () => {
        featuredOnly = !featuredOnly;
        expanded = false;
        render();
        window.dispatchEvent(
          new CustomEvent(FEATURED_SYNC_EVENT, {
            detail: { platformSlug, featuredOnly, source: host },
          })
        );
      });
      window.addEventListener(FEATURED_SYNC_EVENT, (event) => {
        if (event.detail?.platformSlug !== platformSlug || event.detail?.source === host) return;
        featuredOnly = !!event.detail.featuredOnly;
        expanded = false;
        render();
      });
      windowButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          activeWindow = btn.dataset.guideQuotaWindow;
          render();
        });
      });
      scaleButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          activeScale = btn.dataset.guideQuotaScale;
          render();
        });
      });
      planButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const slug = btn.dataset.guideQuotaPlan;
          if (selectedPlans.has(slug)) {
            if (selectedPlans.size <= 1) return;
            selectedPlans.delete(slug);
          } else {
            selectedPlans.add(slug);
          }
          render();
        });
      });
      expand.addEventListener('click', () => {
        const collapsing = expanded;
        expanded = !expanded;
        render();
        if (collapsing) {
          const top = host.getBoundingClientRect().top;
          const navBottom =
            document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
          if (top < navBottom) window.scrollBy({ top: top - navBottom - 16, behavior: 'instant' });
          expand.focus({ preventScroll: true });
        }
      });

      rows.forEach((row) => {
        row.pinBtn?.addEventListener('click', () => togglePin(row));
      });
      function reloadPins() {
        if (!pinStore) return;
        pinnedIds = pinStore.readPins(window.localStorage, allValidModels());
        pinnedSet = new Set(pinnedIds);
        render();
      }
      window.addEventListener('storage', (event) => {
        if (event.key !== storageKey) return;
        reloadPins();
      });
      window.addEventListener(PIN_SYNC_EVENT, (event) => {
        if (event.detail?.platformSlug !== platformSlug || event.detail?.source === host) return;
        reloadPins();
      });

      sticky = window.CodingPlanStickyTableHeader?.mount(host, scroll, table, {
        filters: null,
        fields: null,
        backdropBounds: scroll,
      });
      quotaRenderers.push(render);
      render();
    });
  }
  function mountModelMatrices() {
    document.querySelectorAll('[data-guide-model-matrix]').forEach((host) => {
      const table = host.querySelector('table');
      const body = table.tBodies[0];
      const search = host.querySelector('[data-guide-model-search]');
      const featuredToggle = host.querySelector('[data-guide-model-featured]');
      const differences = host.querySelector('[data-guide-model-differences]');
      const expand = host.querySelector('[data-guide-model-expand]');
      const count = host.querySelector('[data-guide-model-count]');
      const scroll = host.querySelector('.guide-table-wrap');
      const sorters = [...table.querySelectorAll('[data-guide-model-sort]')];
      const rows = [...body.rows].map((element, order) => {
        const slug = element.dataset.guideModelSlug || '';
        const name =
          element.querySelector('.guide-matrix-model-name')?.textContent ||
          element.cells[0].textContent;
        return {
          element,
          order,
          slug,
          featured: element.dataset.guideFeatured === '1',
          name,
          pinBtn: element.querySelector('[data-guide-model-pin]'),
          support: new Map(
            [...element.querySelectorAll('[data-guide-plan-slug]')].map((cell) => [
              cell.dataset.guidePlanSlug,
              Number(cell.dataset.guideSupported),
            ])
          ),
        };
      });
      const platformSlug = host.dataset.platformSlug || 'default';
      const storageKey = guidePinStorageKey(platformSlug);
      const pinStore = window.CodingPlanUI?.pinStore?.(storageKey);
      const allValidModels = () => {
        const items = collectPageModelSlugs(platformSlug);
        return items.length ? items : rows;
      };
      let pinnedIds = pinStore ? pinStore.readPins(window.localStorage, allValidModels()) : [];
      let pinnedSet = new Set(pinnedIds);

      function syncPinButton(row) {
        if (!row.pinBtn) return;
        const pinned = pinnedSet.has(row.slug);
        row.element.classList.toggle('is-pinned', pinned);
        row.pinBtn.hidden = false;
        row.pinBtn.classList.toggle('is-pinned', pinned);
        row.pinBtn.setAttribute('aria-pressed', String(pinned));
        const action = pinned ? '取消置顶' : '置顶';
        row.pinBtn.title = action;
        row.pinBtn.setAttribute('aria-label', `${action} ${row.name}`);
        if (window.CodingPlanUI?.pinIcon) row.pinBtn.innerHTML = window.CodingPlanUI.pinIcon(pinned);
      }

      function togglePin(row) {
        const latest = pinStore ? pinStore.readPins(window.localStorage, allValidModels()) : pinnedIds;
        if (latest.includes(row.slug)) pinnedIds = latest.filter((id) => id !== row.slug);
        else pinnedIds = [row.slug, ...latest];
        pinnedSet = new Set(pinnedIds);
        pinStore?.writePins(window.localStorage, pinnedIds);
        render();
        window.dispatchEvent(
          new CustomEvent(PIN_SYNC_EVENT, { detail: { platformSlug, source: host } })
        );
        row.pinBtn?.focus({ preventScroll: true });
      }

      const empty = document.createElement('tr');
      empty.dataset.guideModelEmpty = '';
      const message = document.createElement('td');
      message.colSpan = sorters.length;
      empty.append(message);
      let sort = null,
        featuredOnly = false,
        expanded = false;
      let sticky;
      function render() {
        const query = window.CodingPlanUI.searchKey(search?.value);
        const differing = differences?.getAttribute('aria-pressed') === 'true';
        const matches = rows.filter(
          (row) =>
            (!featuredOnly || row.featured) &&
            window.CodingPlanUI.searchKey(row.name).includes(query) &&
            (!differing || new Set(row.support.values()).size > 1)
        );
        matches.forEach((row) => syncPinButton(row));
        matches.sort((a, b) => {
          const ap = pinnedSet.has(a.slug) ? 0 : 1;
          const bp = pinnedSet.has(b.slug) ? 0 : 1;
          if (ap !== bp) return ap - bp;
          if (sort) {
            const delta =
              sort.key === 'name'
                ? a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' })
                : b.support.get(sort.key) - a.support.get(sort.key);
            if (delta) return sort.direction === 'asc' ? delta : -delta;
          }
          if (ap === 0) return pinnedIds.indexOf(a.slug) - pinnedIds.indexOf(b.slug);
          return a.order - b.order;
        });
        const pinnedMatchCount = matches.filter((row) => pinnedSet.has(row.slug)).length;
        const collapseLimit = Math.max(10, pinnedMatchCount);
        const visible = expanded ? matches : matches.slice(0, collapseLimit);
        body.replaceChildren(...visible.map((row) => row.element));
        if (!matches.length) {
          message.textContent = differing
            ? '没有符合条件的套餐差异模型'
            : featuredOnly
              ? '没有找到匹配的精选模型'
              : '没有找到匹配的模型';
          body.append(empty);
        }
        if (featuredToggle) featuredToggle.setAttribute('aria-pressed', String(featuredOnly));
        if (count) count.textContent = `${matches.length} 个模型`;
        expand.hidden = matches.length <= collapseLimit;
        expand.setAttribute('aria-expanded', String(expanded));
        expand.textContent = expanded ? '收起模型' : `展开全部 ${matches.length} 个模型`;
        sorters.forEach((button) => {
          const active = sort?.key === button.dataset.guideModelSort;
          button
            .closest('th')
            .setAttribute(
              'aria-sort',
              active
                ? sort.direction === 'asc'
                  ? button.dataset.guideModelSort === 'name'
                    ? 'ascending'
                    : 'descending'
                  : button.dataset.guideModelSort === 'name'
                    ? 'descending'
                    : 'ascending'
                : 'none'
            );
        });
        sticky?.refresh();
      }
      const controls = host.querySelector('[data-guide-model-controls]');
      if (controls) controls.hidden = false;
      sorters.forEach((button) => {
        button.disabled = false;
        button.addEventListener('click', () => {
          const key = button.dataset.guideModelSort;
          sort =
            sort?.key !== key
              ? { key, direction: 'asc' }
              : sort.direction === 'asc'
                ? { key, direction: 'desc' }
                : null;
          render();
        });
      });
      search?.addEventListener('input', () => {
        expanded = false;
        render();
      });
      featuredToggle?.addEventListener('click', () => {
        featuredOnly = !featuredOnly;
        expanded = false;
        render();
        window.dispatchEvent(
          new CustomEvent(FEATURED_SYNC_EVENT, {
            detail: { platformSlug, featuredOnly, source: host },
          })
        );
      });
      window.addEventListener(FEATURED_SYNC_EVENT, (event) => {
        if (event.detail?.platformSlug !== platformSlug || event.detail?.source === host) return;
        featuredOnly = !!event.detail.featuredOnly;
        expanded = false;
        render();
      });
      differences?.addEventListener('click', () => {
        differences.setAttribute(
          'aria-pressed',
          String(differences.getAttribute('aria-pressed') !== 'true')
        );
        expanded = false;
        render();
      });
      expand.addEventListener('click', () => {
        const collapsing = expanded;
        expanded = !expanded;
        render();
        if (collapsing) {
          // 收起后将表头带回视口，焦点仍保留在原按钮，便于再次展开。
          const top = host.getBoundingClientRect().top;
          const navBottom =
            document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
          if (top < navBottom) window.scrollBy({ top: top - navBottom - 16, behavior: 'instant' });
          expand.focus({ preventScroll: true });
        }
      });
      rows.forEach((row) => {
        row.pinBtn?.addEventListener('click', () => togglePin(row));
      });
      function reloadPins() {
        if (!pinStore) return;
        pinnedIds = pinStore.readPins(window.localStorage, allValidModels());
        pinnedSet = new Set(pinnedIds);
        render();
      }
      window.addEventListener('storage', (event) => {
        if (event.key !== storageKey) return;
        reloadPins();
      });
      window.addEventListener(PIN_SYNC_EVENT, (event) => {
        if (event.detail?.platformSlug !== platformSlug || event.detail?.source === host) return;
        reloadPins();
      });
      sticky = window.CodingPlanStickyTableHeader?.mount(host, scroll, table, {
        filters: null,
        fields: null,
        backdropBounds: scroll,
      });
      render();
    });
  }
  function mountPricePicker() {
    const overlay = document.getElementById('guidePricePicker');
    const trigger = document.querySelector('[aria-controls="guidePricePicker"]');
    if (!overlay || !trigger || !window.CodingPlanDialogs) return;
    const search = overlay.querySelector('input');
    const list = overlay.querySelector('#guidePriceOptions');
    const empty = list.querySelector('[role="status"]');
    // 矩阵折叠和筛选会将部分行移出 DOM，先保留完整名单。
    const rows = document.querySelectorAll('#guideModelMatrix tr[data-quote-count]');
    const choices = [];
    function buildChoices() {
      const template = list.querySelector('template');
      for (const row of rows) {
        const link = template.content.firstElementChild.cloneNode(true);
        const slug = row.dataset.guideModelSlug;
        const name = row.querySelector('.guide-matrix-model-name').textContent;
        link.href = window.CodingPlanUI.route('pricing', { model: slug }) + '#pricingDetails';
        link.dataset.quoteModel = slug;
        link.firstElementChild.textContent = name;
        link.lastElementChild.textContent = row.dataset.quoteCount + ' 个平台报价 →';
        choices.push({ link, name: name.toLowerCase() });
        list.append(link);
      }
    }
    function filter() {
      const query = search.value.trim().toLowerCase();
      for (const { link, name } of choices) link.hidden = !name.includes(query);
      empty.hidden = choices.some(({ link }) => !link.hidden);
      list.scrollTop = 0;
    }
    let release;
    function close() {
      overlay.hidden = true;
      release();
    }
    search.addEventListener('input', filter);
    overlay.querySelector('button').addEventListener('click', close);
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    trigger.addEventListener('click', () => {
      if (!choices.length) buildChoices();
      search.value = '';
      overlay.hidden = false;
      filter();
      release = window.CodingPlanDialogs.activate(overlay, {
        trigger,
        initialFocus: search,
        onClose: close,
      });
    });
    trigger.hidden = false;
  }
  // 共享顶栏脚本最后加载；等它建立显示设置后再读取已保存的单位。
  function init() {
    syncTocOffset();
    mountGuideToc();
    mountPricePicker();
    mountModelMatrices();
    mountQuotaBoards();
    updateUnits();
  }
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
