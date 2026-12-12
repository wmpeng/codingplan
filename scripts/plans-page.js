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
        // Both shortcuts compare the full active range, independently of filters and pins.
        const plansByPlatform = new Map();
        for (const plan of allPlans) {
          if (plan.planStatus === 'delisted') continue;
          if (!plansByPlatform.has(plan.platformSlug)) plansByPlatform.set(plan.platformSlug, []);
          plansByPlatform.get(plan.platformSlug).push(plan.slug);
        }
        const compare = host.querySelector('[data-plan-compare]');
        const compareIcon = compare.querySelector('svg').outerHTML;
        function platformCompareLink(slug, primary = false) {
          const ids = plansByPlatform.get(slug);
          if (!ids || ids.length < 2) return '';
          const href = UI.route('plans/compare', { plans: ids.join(',') });
          const name = context.platformBySlug.get(slug).name;
          return `<a class="plan-tier-link${primary ? ' tool-button primary' : ''}" href="${UI.escapeHtml(href)}" aria-label="对比 ${UI.escapeHtml(name)} 的 ${ids.length} 档套餐">${compareIcon}对比 ${ids.length} 档</a>`;
        }
        root.PlatformDetail.init({
          getPlans: () => allPlans,
          planCompareLink: (slug) => platformCompareLink(slug, true),
          getEntityContext: () => context,
          getConfig: () => config,
        });
        root.PlatformDetail.bindLinks(host, context);
        const search = host.querySelector('[data-plan-search]');
        const suggestions = document.createElement('div');
        suggestions.className = 'plan-model-suggestions';
        suggestions.hidden = true;
        suggestions.id = 'planModelSuggestions';
        suggestions.setAttribute('role', 'group');
        suggestions.setAttribute('aria-label', '按模型筛选');
        search.setAttribute('aria-controls', suggestions.id);
        function showSuggestions() {
          suggestions.hidden = true;
          if (search.disabled || document.activeElement !== search || !search.value.trim()) return;
          const matches = Directory.modelSuggestions(allPlans, state, search.value, {
            context,
            usdToCnyRate: config.usdToCnyRate,
            priceBasis: root.EntityData.displayPriceBasis(),
          });
          if (!matches.length) return;
          const label = state.modelSlugs?.length ? '将模型改为' : '按模型筛选';
          suggestions.innerHTML = matches
            .map(
              ({ name, slug, count }) =>
                `<button type="button" data-model-choice="${UI.escapeHtml(slug)}">${label} ${UI.escapeHtml(name)}<span>${count} 个套餐</span></button>`
            )
            .join('');
          // The directory toolbar moves the input between the footer and a compact menu.
          search.after(suggestions);
          suggestions.hidden = false;
        }
        function chooseModel(button) {
          suggestions.hidden = true;
          search.value = '';
          search.focus({ preventScroll: true });
          document
            .getElementById('toolFilters')
            .filterController.setState({ modelSlugs: [button.dataset.modelChoice] }, 'manual');
          if (search.closest('#directorySearchMenu'))
            document.querySelector('.directory-search-toggle').click();
        }
        // Keep the input focused in browsers that blur it without focusing the clicked button.
        suggestions.addEventListener('mousedown', (event) => event.preventDefault());
        suggestions.addEventListener('click', (event) => {
          const button = event.target.closest('[data-model-choice]');
          if (button) chooseModel(button);
        });
        function leaveSuggestions(event) {
          if (event.relatedTarget !== search && !suggestions.contains(event.relatedTarget))
            suggestions.hidden = true;
        }
        function suggestionKey(event) {
          if (event.isComposing || suggestions.hidden) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            search.focus({ preventScroll: true });
            suggestions.hidden = true;
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const choices = [search, ...suggestions.children];
            const next = choices.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
            choices[(next + choices.length) % choices.length].focus();
          }
        }
        search.addEventListener('focus', showSuggestions);
        search.addEventListener('click', showSuggestions);
        for (const el of [suggestions, search]) {
          el.addEventListener('focusout', leaveSuggestions);
          el.addEventListener('keydown', suggestionKey);
        }

        let state = Filters.createDefaultState(config, { mode: 'full' }),
          pins = Directory.readPins(root.localStorage, allPlans);
        let sort = { key: 'platformOrder', direction: 'asc' },
          lastFilterKey,
          featuredOnly = false;
        const Url = root.CodingPlanFilterUrl,
          urlSchema = {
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
        const resizeQuota = () => {
          host.style.setProperty('--plan-quota-width', `${tableWrap.clientWidth}px`);
          UI.syncNotePreviews(host);
        };
        new ResizeObserver(resizeQuota).observe(tableWrap);
        resizeQuota();
        let selection,
          columns = [];
        const relax = document.createElement('div');
        relax.className = 'plan-relax';
        relax.hidden = true;
        host.prepend(relax);
        relax.addEventListener('click', (event) => {
          const button = event.target.closest('[data-relax]');
          if (!button) return;
          const { patch } = selection.alternatives[button.dataset.relax];
          document.getElementById('toolFilters').filterController.setState(patch, 'manual');
        });
        function syncPreviews() {
          for (const [key, counts] of Object.entries(selection.pickerCounts)) {
            document
              .querySelectorAll(`#toolFilters [data-picker="${key}"] [data-filter-option] input`)
              .forEach((input) => {
                const label = input.parentElement;
                const total = counts.get(input.value) || 0;
                label.dataset.planTotal = total;
                input.setAttribute('aria-label', `${label.dataset.searchText}，${total} 个套餐`);
              });
          }
          relax.hidden = !selection.alternatives.length;
          relax.innerHTML = relax.hidden
            ? ''
            : '暂无符合全部条件的套餐' +
              selection.alternatives
                .map(
                  ({ label, count }, index) =>
                    `<button type="button" class="tool-button" data-relax="${index}">${label} · ${count} 个套餐</button>`
                )
                .join('');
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
            notesOpen: expandedNotes.has(plan.slug),
            sort: quotaSorts.get(plan.slug),
            usdToCnyRate: config.usdToCnyRate,
            priceBasis: root.EntityData.displayPriceBasis(),
          });
        function activeSort() {
          return featuredOnly && sort.key.startsWith('token:')
            ? { ...sort, key: 'monthlyToken' }
            : sort;
        }
        function syncSort() {
          const current = activeSort();
          host.querySelectorAll('.tool-table > thead > tr > th').forEach((th) => {
            const active = [...th.querySelectorAll('[data-plan-sort]')].find(
              (button) => button.dataset.planSort === current.key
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
        function apply(meta = {}) {
          if (
            sort.key.startsWith('token:') &&
            (!state.modelSlugs?.includes(sort.key.slice(6)) || state.modelSlugs.length > 3)
          )
            sort = { key: 'platformOrder', direction: 'asc' };
          if (!featuredOnly && state.modelSlugs?.length && state.modelSlugs.length <= 3) {
            if (sort.key === 'monthlyToken') sort.key = 'token:' + state.modelSlugs[0];
            if (sort.key === 'modelLabels') sort = { key: 'platformOrder', direction: 'asc' };
          }
          Url.replace(urlSchema, {
            query: search.value,
            extraColumns: !!colsToggle?.checked,
            ...sort,
          });
          selection = Directory.select(allPlans, state, {
            context,
            config,
            query: search.value,
            sort: activeSort(),
            pins,
            featuredOnly,
            includeCounts: true,
            priceBasis: root.EntityData.displayPriceBasis(),
          });
          search.disabled = featuredOnly;
          showSuggestions();
          search.closest('.tool-result-bar').classList.toggle('is-search-paused', featuredOnly);
          count.textContent = Directory.countLabel(selection);
          root.CodingPlanAnalytics?.results(state, selection.matchedCount, {
            source: meta.source,
            query: search.value,
            featuredOnly,
            searchMatches: featuredOnly
              ? null
              : (query) => Directory.hasSearchMatch(allPlans, query),
          });
          if (compare) {
            compare.querySelector('[data-plan-compare-label]').textContent = pins.length
              ? '对比套餐'
              : '选择套餐对比';
            const badge = compare.querySelector('[data-plan-compare-count]');
            badge.textContent = pins.length;
            badge.hidden = !pins.length;
            compare.href =
              UI.route('plans/compare') + '?plans=' + encodeURIComponent(pins.join(','));
          }
          syncPreviews();
          syncColumns();
          syncSort();
          const emptyMessage = featuredOnly
            ? '暂无符合精选范围的套餐，可关闭“显示精选”查看其他套餐。'
            : search.value.trim()
              ? '没有匹配的平台或套餐名称。可修改搜索词或筛选条件。'
              : '没有匹配套餐，试着清空搜索或减少筛选条件。';
          tableBody.innerHTML = selection.rows.length
            ? root.PlanTable.rowsHtml(selection, context, {
                platformCompareLink,
                expandedQuotas,
                columns,
                usdToCnyRate: config.usdToCnyRate,
                priceBasis: root.EntityData.displayPriceBasis(),
                expandedPlanNotes,
                quotaContent,
                showAllColumns: host.classList.contains('show-all-columns'),
              })
            : relax.hidden
              ? `<tr><td class="table-empty-cell" data-plan-empty colspan="${root.PlanTable.columnCount(columns, colsToggle.checked)}"><div class="tool-empty table-empty-message">${emptyMessage}</div></td></tr>`
              : '';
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
            sort = Directory.cycleSort(activeSort(), key);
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
        root.CodingPlanAnalytics?.toolStatus('ready');
      })
      .catch((error) => root.CodingPlanToolPage.error(host, error, { preserveContent: true }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis);
