(function (root) {
  'use strict';
  async function boot() {
    const host = document.getElementById('modelDirectory'),
      Catalog = root.FeaturedCatalog,
      Directory = root.ModelDirectory;
    try {
      const [{ context, config }, preset] = await Promise.all([
        root.CodingPlanToolPage.load({ includeChanges: false }),
        root.CodingPlanToolPage.loadPreset(),
      ]);
      Catalog.validate(preset, context);
      root.ModelDetail.mount(host, context, config);
      const seriesCatalog = Directory.seriesCatalog(context.models);
      const seriesPicker = document.getElementById('modelSeriesPicker');
      const seriesOptions = seriesPicker.querySelector('[data-model-series-options]');
      const seriesValue = seriesPicker.querySelector('[data-model-series-summary]');
      seriesOptions.innerHTML = seriesCatalog.options
        .map(
          ({ key, label, count }) =>
            `<label data-filter-option><input type="checkbox" data-model-series-option value="${root.CodingPlanUI.escapeHtml(key)}"><span>${root.CodingPlanUI.escapeHtml(label)}</span><span class="model-series-count">${count}</span></label>`
        )
        .join('');
      seriesPicker.removeAttribute('inert');
      const search = document.getElementById('modelSearch'),
        aa = document.getElementById('modelAA'),
        consumption = document.getElementById('modelConsumption'),
        sort = document.getElementById('modelSort');
      const imageInput = document.getElementById('modelImageInput'),
        mainlandInput = document.getElementById('modelMainland'),
        onSaleInput = document.getElementById('modelOnSale'),
        fields = document.getElementById('modelFilterFields');
      const reset = document.getElementById('modelReset'),
        buttons = [...document.querySelectorAll('[data-model-featured]')];
      const viewButtons = [...document.querySelectorAll('[data-model-view]')];
      buttons.forEach((button) => {
        if (button.dataset.modelFeatured !== 'all')
          button.textContent = root.CodingPlanUI.modelGroupLabel(
            preset.groups,
            button.dataset.modelFeatured
          );
      });
      const Url = root.CodingPlanFilterUrl;
      const choice = (key, select) =>
        Url.choice(
          key,
          Array.from(select.options, (o) => o.value),
          ''
        );
      const urlSchema = {
        query: Url.text('q'),
        aa: choice('aa', aa),
        consumption: choice('consumption', consumption),
        sort: Url.choice('sort', Directory.sortKeys, 'default'),
        direction: Url.choice('dir', ['asc', 'desc'], ''),
        imageInput: Url.flag('image'),
        mainland: Url.flag('domestic'),
        onSale: Url.flag('onSale'),
        series: {
          ...Url.selection(
            'series',
            seriesCatalog.options.map(({ key }) => ({ slug: key }))
          ),
          fallback: [],
        },
        featuredMode: Url.choice(
          'featured',
          ['all', ...preset.groups.map((group) => group.id)],
          ''
        ),
        view: Url.choice('view', ['cards', 'table'], 'cards'),
      };
      const saved = Url.read(urlSchema);
      let featuredMode = saved.featuredMode || '';
      let view = saved.view || 'cards';
      let series = saved.series || [];
      search.value = saved.query || '';
      aa.value = saved.aa || '';
      consumption.value = saved.consumption || '';
      sort.value = saved.sort || 'default';
      imageInput.checked = saved.imageInput === true;
      mainlandInput.checked = saved.mainland === true;
      onSaleInput.checked = saved.onSale === true;
      let direction =
        sort.value === 'default'
          ? 'asc'
          : saved.direction || Directory.defaultDirection(sort.value);
      let stickyHeader, renderedKey;
      const cardNodes = new Map();
      const platformCounts = new Map(
        context.models.map((model) => [model.slug, Catalog.modelPlatformCount(model, context)])
      );
      const metricFilters = [aa, consumption].map((select) => {
        const label = select.getAttribute('aria-label');
        const picker = root.CodingPlanSingleSelect.mount(select, label);
        const element = document.getElementById(select.id + 'Picker');
        element.querySelector('summary [data-select-value]').classList.add('filter-picker-value');
        return {
          element,
          picker: true,
          paused: true,
          label,
          read: () => [!!select.value, select.selectedOptions[0].textContent],
          reset() {
            select.value = '';
            picker.close();
            picker.sync();
          },
        };
      });
      const picker = root.CodingPlanSingleSelect.mount(sort, '排序');
      let pins = Directory.readPins(root.localStorage, context.models);
      const compare = root.ModelCompare.mount(document.getElementById('compareModels'), context);
      const controls = document.getElementById('modelControls');
      const positionSeries = () => {
        if (seriesPicker.open) root.CodingPlanFilterPopovers.positionSelectionPanels(controls);
      };
      const closeSeries = (returnFocus = false) => {
        seriesPicker.open = false;
        if (returnFocus) seriesPicker.querySelector('summary').focus({ preventScroll: true });
      };
      const showRelaxations = root.CodingPlanToolPage.mountRelaxations(host, '模型', '个模型', (patch) => {
        if (patch.series) series = [];
        if ('featuredMode' in patch) featuredMode = '';
        if ('aa' in patch) metricFilters[0].reset();
        if ('consumption' in patch) metricFilters[1].reset();
        if ('imageInput' in patch) imageInput.checked = false;
        if ('mainland' in patch) mainlandInput.checked = false;
        if ('onSale' in patch) onSaleInput.checked = false;
        render();
      });
      function render() {
        const selectedSeries = new Set(series);
        seriesOptions.querySelectorAll('[data-model-series-option]').forEach((input) => {
          input.checked = selectedSeries.has(input.value);
        });
        let seriesSummary = '不限';
        if (series.length === 1) {
          seriesSummary = seriesCatalog.options.find(({ key }) => key === series[0]).label;
        } else if (series.length > 1) {
          seriesSummary =
            series.length === seriesCatalog.options.length ? '全部' : `${series.length} 项`;
        }
        seriesValue.textContent = seriesSummary;
        seriesPicker.querySelector('summary').setAttribute('aria-label', `系列：${seriesSummary}`);
        const state = {
          query: search.value,
          aa: aa.value,
          consumption: consumption.value,
          sort: sort.value,
          direction: sort.value === 'default' ? '' : direction,
          imageInput: imageInput.checked,
          mainland: mainlandInput.checked,
          onSale: onSaleInput.checked,
          featuredMode,
          view,
          series,
        };
        Url.replace(urlSchema, state, { remove: ['multimodal'] });
        const select = (next) => Directory.select(
          context.models,
          preset.groups,
          next,
          pins,
          platformCounts,
          seriesCatalog.bySlug
        );
        const selection = select(state);
        const alternatives = [];
        if (!selection.matchedCount && state.query.trim()) {
          for (const [key, value, label] of [
            ['series', [], '不限系列'],
            ['featuredMode', '', '取消精选限制'],
            ['aa', '', '不限 AA 评分'],
            ['consumption', '', '不限 Token 消耗'],
            ['imageInput', false, '不限图片输入'],
            ['mainland', false, '取消大陆可用限制'],
            ['onSale', false, '包含未在售模型'],
          ]) {
            if (key === 'series' ? !series.length : !state[key]) continue;
            const patch = { [key]: value };
            const count = select({ ...state, ...patch }).matchedCount;
            if (count) alternatives.push({ patch, count, label });
          }
        }
        showRelaxations(alternatives);
        host.hidden = !selection.visible.length && alternatives.length > 0;
        for (const input of seriesOptions.querySelectorAll('[data-model-series-option]')) {
          input.parentElement.querySelector('.model-series-count').textContent =
            selection.seriesCounts.get(input.value) || 0;
        }
        fields.disabled = false;
        search.disabled = false;
        reset.disabled = false;
        buttons.forEach((button) => {
          button.disabled = false;
          button.setAttribute(
            'aria-pressed',
            String(button.dataset.modelFeatured === featuredMode)
          );
        });
        viewButtons.forEach((button) => {
          button.disabled = false;
          button.setAttribute('aria-pressed', String(button.dataset.modelView === view));
        });
        host.classList.toggle('model-grid', view === 'cards');
        host.dataset.view = view;
        const scoreSort = root.BenchmarkScores.keys.includes(sort.value) ? sort.value : '';
        host.classList.toggle('is-score-sorted', !!scoreSort);
        host.classList.toggle('is-token-sorted', sort.value === 'tokenConsumptionRate');
        compare.setDirectory(pins, selection);
        const nextKey = JSON.stringify([
          view,
          scoreSort,
          selection.visible.map((model) => [
            model.slug,
            selection.pinned.has(model.slug),
            selection.featured.has(model.slug),
          ]),
        ]);
        if (nextKey !== renderedKey) {
          const table = host.querySelector('.model-directory-table');
          if (view === 'table' && table)
            table.tBodies[0].innerHTML = Directory.tableRowsHtml(selection, context);
          else {
            stickyHeader?.destroy();
            stickyHeader = null;
            if (view === 'table') host.innerHTML = Directory.tableHtml(selection, context);
            else if (!selection.visible.length)
              host.innerHTML = '<p class="tool-empty">没有匹配模型，试着清空搜索或减少条件。</p>';
            else {
              const nodes = selection.visible.map((model) => {
                const signature = `${scoreSort}:${selection.featured.has(model.slug)}:${selection.pinned.has(model.slug)}`;
                let cached = cardNodes.get(model.slug);
                if (!cached || cached.signature !== signature) {
                  const template = document.createElement('template');
                  template.innerHTML = Directory.cardHtml(model, context, {
                    sort: scoreSort,
                    featured: selection.featured.has(model.slug),
                    pinned: selection.pinned.has(model.slug),
                  });
                  cached = { signature, node: template.content.firstElementChild };
                  cardNodes.set(model.slug, cached);
                }
                return cached.node;
              });
              // Move only out-of-order cards; unchanged nodes keep focus and open popovers.
              let cursor = host.firstChild;
              for (const node of nodes) {
                if (node === cursor) cursor = cursor.nextSibling;
                else host.insertBefore(node, cursor);
              }
              while (cursor) {
                const next = cursor.nextSibling;
                cursor.remove();
                cursor = next;
              }
            }
          }
          renderedKey = nextKey;
        }
        if (view === 'table') {
          host
            .querySelector('.model-table-wrap thead')
            .querySelectorAll('[data-model-sort]')
            .forEach((button) => {
              const active = button.dataset.modelSort === sort.value;
              button
                .closest('th')
                .setAttribute(
                  'aria-sort',
                  active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'
                );
              button.classList.toggle('is-active-sort', active);
            });
          stickyHeader ||= root.CodingPlanStickyTableHeader.mount(
            host,
            host.querySelector('.model-table-wrap'),
            host.querySelector('table'),
            { filters: document.getElementById('modelControls'), fields: null }
          );
          stickyHeader.refresh();
        }
        document.getElementById('modelCount').textContent = Directory.countLabel(selection);
        root.StaticContent?.ready();
        host.dataset.mounted = '1';
        root.CodingPlanAnalytics?.results(
          { ...state, mainlandRequired: state.mainland },
          selection.matchedCount,
          {
            resultType: 'models',
            query: search.value,
            searchMatches: (query) =>
              Directory.select(context.models, preset.groups, { query }).matchedCount > 0,
          }
        );
      }
      sort.addEventListener('input', () => {
        direction = Directory.defaultDirection(sort.value);
      });
      seriesPicker.addEventListener('input', () => {
        series = [...seriesOptions.querySelectorAll('[data-model-series-option]:checked')].map(
          (input) => input.value
        );
      });
      seriesPicker.addEventListener('click', (event) => {
        const action = event.target.closest('[data-model-series-action]');
        if (action) {
          series =
            action.dataset.modelSeriesAction === 'all'
              ? seriesCatalog.options.map(({ key }) => key)
              : [];
          render();
        } else if (event.target.closest('[data-picker-close]')) closeSeries(true);
      });
      seriesPicker.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && seriesPicker.open) {
          event.preventDefault();
          closeSeries(true);
        }
      });
      seriesPicker.addEventListener('toggle', positionSeries);
      document.addEventListener('click', (event) => {
        if (seriesPicker.open && !seriesPicker.contains(event.target)) closeSeries();
      });
      root.addEventListener('resize', positionSeries);
      root.addEventListener('scroll', positionSeries, { passive: true });
      root.visualViewport?.addEventListener('resize', positionSeries);
      controls.addEventListener('input', render);
      viewButtons.forEach((button) =>
        button.addEventListener('click', () => {
          if (view === button.dataset.modelView) return;
          view = button.dataset.modelView;
          render();
        })
      );
      buttons.forEach((button) =>
        button.addEventListener('click', () => {
          featuredMode =
            featuredMode === button.dataset.modelFeatured ? '' : button.dataset.modelFeatured;
          render();
        })
      );
      reset.addEventListener('click', () => {
        search.value = '';
        featuredMode = '';
        sort.value = 'default';
        imageInput.checked = false;
        mainlandInput.checked = false;
        onSaleInput.checked = false;
        series = [];
        metricFilters.forEach((filter) => filter.reset());
        closeSeries();
        direction = 'asc';
        picker.sync();
        picker.close();
        render();
      });
      host.addEventListener('click', (event) => {
        const sorter = event.target.closest('[data-model-sort]');
        if (sorter) {
          const next = Directory.cycleSort(
            { key: sort.value, direction },
            sorter.dataset.modelSort
          );
          sort.value = next.key;
          direction = next.direction;
          picker.sync();
          render();
          return;
        }
        const button = event.target.closest('[data-model-pin]');
        if (!button) return;
        const slug = button.dataset.modelPin;
        pins = pins.includes(slug) ? pins.filter((id) => id !== slug) : [slug, ...pins];
        Directory.writePins(root.localStorage, pins);
        render();
        [...host.querySelectorAll('[data-model-pin]')]
          .find((item) => item.dataset.modelPin === slug)
          ?.focus({ preventScroll: true });
      });
      root.addEventListener('storage', (event) => {
        if (event.key === Directory.pinKey || event.key === null) {
          pins = Directory.readPins(root.localStorage, context.models);
          render();
        }
      });
      render();
      document.documentElement.classList.remove('model-filters-pending');
      root.DirectoryFilters.mount(
        document.getElementById('modelControls'),
        search,
        document.getElementById('modelCount'),
        {
          pausedFields: fields,
          controls: [
            {
              element: seriesPicker,
              label: '系列',
              picker: true,
              paused: true,
              read: () => [series.length > 0, seriesValue.textContent],
            },
            {
              element: onSaleInput.closest('label'),
              label: '只看在售',
              paused: true,
              read: () => [onSaleInput.checked, onSaleInput.checked ? '开启' : '关闭'],
            },
            {
              element: imageInput.closest('label'),
              label: '图片输入',
              paused: true,
              read: () => [imageInput.checked, imageInput.checked ? '开启' : '关闭'],
            },
            {
              element: mainlandInput.closest('label'),
              label: '中国大陆可用',
              paused: true,
              read: () => [mainlandInput.checked, mainlandInput.checked ? '开启' : '关闭'],
            },
            ...metricFilters,
            {
              element: document.querySelector('.model-featured-controls'),
              label: '精选模型',
              read: () => [
                !!featuredMode,
                buttons.find((button) => button.getAttribute('aria-pressed') === 'true')
                  ?.textContent || '全部模型',
              ],
            },
            {
              element: document.querySelector('.model-view-controls'),
              label: '视图',
              display: true,
              read: () => [view !== 'cards', view === 'table' ? '表格视图' : '卡片视图'],
            },
            {
              element: document.getElementById('modelSortPicker'),
              label: '排序',
              picker: true,
              display: true,
              read: () => [sort.value !== 'default', sort.selectedOptions[0]?.textContent || ''],
            },
          ],
        }
      );
      root.CodingPlanAnalytics?.toolStatus('ready');
    } catch (error) {
      root.CodingPlanToolPage.error(host, error, { preserveContent: true });
      root.StaticContent?.fail();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis);
