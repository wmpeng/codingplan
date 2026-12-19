(function (root) {
  'use strict';
  const Filters = root.CodingPlanFilters,
    Directory = root.PlanDirectory;
  const UI = root.CodingPlanUI;
  function boot() {
    const host = document.getElementById('plansPage');
    if (!host || !Filters || !Directory || !root.EntityData) return;
    const modelRows = UI.observeModelTagRows(host);
    root.CodingPlanToolPage.load()
      .then(({ context, config }) => {
        const allPlans = root.EntityData.buildPlanCatalog(context).filter(
          (plan) => plan.billingMode === 'subscription'
        );
        const compare = host.querySelector('[data-plan-compare]');
        const modelFocus = () => document.getElementById('toolFilters').filterController.getModelFocus();
        const price = document.querySelector('[data-plan-pricing]');
        const scope = document.createElement('div');
        scope.className = 'plan-scope';
        scope.innerHTML = '<b></b><button class="tool-button table-guide-action" type="button" data-guide-destination="plans"></button>';
        const scopeButton = scope.querySelector('button');
        compare.after(scope);
        root.PlatformDetail.init({
          getPlans: () => allPlans,
          getEntityContext: () => context,
          getConfig: () => config,
        });
        root.PlatformDetail.bindLinks(host, context);
        const search = host.querySelector('[data-plan-search]');
        const showSuggestions = root.CodingPlanToolPage.mountModelSearch(search, '套餐', (query) => ({
          replacing: state.modelSlugs?.length,
          matches: Directory.modelSuggestions(allPlans, state, query, {
            featuredOnly,
            context,
            usdToCnyRate: config.usdToCnyRate,
            priceBasis: root.EntityData.displayPriceBasis(),
          }),
        }));
        let state = Filters.createDefaultState(config, { mode: 'full' }),
          pins = Directory.readPins(root.localStorage, allPlans);
        let sort = { key: 'platformOrder', direction: 'asc' },
          lastFilterKey,
          featuredOnly = false;
        const Url = root.CodingPlanFilterUrl,
          urlSchema = {
            backTo: Url.choice('backTo', context.platforms.map((p) => p.slug), ''),
            query: Url.text('q'),
            extraColumns: Url.flag('extraColumns'),
            key: Url.choice(
              'sort',
              [
                ...Directory.sortOptions.map(([key]) => key),
                ...context.models.map(({ slug }) => 'token:' + slug),
              ],
              'platformOrder'
            ),
            direction: Url.choice('direction', ['asc', 'desc'], 'asc'),
          };
        const saved = Url.read(urlSchema);
        let backTo = saved.backTo;
        scopeButton.addEventListener('click', () => {
          const target = backTo ? [backTo] : [];
          backTo = backTo ? '' : state.platformSlugs[0];
          document.getElementById('toolFilters').filterController.setState({ platformSlugs: target }, 'manual');
        });
        search.value = saved.query || '';
        sort = { key: saved.key || 'platformOrder', direction: saved.direction || 'asc' };
        const colsToggle = host.querySelector('[data-plan-columns]');
        if (colsToggle) colsToggle.checked = !!saved.extraColumns;
        host.classList.toggle('show-all-columns', !!saved.extraColumns);
        const tableBody = host.querySelector('[data-plan-body]'),
          count = host.querySelector('[data-plan-count]');
        const expandedQuotas = new Set(),
          expandedNotes = new Set();
        const expandedPlanNotes = new Set(
          [...host.querySelectorAll('[data-plan-note].is-expanded')].map(
            (note) => note.dataset.planNote
          )
        );
        const quotaSorts = new Map();
        const tableWrap = tableBody.closest('.tool-table-wrap');
        tableBody.addEventListener('click', () => UI.invalidateTableRows(tableBody), true);
        let quotaWidth;
        const resizeQuota = () => {
          const width = tableWrap.clientWidth;
          if (width === quotaWidth) return;
          quotaWidth = width;
          host.style.setProperty('--plan-quota-width', `${width}px`);
          UI.syncNotePreviews(host);
        };
        new ResizeObserver(resizeQuota).observe(tableWrap);
        resizeQuota();
        let selection,
          columns = [];
        const showRelaxations = root.CodingPlanToolPage.mountRelaxations(host, '套餐', '个套餐');
        function syncPreviews() {
          root.CodingPlanFilterControls.updateCounts(
            document.getElementById('toolFilters'), selection.pickerCounts, '个套餐'
          );
          showRelaxations(selection.alternatives);
        }
        function syncColumns() {
          const next = root.PlanTable.modelColumns(selection, context);
          const changed =
            columns.map((c) => c.slug).join(',') !== next.map((c) => c.slug).join(',');
          columns = next;
          if (!changed) return;
          host.style.setProperty('--model-count', columns.length);
          host.classList.toggle('split-models', !!columns.length);
          // Keep the floating copy in the same order as the original header.
          host.querySelectorAll('.tool-table > thead > tr').forEach((row) => {
            row.querySelectorAll('[data-plan-col="modelToken"]').forEach((cell) => cell.remove());
            const before = row.querySelector('[data-plan-col="models"]');
            for (const { slug, name } of columns) {
              before.insertAdjacentHTML(
                'beforebegin',
                `<th scope="col" data-plan-col="modelToken"><button type="button" class="table-sort-button" data-plan-sort="token:${UI.escapeHtml(slug)}" title="按该模型的最大月 Token 参考排序">${UI.escapeHtml(name)}</button></th>`
              );
            }
          });
        }
        const quotaContent = (plan) =>
          root.PlanQuota.render(plan, context, selection.effectiveState, {
            evidence: plan.platformSlug && root.CodingPlanToolPage.quotaEvidence(plan.platformSlug),
            notesOpen: expandedNotes.has(plan.slug),
            sort: quotaSorts.get(plan.slug),
            usdToCnyRate: config.usdToCnyRate,
            priceBasis: root.EntityData.displayPriceBasis(),
          });
        function syncSort() {
          host.querySelectorAll('.tool-table > thead > tr > th').forEach((th) => {
            const active = [...th.querySelectorAll('[data-plan-sort]')].find(
              (button) => button.dataset.planSort === sort.key
            );
            th.setAttribute(
              'aria-sort',
              active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
            );
            th.querySelectorAll('[data-plan-sort]').forEach((button) =>
              button.classList.toggle('is-active-sort', button === active)
            );
          });
        }
        function syncActions({ single, compareIds, expandCount, pricing }) {
          const trigger = expandCount || backTo;
          scope.hidden = !trigger;
          if (trigger) {
            const model = state.modelSlugs?.length === 1 && context.modelBySlug.get(state.modelSlugs[0]);
            const budget = state.budgetCny;
            scope.querySelector('b').textContent = [
              model?.name,
              budget?.min != null && '≥¥' + budget.min,
              budget?.max != null && '≤¥' + budget.max,
            ].filter(Boolean).join(' · ');
            scopeButton.dataset.guidePosition = single ? 'plans_expand' : 'plans_back';
            scopeButton.textContent = single ? `看全部 ${expandCount} 个平台 →`
              : `只看 ${context.platformBySlug.get(backTo).name} →`;
          }
          if (pricing) {
            const url = Url.update(new URL(UI.route('pricing'), location.href),
              Url.sharedSchema(context, { pricing: true }), pricing);
            url.hash = 'pricingDetails';
            price.href = url.href;
            price.textContent = pricing.planSlugs.length ? '看匹配套餐价格 →' : '按当前条件看价格 →';
            price.dataset.guidePosition = 'plans_price';
            price.dataset.guideDestination = 'pricing';
          } else {
            price.href = UI.route('pricing');
            price.textContent = '价格与额度 →';
            delete price.dataset.guidePosition;
            delete price.dataset.guideDestination;
          }
          if (compareIds.length) {
            compare.dataset.guidePosition = 'plans_compare';
            compare.dataset.guideDestination = 'compare';
          } else {
            delete compare.dataset.guidePosition;
            delete compare.dataset.guideDestination;
          }
        }
        function apply(meta = {}) {
          if (
            sort.key.startsWith('token:') &&
            (!state.modelSlugs?.includes(sort.key.slice(6)) || state.modelSlugs.length > 3)
          )
            sort = { key: 'platformOrder', direction: 'asc' };
          if (state.modelSlugs?.length && state.modelSlugs.length <= 3) {
            if (sort.key === 'monthlyToken') sort.key = 'token:' + state.modelSlugs[0];
            if (sort.key === 'modelLabels') sort = { key: 'platformOrder', direction: 'asc' };
          }
          if (state.platformSlugs?.length || meta.source === 'reset') backTo = '';
          Url.replace(urlSchema, {
            backTo,
            query: search.value,
            extraColumns: !!colsToggle?.checked,
            ...sort,
          });
          selection = Directory.select(allPlans, state, {
            context,
            config,
            query: search.value,
            sort,
            pins,
            featuredOnly,
            includeCounts: true,
            priceBasis: root.EntityData.displayPriceBasis(),
          });
          showSuggestions(selection.matchedCount);
          count.textContent = Directory.countLabel(selection);
          root.CodingPlanAnalytics?.platformSearch?.('plan_directory', search.value, selection.matched, 'plan');
          root.CodingPlanAnalytics?.results(state, selection.matchedCount, {
            source: meta.source,
            query: search.value,
            featuredOnly,
            searchMatches: (query) => Directory.hasSearchMatch(allPlans, query),
          });
          const actions = Directory.actions(selection, search.value);
          syncActions(actions);
          const { compareIds, single } = actions;
          const platformCompareLink = (slug) => root.PlatformDetail.platformCompareLink(
            context.platformBySlug.get(slug), allPlans, modelFocus(), false,
            slug === single ? compareIds : null
          );
          if (compare) {
            compare.querySelector('[data-plan-compare-label]').textContent = pins.length
              ? '对比套餐'
              : compareIds.length ? `对比这 ${compareIds.length} 档` : '选择套餐对比';
            const badge = compare.querySelector('[data-plan-compare-count]');
            badge.textContent = pins.length;
            badge.hidden = !pins.length;
            const focus = modelFocus();
            const params = new URLSearchParams({ plans: (pins.length ? pins : compareIds).join(',') });
            for (const [key, value] of Object.entries(UI.modelParams(focus.modelSlugs, focus.modelMatch)))
              if (value) params.set(key, value);
            compare.href = UI.route('plans/compare') + '?' + params;
          }
          syncPreviews();
          syncColumns();
          syncSort();
          const emptyMessage = featuredOnly
            ? '没有匹配的精选套餐，可调整条件或关闭“只看精选套餐”。'
            : search.value.trim()
              ? '没有匹配的平台或套餐名称。可修改搜索词或筛选条件。'
              : '没有匹配套餐，试着清空搜索或减少筛选条件。';
          const rows = selection.rows.length
            ? root.PlanTable.renderRows(selection, context, {
                platformCompareLink,
                expandedQuotas,
                columns,
                usdToCnyRate: config.usdToCnyRate,
                priceBasis: root.EntityData.displayPriceBasis(),
                expandedPlanNotes,
                quotaContent,
                showAllColumns: host.classList.contains('show-all-columns'),
              })
            : !selection.alternatives.length
              ? [`<tr><td class="table-empty-cell" data-plan-empty colspan="${root.PlanTable.columnCount(columns, colsToggle.checked)}"><div class="tool-empty table-empty-message">${emptyMessage}</div></td></tr>`]
              : [];
          UI.updateTableRows(tableBody, rows);
          root.StaticContent?.ready(host);
          UI.syncNotePreviews(host);
          modelRows.refresh();
          host.dataset.mounted = '1';
        }
        search.disabled = false;
        search.addEventListener('input', apply);
        root.addEventListener('codingplan:price-basis-changed', apply);
        root.addEventListener('storage', (event) => {
          if (event.key === Directory.pinKey || event.key === null) {
            pins = Directory.readPins(root.localStorage, allPlans);
            apply();
          }
        });
        host.addEventListener('click', (event) => {
          if (UI.toggleModels(event)) return;
          const toggledNote = UI.toggleNotePreview(event);
          if (toggledNote) {
            const slug = toggledNote.box.dataset.planNote;
            if (slug) {
              if (toggledNote.expanded) expandedPlanNotes.add(slug);
              else expandedPlanNotes.delete(slug);
            }
            return;
          }
          const quotaSort = event.target.closest('[data-plan-quota-sort]');
          if (quotaSort) {
            const panel = quotaSort.closest('.plan-quota-panel');
            const slug = panel.closest('[data-plan-quota-row]').dataset.planQuotaRow;
            const key = quotaSort.dataset.planQuotaSort;
            const next = root.PlanQuota.cycleSort(quotaSorts.get(slug), key);
            if (next) quotaSorts.set(slug, next);
            else quotaSorts.delete(slug);
            panel.innerHTML = quotaContent(allPlans.find((plan) => plan.slug === slug));
            panel.querySelector(`[data-plan-quota-sort="${key}"]`)?.focus({ preventScroll: true });
            return;
          }
          const quota = event.target.closest('[data-plan-quota]');
          if (quota) {
            const slug = quota.dataset.planQuota,
              open = !expandedQuotas.has(slug);
            if (open) expandedQuotas.add(slug);
            else expandedQuotas.delete(slug);
            quota
              .closest('tr')
              .querySelectorAll('[data-plan-quota]')
              .forEach((button) => button.setAttribute('aria-expanded', String(open)));
            const panel = document.getElementById(quota.getAttribute('aria-controls'));
            panel.closest('tr').hidden = !open;
            if (open) panel.innerHTML = quotaContent(allPlans.find((plan) => plan.slug === slug));
            return;
          }
          const pin = event.target.closest('[data-plan-pin]');
          if (pin) {
            const slug = pin.dataset.planPin;
            pins = pins.includes(slug) ? pins.filter((id) => id !== slug) : [slug, ...pins];
            Directory.writePins(root.localStorage, pins);
            apply();
            [...host.querySelectorAll('[data-plan-pin]')]
              .find((button) => button.dataset.planPin === slug)
              ?.focus({ preventScroll: true });
            return;
          }
          const header = event.target.closest('[data-plan-sort]');
          if (header) {
            const key = header.dataset.planSort;
            sort = Directory.cycleSort(sort, key);
            apply();
          }
        });
        host.addEventListener(
          'toggle',
          (event) => {
            const slug = event.target.dataset?.planQuotaNotes;
            if (slug) {
              if (event.target.open) expandedNotes.add(slug);
              else expandedNotes.delete(slug);
            }
          },
          true
        );
        host.querySelector('[data-plan-columns]').addEventListener('change', (event) => {
          host.classList.toggle('show-all-columns', event.target.checked);
          Url.replace(urlSchema, {
            query: search.value,
            extraColumns: event.target.checked,
            ...sort,
          });
          UI.syncNotePreviews(host);
          modelRows.refresh();
          const span = root.PlanTable.columnCount(columns, event.target.checked);
          host
            .querySelectorAll('[data-plan-quota-row] > td, [data-plan-empty]')
            .forEach((cell) => (cell.colSpan = span));
          host
            .querySelectorAll('.plan-no-subscription')
            .forEach((cell) => (cell.colSpan = span - 1));
        });
        root.CodingPlanToolPage.filters({ context, config }, 'plans', (next, meta) => {
          const key = JSON.stringify([
            next,
            meta.featuredOnly,
            context.modelGroups,
            context.featuredPlatformSlugs,
          ]);
          if (meta.source === 'catalog' && key === lastFilterKey) return;
          lastFilterKey = key;
          state = next;
          featuredOnly = !!meta.featuredOnly;
          if (meta.source === 'reset') {
            search.value = '';
            sort = { key: 'platformOrder', direction: 'asc' };
          }
          apply(meta);
        });
        root.CodingPlanToolPage.mountSearch(search, count);
        syncSort();
        root.CodingPlanToolPage.mountDirectoryFilters('plans', search, count);
        if (location.hash.startsWith('#plan-')) {
          const slug = location.hash.slice('#plan-'.length);
          requestAnimationFrame(() => {
            const row = [...host.querySelectorAll('[data-plan-row]')].find(
              (item) => item.dataset.planRow === slug
            );
            if (!row) return;
            row.classList.add('plan-focus-row');
            row.tabIndex = -1;
            row.focus({ preventScroll: true });
            row.scrollIntoView({ block: 'center', inline: 'nearest' });
          });
        }
        root.CodingPlanAnalytics?.toolStatus('ready');
      })
      .catch((error) => root.CodingPlanToolPage.error(host, error, { preserveContent: true }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis);
