// Full pricing charts and interactions; the homepage uses only the shared core.
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ModelComparison = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const Core = root.ModelComparisonCore || require('./model-comparison-core.js');
  const UI = root.CodingPlanUI || require('./ui-core.js');
  const Numbers = root.NumberDisplay || require('./number-display.js');
  const Scores = root.BenchmarkScores || require('./benchmark-scores.js');
  const PriceChart = root.ModelPriceChart || require('./model-price-chart.js');
  const {
    BENCHMARKS,
    COMPARISON_TABLE_COLUMNS,
    escapeHtml,
    getPointPlatformKey,
    buildUsageChartPoints,
    buildIntelligenceChartPoints,
    buildUnitPriceVisualScale,
    buildUsageAttractiveZone,
    buildUsageAttractiveZoneSeries,
    buildVendorColorMap,
    buildModelColorMap,
    getPointColorKey,
    filterBySelectedColorKeys,
    getSoloPointLabelField,
    getPointLabelText,
    formatNumber,
    normalizeTokenUnit,
    tokenAmountInUnit,
    sortComparisonRows,
    comparisonTableColumns,
    unitPriceVisualHtml,
    comparisonTableRowHtml,
    normalizePresetPlatformScope,
    renderPresetComparisons,
    tooltipHtml,
    comparisonTableHtml,
  } = Core;
  const EXTRA_SORT_KEYS = [
    'tokenConsumptionRate',
    'priceIndexCnyPerM',
    'fiveHourTokenInM',
    'weeklyTokenInM',
  ];

  async function loadPresetConfig() {
    try {
      return await root.CodingPlanToolPage.loadPreset();
    } catch (error) {
      console.warn('常见对比配置加载失败:', error);
      return { groups: [] };
    }
  }

  function loadEcharts() {
    if (root.echarts) return Promise.resolve(root.echarts);
    if (root.__usageEchartsPromise) return root.__usageEchartsPromise;
    root.__usageEchartsPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-usage-echarts="1"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(root.echarts), { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = '/vendor/echarts.min.js';
      script.dataset.usageEcharts = '1';
      script.onload = () => resolve(root.echarts);
      script.onerror = () => reject(new Error('ECharts 加载失败'));
      document.head.appendChild(script);
    });
    return root.__usageEchartsPromise;
  }

  function renderShell(container, compact, methodHost, context) {
    const exportButton = (chart) =>
      `<button type="button" class="ui-icon-button ui-icon-button--soft" data-chart-export="${chart}" aria-label="保存图片" title="保存图片"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg></button>`;
    if (methodHost)
      methodHost.innerHTML = `<strong>统一口径：</strong>价格筛选和坐标统一按折合人民币计算，美元按当前站点汇率 USD 1 ≈ ¥${formatNumber(Number(root.appConfig && root.appConfig.usdToCnyRate) || 6.8, 2)}；表格保留原始币种。参考额度分别来自真实使用记录、官方 Token 额度、按扣减价格计算、请求估算或倍率换算，估算依据见备注。按价格计算时统一假设${formatNumber(context.workload.cacheHitRate * 100, 2)}%缓存命中率和${formatNumber(context.workload.outputRatio * 100, 2)}%的输出占比，未知额度不等于零。`;
    container.innerHTML = `
            <section class="usage-view" aria-labelledby="usageViewTitle">
                <header class="usage-heading">
                    <div><p class="usage-eyebrow">模型购买决策</p><h2 id="usageViewTitle">价格与额度</h2></div>
                    <p>把同一套餐下的不同模型拆成独立点，比较钱花在哪里、实际能换来多少额度和模型能力。 <a class="main-view-full-link" href="/pricing/">查看完整价格与额度 →</a></p>
                </header>

                <section class="usage-presets" data-presets aria-label="常见模型对比" hidden></section>
                <div class="usage-explorer-heading"><h3>完整对比</h3><p>使用筛选、图表与数据明细继续探索全部套餐和模型。</p></div>
                <div class="filter-bar surface-panel usage-filters" aria-label="图表筛选"${compact ? ' hidden' : ''}>
                    <div class="usage-color-control" aria-label="颜色区分方式"><span>颜色</span><div class="usage-segments" role="group" aria-label="颜色区分方式"><button type="button" data-color-mode="vendor" class="is-active" aria-pressed="true">按平台</button><button type="button" data-color-mode="model" aria-pressed="false">按模型</button></div></div>
                    <div class="usage-benchmark-control"><span>评分</span><div class="usage-segments" role="group" aria-label="评分指标">${Scores.keys.map((key, index) => `<button type="button" data-benchmark="${key}" class="${index === 0 ? 'is-active' : ''}" aria-pressed="${index === 0}">${BENCHMARKS[key].label}</button>`).join('')}</div></div>
                    <div class="usage-scale-control"><span>坐标轴</span><div class="usage-segments" data-scale="page" role="group" aria-label="坐标轴"><button type="button" data-scale-value="log" class="is-active" aria-pressed="true">对数</button><button type="button" data-scale-value="value" aria-pressed="false">线性</button></div></div>
                </div>
                <section class="pricing-chart-group" aria-label="价格与额度图表">
                <div class="tool-legend"><div class="usage-color-legend"><div data-color-legend></div></div></div>
                <article class="usage-chart-card price-intelligence-card">
                    <div class="usage-chart-head"><div><h3>模型能力与价格</h3><span class="price-chart-frontier" title="当前筛选下，不存在另一个价格不高、评分不低且至少一项更好的方案。仅比较综合单价与评分。">优势前沿</span></div>${exportButton('intelligence')}</div>
                    <div class="chart-y-caption"></div><div class="usage-chart-stage"><div class="usage-chart" data-chart="intelligence" role="img" aria-label="模型能力和综合单价散点图"></div><div class="usage-empty" data-empty="intelligence" hidden>当前条件下没有可绘制的评分与价格；请调整上方筛选或坐标轴。</div></div>
                </article>
                <article class="usage-chart-card" data-usage-card>
                    <div class="usage-chart-head"><div><h3 data-usage-title>首月价格与月额度</h3><span class="usage-zone-key"></span></div>${exportButton('usage')}</div>
                    <div class="chart-y-caption"></div><div class="usage-chart-stage"><div class="usage-chart" data-chart="usage" role="img" aria-label="首月价格和月 Token 散点图"></div><div class="usage-empty" data-empty="usage" hidden>当前条件下没有可绘制的首月价格与月额度。<button type="button" class="price-chart-clear" data-chart-reset>重置筛选</button></div></div>
                </article>
                <div class="price-chart-detail" data-chart-detail></div>
                </section>
                <article class="usage-chart-card usage-data-card">
                    <div class="usage-chart-head">${compact ? '' : '<div class="usage-detail-summary"><span class="usage-table-count" data-table-count="comparison"></span></div>'}</div>
                    ${comparisonTableHtml(compact)}
                </article>
            </section>`;
  }

  function chartBase(tooltipFormatter) {
    return {
      animation: !(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches),
      animationDuration: 250,
      grid: { left: 76, right: 28, top: 28, bottom: 58, containLabel: false },
      tooltip: {
        borderColor: '#d9e3f0',
        borderWidth: 1,
        padding: 12,
        extraCssText: 'border-radius:10px;box-shadow:0 6px 24px #1d41641c;',
        trigger: 'item',
        confine: true,
        appendToBody: false,
        formatter: tooltipFormatter,
      },
      textStyle: {
        fontFamily: '"Avenir Next", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
      },
    };
  }

  function mountStickyLegend(container, onDockChange) {
    const legend = container.querySelector('.pricing-chart-group > .tool-legend');
    const header = document.querySelector('.site-header');
    const filters = document.getElementById('toolFilters');
    let docked = false;
    let frame = 0;
    function update() {
      frame = 0;
      const top =
        Math.max(
          0,
          header?.getBoundingClientRect().bottom || 0,
          filters?.classList.contains('directory-filters-stuck')
            ? filters.getBoundingClientRect().bottom
            : 0
        ) + 8;
      legend.style.setProperty('--chart-legend-top', `${top}px`);
      // A fully expanded model list must remain readable on short screens.
      const available =
        (root.visualViewport?.height || root.innerHeight) -
        top -
        legend.getBoundingClientRect().height;
      legend.classList.toggle('is-sticky', available >= 160);
      const reached = legend.parentElement.getBoundingClientRect().top <= top;
      const sticky = available >= 160 && reached;
      legend.classList.toggle('is-docked', sticky);
      // Keep manual expansion until the group returns, even if it becomes too tall to stick.
      if ((!docked && sticky) || (docked && !reached)) {
        docked = sticky;
        onDockChange(docked);
      }
    }
    function schedule() {
      if (!frame) frame = root.requestAnimationFrame(update);
    }
    // Focus or scroll anchoring can return the legend to its inline position before the next frame.
    legend.addEventListener('click', (event) => {
      if (!event.target.closest('[data-legend-toggle]')) return;
      root.cancelAnimationFrame(frame);
      update();
    });
    root.addEventListener('scroll', schedule, { passive: true });
    root.addEventListener('resize', schedule);
    root.visualViewport?.addEventListener('resize', schedule);
    const observer = new root.ResizeObserver(schedule);
    [legend, header, filters].filter(Boolean).forEach((element) => observer.observe(element));
    if (filters)
      new root.MutationObserver(schedule).observe(filters, {
        attributes: true,
        attributeFilter: ['class'],
      });
    update();
  }

  function seriesByColor(points, colorMode, colors, mapPoint, seriesPrefix, pointLabelField) {
    const grouped = new Map();
    points.forEach((point) => {
      const key = getPointColorKey(point, colorMode);
      const label = colorMode === 'model' ? point.modelName : getPointLabelText(point, 'vendor');
      if (!grouped.has(key)) grouped.set(key, { label, data: [] });
      grouped.get(key).data.push(mapPoint(point));
    });
    return [...grouped.entries()].map(([key, group]) => ({
      id: `${seriesPrefix}:${key}`,
      name: group.label,
      type: 'scatter',
      symbolSize: 11,
      data: group.data,
      itemStyle: { color: colors[key], opacity: 0.88, borderColor: '#fff', borderWidth: 1 },
      emphasis: {
        focus: 'series',
        blurScope: 'coordinateSystem',
        scale: 1.25,
        itemStyle: { opacity: 1, borderWidth: 2 },
      },
      blur: { itemStyle: { opacity: 0.1 } },
      label: {
        show: Boolean(pointLabelField),
        position: 'right',
        distance: 6,
        color: '#475569',
        fontSize: 11,
        formatter: (params) => getPointLabelText(params.data.meta, pointLabelField),
      },
    }));
  }

  function labelUsageBudgets(chart, option) {
    const scatter = option.series.filter((series) => series.type === 'scatter');
    // Single-model/platform views already label the complementary dimension.
    if (scatter.some((series) => series.label.show)) return;
    const points = scatter.flatMap((series) => series.data);
    const plans = new Map();
    for (const point of points) {
      const current = plans.get(point.meta.planSlug);
      if (!current || point.value[1] > current.value[1]) plans.set(point.meta.planSlug, point);
    }
    const compact = chart.getWidth() < 600;
    const selected = new Set();
    let floor = -Infinity;
    for (const ceiling of [50, 100, 200, 500, 1000, 2000, Infinity]) {
      const candidates = [...plans.values()]
        .filter((point) => point.value[0] > floor && point.value[0] <= ceiling)
        .sort((a, b) => b.value[1] - a.value[1] || a.value[0] - b.value[0]);
      candidates.slice(0, compact ? 1 : 2).forEach((point) => selected.add(point));
      floor = ceiling;
    }
    const layout = PriceChart.labelLayout(chart);
    for (const series of scatter) {
      series.labelLayout = layout;
      series.labelLine = {
        show: false,
        length2: 0,
        lineStyle: { color: '#94a3b8', width: 0.8, opacity: 0.7 },
      };
      for (const point of series.data) {
        const show = selected.has(point);
        point.symbolSize = show ? 12 : 11;
        point.labelPriority = show ? 2 : 0;
        if (!show) {
          point.label = { show: false };
          continue;
        }
        point.label = {
          show,
          formatter: `${point.meta.platformName} · ${point.meta.planName}`,
          position: 'top',
          distance: 9,
          fontSize: compact ? 11 : 12,
          fontWeight: 600,
          color: '#193856',
          lineHeight: 16,
          textBorderColor: 'rgba(255,255,255,.94)',
          textBorderWidth: 3,
        };
      }
    }
  }

  async function mountModelComparisonView(container, options) {
    if (!container) return;
    if (container.__usageMounted) {
      requestAnimationFrame(() => {
        container.__usageCharts && container.__usageCharts.forEach((chart) => chart.resize());
      });
      return;
    }
    if (container.__usageMountPromise) return container.__usageMountPromise;
    const mountOptions = options || {};
    let cleanupListeners;
    container.__usageCleanup = () => {
      cleanupListeners?.();
      container.__usageCharts?.forEach((chart) => chart.dispose());
      container.__usageCharts = null;
      container.__usageMounted = false;
      container.__usageMountPromise = null;
      container.__usageSyncUrl = null;
      container.__usageCleanup = null;
    };
    container.__usageMountPromise = (async () => {
      const Directory = mountOptions.directory;
      container.classList.toggle('pricing-directory', Boolean(Directory));
      const [echarts, data, presetConfig] = await Promise.all([
        loadEcharts(),
        mountOptions.data || root.CodingPlanToolPage.load(),
        mountOptions.preset || loadPresetConfig(),
      ]);
      renderShell(container, Boolean(Directory), mountOptions.methodHost, data.context);
      const context = data.context;
      context.modelGroups = presetConfig.groups || [];
      const rate = (root.appConfig && root.appConfig.usdToCnyRate) || 6.8;
      const originalPoints = root.EntityData.buildComparisonPoints(context, rate, {
        includeUnknown: true,
      });
      let priceBasis = root.EntityData.displayPriceBasis();
      let points = root.EntityData.withComparisonPriceBasis(originalPoints, context, priceBasis);
      let savedPins = Directory ? Directory.readPins(root.localStorage, points) : [];
      let tableRenderKey = '',
        tableScaleType = null,
        selectionKey = '',
        pageIndex = 0;
      let featuredPointSlugs = new Set(),
        featuredStyleKey = '';
      const search = mountOptions.search;
      let lastPreviewKey;
      const showRelaxations =
        Directory && root.CodingPlanToolPage.mountRelaxations(container, '报价', '条明细');
      let renderFrame = 0;
      const platformMap = new Map();
      points.forEach((point) => {
        platformMap.set(getPointPlatformKey(point), point.platformName);
      });
      const platforms = [...platformMap.entries()].sort((a, b) =>
        a[1].localeCompare(b[1], 'zh-CN')
      );
      const modelMap = new Map();
      points.forEach((point) => modelMap.set(point.modelSlug, point.modelName));
      const models = UI.prioritizeFeaturedModels(
        [...modelMap.entries()]
          .map(([slug, name]) => ({ slug, name }))
          .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')),
        context.modelGroups
      ).map((model) => [model.slug, model.name]);
      const platformColors = {
        ...buildVendorColorMap(platforms.map(([key]) => key)),
        'bytedance-ark-agent': '#cc4369',
        'bytedance-ark': '#008daa',
        zhipu: '#7851c4',
        minimax: '#e58a12',
        kimi: '#46963b',
        'deepseek-official': '#00706f',
        opencode: '#a57849',
        codex: '#235ed1',
        claude: '#c05326',
        'google-ai': '#4b43aa',
        'command-code': '#49647d',
      };
      const modelColors = buildModelColorMap(models.map(([id]) => id));
      const focusRelationSlugs = new Set(mountOptions.focusRelationSlugs || []);
      let locatedRelationSlug = null;
      container.classList.toggle('is-full-tool', mountOptions.mode === 'full');
      const state = {
        selectedColorKeys: new Set(),
        legendExpanded: root.innerWidth > 760,
        filters: root.CodingPlanFilters.createDefaultState(root.appConfig, mountOptions),
        benchmark: 'artificialAnalysis',
        colorMode: 'vendor',
        axisScale: 'log',
        presetPlatformScope: 'featured',
        selectedChartSlug: null,
        tokenUnit: root.CodingPlanDisplaySettings?.getTokenUnit() || 'yi',
      };
      const colorControl = container.querySelector('.usage-color-control');
      if (mountOptions.colorControlHost) mountOptions.colorControlHost.append(colorControl);
      function onColorModeClick(event) {
        const button = event.target.closest('[data-color-mode]');
        if (!button || state.colorMode === button.dataset.colorMode) return;
        state.colorMode = button.dataset.colorMode;
        state.selectedColorKeys.clear();
        render();
      }
      colorControl.addEventListener('click', onColorModeClick);
      const benchmarkControl = container.querySelector('.usage-benchmark-control');
      if (mountOptions.benchmarkControlHost)
        mountOptions.benchmarkControlHost.append(benchmarkControl);
      function onBenchmarkClick(event) {
        const button = event.target.closest('[data-benchmark]');
        if (!button || state.benchmark === button.dataset.benchmark) return;
        state.benchmark = button.dataset.benchmark;
        if (Scores.keys.includes(tableSortState.comparison.key))
          tableSortState.comparison.key = state.benchmark;
        // Only the rating, table and shared readout depend on the benchmark.
        render({ reuseQuota: true });
      }
      benchmarkControl.addEventListener('click', onBenchmarkClick);
      const scaleControl = container.querySelector('.usage-scale-control');
      if (mountOptions.scaleControlHost) mountOptions.scaleControlHost.append(scaleControl);
      function onAxisScaleClick(event) {
        const button = event.target.closest('[data-scale-value]');
        if (!button || state.axisScale === button.dataset.scaleValue) return;
        state.axisScale = button.dataset.scaleValue;
        render();
      }
      scaleControl.addEventListener('click', onAxisScaleClick);
      const usageChart = echarts.init(container.querySelector('[data-chart="usage"]'));
      container.__usageCharts = [usageChart];
      const intelligenceChart = echarts.init(
        container.querySelector('[data-chart="intelligence"]')
      );
      container.__usageCharts.push(intelligenceChart);

      const tableSortState = {
        comparison: { key: 'unitPriceCnyPerM', direction: 'asc' },
      };
      const Url = root.CodingPlanFilterUrl;
      const sortableKeys = COMPARISON_TABLE_COLUMNS.filter(
        (column) => column.sortable !== false
      ).map((column) => column.key);
      const urlSchema = Directory && {
        query: Url.text('q'),
        key: Url.choice('sort', sortableKeys, 'unitPriceCnyPerM'),
        direction: Url.choice('direction', ['asc', 'desc'], 'asc'),
        benchmark: Url.choice('benchmark', Scores.keys, 'artificialAnalysis'),
        colorMode: Url.choice('color', ['vendor', 'model'], 'vendor'),
        axisScale: Url.choice('scale', ['log', 'value'], 'log'),
        extraColumns: Url.flag('extraColumns'),
      };
      if (Directory) {
        const saved = Url.read(urlSchema);
        search.value = saved.query || '';
        state.benchmark =
          saved.benchmark || (Scores.keys.includes(saved.key) ? saved.key : 'artificialAnalysis');
        mountOptions.columns.checked =
          saved.extraColumns === true || EXTRA_SORT_KEYS.includes(saved.key);
        container.classList.toggle('show-all-columns', mountOptions.columns.checked);
        state.colorMode = saved.colorMode || 'vendor';
        state.axisScale = saved.axisScale || 'log';
        const requestedSort = new URLSearchParams(root.location.search).get('sort');
        const validSort = requestedSort === null || sortableKeys.includes(requestedSort);
        tableSortState.comparison = {
          key: saved.key || 'unitPriceCnyPerM',
          direction: validSort ? saved.direction || 'asc' : 'asc',
        };
        if (Scores.keys.includes(tableSortState.comparison.key))
          tableSortState.comparison.key = state.benchmark;
      }
      const latestTableRows = { comparison: [] };
      let renderedPresetKey = null;
      let latestPriceGroups = [];
      let usageGroups = [];
      let selectedFromUsage = false;
      let previewPoint;
      const linkedCharts = [intelligenceChart, usageChart].map((chart) => {
        const ring = document.createElement('span');
        ring.className = 'linked-quote-ring';
        ring.hidden = true;
        chart.getDom().parentElement.append(ring);
        return { chart, ring, positions: new Map() };
      });
      let onPinStorage;

      function applyExternalFilter(external) {
        const view = mountOptions.getFilterView?.();
        // Only annotate rows; reuse the existing featured projection without changing selection or order.
        const styleKey = JSON.stringify(view?.featuredState);
        if (Directory && styleKey !== featuredStyleKey) {
          featuredStyleKey = styleKey;
          featuredPointSlugs = new Set(
            view?.featuredState
              ? root.CodingPlanFilters.filterFeaturedPoints(points, view.featuredState, {
                  context,
                  usdToCnyRate: rate,
                }).map((point) => point.slug)
              : []
          );
        }
        if (view) external = view.state;
        state.featuredOnly = view?.featuredOnly === true;
        if (!external) return;
        state.filters = external;
        state.tokenUnit = normalizeTokenUnit(external.tokenUnit);
      }

      // Chart loading can outlive a user's first filter change; read the current controller.
      const currentFilters =
        mountOptions.mode === 'full'
          ? document.getElementById('toolFilters')?.filterController?.getState()
          : root.__codingplanUnifiedFiltersState;
      applyExternalFilter(currentFilters || mountOptions.filterState);

      function colorContext(visiblePoints) {
        const byModel = state.colorMode === 'model';
        const colors = byModel ? modelColors : platformColors;
        const entries = new Map();
        visiblePoints.forEach((point) => {
          const key = getPointColorKey(point, state.colorMode);
          const label = byModel ? point.modelName : getPointLabelText(point, 'vendor');
          entries.set(key, label);
        });
        return { colors, entries };
      }

      function layoutColorLegend() {
        const list = container.querySelector('[data-color-legend]');
        const toggle = list.querySelector('[data-legend-toggle]');
        if (!toggle || !list.clientWidth) return;
        const items = [...list.querySelectorAll('[data-color-key]')];
        const all = list.querySelector('[data-legend-all]');
        items.forEach((item) => {
          item.hidden = false;
          item.style.maxWidth = '';
        });
        toggle.hidden = false;
        toggle.setAttribute('aria-expanded', String(state.legendExpanded));
        toggle.lastChild.textContent = state.legendExpanded ? '收起' : '展开全部';
        const available = list.getBoundingClientRect().width;
        const cssGap = parseFloat(root.getComputedStyle(list).columnGap) || 0;
        const scale = available / list.clientWidth;
        const gap = cssGap * scale;
        if (all) all.hidden = root.innerWidth <= 650;
        const reserved = all?.offsetWidth ? all.getBoundingClientRect().width + gap : 0;
        const total =
          reserved +
          items.reduce((sum, item) => sum + item.getBoundingClientRect().width, 0) +
          Math.max(0, items.length - 1) * gap;
        if (total <= available) {
          toggle.hidden = true;
          return;
        }
        if (state.legendExpanded) return;
        const spaceForItems = Math.max(
          0,
          available - reserved - toggle.getBoundingClientRect().width - gap
        );
        let used = 0;
        let filled = false;
        items.forEach((item, index) => {
          item.style.maxWidth = `calc(100% - ${toggle.offsetWidth}px - ${cssGap + 2}px)`;
          const width = item.getBoundingClientRect().width;
          const next = used + (index ? gap : 0) + width;
          // Fractional pixels and flex layout rounding can otherwise push the toggle onto a new line.
          if (filled || next > spaceForItems - scale) {
            item.hidden = true;
            filled = true;
          } else used = next;
        });
      }

      function renderColorLegend(context) {
        const entries = [...context.entries.entries()]
          .map(([slug, name]) => ({ slug, name }))
          .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
        const ordered =
          state.colorMode === 'model'
            ? UI.prioritizeFeaturedModels(entries, presetConfig.groups)
            : entries;
        container.querySelector('[data-color-legend]').innerHTML =
          (ordered.length
            ? `<button type="button" class="usage-legend-item" data-legend-all aria-pressed="${!state.selectedColorKeys.size}">全部${state.colorMode === 'model' ? '模型' : '平台'}</button>`
            : '') +
          ordered
            .map(({ slug: key, name: label }) => {
              const selected = state.selectedColorKeys.has(key);
              return `<button type="button" class="usage-legend-item${selected ? ' is-selected' : ''}" data-color-key="${escapeHtml(key)}" aria-pressed="${selected}"><i style="background:${context.colors[key]}"></i><span>${escapeHtml(label)}</span></button>`;
            })
            .join('') +
          (ordered.length
            ? `<button type="button" class="usage-legend-toggle" data-legend-toggle aria-expanded="false"><svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 5 4 4 4-4M5 10l4 4 4-4"/></svg>展开全部</button>`
            : '');
        layoutColorLegend();
      }

      function syncUrl() {
        if (Directory)
          Url.replace(
            urlSchema,
            {
              query: search.value,
              ...tableSortState.comparison,
              benchmark: state.benchmark,
              colorMode: state.colorMode,
              axisScale: state.axisScale,
              extraColumns: mountOptions.columns.checked,
            },
            { remove: ['allScores', 'chartBilling'] }
          );
      }

      function renderDataTable(tableName, rows, locateSlug) {
        latestTableRows[tableName] = rows || [];
        const sort = tableSortState[tableName];
        const retainSlugs = [mountOptions.focusRelationSlug, locatedRelationSlug];
        if (container.__usageMounted) syncUrl();
        // 地区限制也适用于置顶例外，关闭开关后恢复原置顶记录。
        const pins = state.filters.mainlandRequired
          ? savedPins.filter((slug) => {
              const point = points.find((item) => item.slug === slug);
              return (
                point &&
                root.CodingPlanFilters.isMainlandPlatform(context.platformBySlug.get(point.platformSlug)) &&
                root.CodingPlanFilters.isMainlandModel(context.modelBySlug.get(point.modelSlug))
              );
            })
          : savedPins;
        let sorted = Directory
          ? Directory.tableRows(rows, points, pins, sortComparisonRows, sort, {
              priceBasis,
              retainSlugs,
            })
          : sortComparisonRows(rows, sort.key, sort.direction, { priceBasis });
        const scale = buildUnitPriceVisualScale(sorted, state.axisScale);
        const colors = state.colorMode === 'model' ? modelColors : platformColors;
        const today = root.ChangeNotices.day();
        let renderKey = '';
        if (Directory) {
          const nextSelectionKey = JSON.stringify([
            sorted.map((point) => point.slug),
            priceBasis,
            pins,
            sort,
          ]);
          if (selectionKey !== nextSelectionKey) {
            pageIndex = 0;
            selectionKey = nextSelectionKey;
          }
          const matchedRows = Core.preferredServiceRows(rows, retainSlugs);
          mountOptions.updateSummary?.(Directory.quoteSummary(
            state.filters.modelSlugs, matchedRows, sorted, mountOptions.sourcePlatform
          ));
          const pagination = Directory.paginate(
            sorted,
            [...pins, ...focusRelationSlugs],
            pageIndex,
            { locateSlug }
          );
          pageIndex = pagination.page;
          container.querySelector('.usage-data-card .usage-chart-head').hidden =
            pagination.pages === 1;
          sorted = pagination.rows;
          container.querySelectorAll('[data-price-pagination]').forEach((pager) => {
            pager.hidden = pagination.pages === 1;
            pager.querySelector('[data-price-page-label]').textContent =
              `${pageIndex + 1} / ${pagination.pages} 页`;
            pager
              .querySelectorAll('[data-price-page]')
              .forEach(
                (button) =>
                  (button.disabled =
                    button.dataset.pricePage === 'next'
                      ? pageIndex >= pagination.pages - 1
                      : pageIndex === 0)
              );
          });
          renderKey = JSON.stringify([
            today,
            nextSelectionKey,
            pageIndex,
            state.tokenUnit,
            state.colorMode,
            state.benchmark,
            featuredStyleKey,
          ]);
          const totalRows = Core.preferredServiceRows(points, retainSlugs).length;
          const label = `${state.featuredOnly ? '精选 ' + matchedRows.length + ' 条明细' : matchedRows.length + ' / ' + totalRows + ' 条明细'}${pins.length ? ' · 置顶 ' + pins.length + ' 条' : ''}`;
          mountOptions.count.textContent = label;
          root.CodingPlanAnalytics?.platformSearch?.('price_details', mountOptions.search.value, matchedRows, 'price');
          root.CodingPlanAnalytics?.results(
            mountOptions.getFilterView().state,
            matchedRows.length,
            {
              source: analyticsSource,
              query: mountOptions.search.value,
              featuredOnly: state.featuredOnly,
              resultType: 'quotes',
              searchMatches: state.featuredOnly
                ? null
                : (query) => Directory.search(points, query).length > 0,
            }
          );
          if (tableRenderKey === renderKey) {
            if (tableScaleType !== state.axisScale) {
              UI.invalidateTableRows(container.querySelector(`[data-table-body="${tableName}"]`));
              const bySlug = new Map(sorted.map((point) => [point.slug, point]));
              container
                .querySelectorAll(`[data-table-body="${tableName}"] [data-point-id]`)
                .forEach((row) => {
                  const point = bySlug.get(row.dataset.pointId);
                  row.querySelector('.usage-table-price-visual').innerHTML = unitPriceVisualHtml(
                    point,
                    state.tokenUnit,
                    { scale, color: colors[getPointColorKey(point, state.colorMode)] }
                  );
                });
              tableScaleType = state.axisScale;
            }
            return;
          }
          tableRenderKey = renderKey;
        }
        tableScaleType = state.axisScale;
        const body = container.querySelector(`[data-table-body="${tableName}"]`);
        const noticeSeen = new Set();
        const tableRows = sorted.length
          ? sorted
              .map((point) =>
                comparisonTableRowHtml(point, state.tokenUnit, {
                  scale,
                  priceBasis,
                  changes: context.changes,
                  today,
                  noticeSeen,
                  focused: focusRelationSlugs.has(point.slug),
                  compactIdentity: Boolean(Directory),
                  pinned: pins.includes(point.slug),
                  featured: featuredPointSlugs.has(point.slug),
                  color: colors[getPointColorKey(point, state.colorMode)],
                })
              )
          : [`<tr><td class="table-empty-cell" colspan="${comparisonTableColumns(Boolean(Directory)).length}"><div class="usage-table-empty table-empty-message">当前筛选下没有可展示的数据；请在上方调整条件，或点击“${Directory ? '恢复默认' : '重置筛选'}”。</div></td></tr>`];
        UI.updateTableRows(body, tableRows);
        UI.syncNotePreviews(body);
        if (Directory) {
          const priceHeaderBtn = container.querySelector(
            `[data-table="${tableName}"] th[data-sort-key="price"] .table-sort-button`
          );
          if (priceHeaderBtn) {
            const label =
              priceHeaderBtn.querySelector('.usage-table-price-label') || priceHeaderBtn;
            label.textContent = '首月价格';
          }
        }
        container.querySelectorAll('[data-comparison-col]').forEach((cell) => {
          const key = cell.dataset.comparisonCol;
          cell.hidden = Scores.keys.includes(key) && key !== state.benchmark;
        });
        if (!Directory)
          container.querySelector(`[data-table-count="${tableName}"]`).textContent =
            `${sorted.length} 条`;
        container
          .querySelectorAll(`[data-table="${tableName}"] th[data-sort-key]`)
          .forEach((header) => {
            const active = header.dataset.sortKey === sort.key;
            header.classList.toggle('sort-asc', active && sort.direction === 'asc');
            header.classList.toggle('sort-desc', active && sort.direction === 'desc');
            header.setAttribute(
              'aria-sort',
              active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
            );
          });
      }

      if (Directory) {
        mountOptions.columns.addEventListener('change', () => {
          container.classList.toggle('show-all-columns', mountOptions.columns.checked);
          if (
            !mountOptions.columns.checked &&
            EXTRA_SORT_KEYS.includes(tableSortState.comparison.key)
          )
            tableSortState.comparison = { key: 'unitPriceCnyPerM', direction: 'asc' };
          renderDataTable('comparison', latestTableRows.comparison);
        });
        const pagerHtml =
          '<button class="tool-button" type="button" data-price-page="first">第一页</button><button class="tool-button" type="button" data-price-page="previous">上一页</button><span data-price-page-label aria-live="polite"></span><button class="tool-button" type="button" data-price-page="next">下一页</button>';
        const pager = document.createElement('div');
        pager.className = 'price-pagination';
        pager.dataset.pricePagination = '';
        pager.innerHTML = pagerHtml;
        const card = container.querySelector('.usage-data-card');
        card.append(pager);
        const topPager = pager.cloneNode(true);
        card.querySelector('.usage-chart-head').append(topPager);
        search.addEventListener('input', () => {
          cancelAnimationFrame(renderFrame);
          renderFrame = requestAnimationFrame(() => {
            renderFrame = 0;
            render();
          });
        });
        search.addEventListener('codingplan:flush-search', () => {
          if (!renderFrame) return;
          cancelAnimationFrame(renderFrame);
          renderFrame = 0;
          render();
        });
        document.getElementById('toolFilters').addEventListener(
          'click',
          (event) => {
            if (event.target.closest('[data-filter-action="restore-defaults"]')) {
              state.benchmark = 'artificialAnalysis';
              state.axisScale = 'log';
              state.selectedChartSlug = null;
              search.value = '';
              tableSortState.comparison = { key: 'unitPriceCnyPerM', direction: 'asc' };
            }
          },
          true
        );
        onPinStorage = (event) => {
          if (event.key === Directory.pinKey || event.key === null) {
            savedPins = Directory.readPins(root.localStorage, points);
            renderDataTable('comparison', latestTableRows.comparison);
          }
        };
        root.addEventListener('storage', onPinStorage);
      }

      function setScatterOptions(chart, option, usage) {
        const compact = chart.getWidth() < 480;
        const axis = option.yAxis;
        chart.getDom().closest('.usage-chart-card').querySelector('.chart-y-caption').textContent =
          (usage ? `月额度（${Numbers.tokenUnit(state.tokenUnit)} Token）` : axis.name) + ' ↑';
        // Keep the axis name in the option for standalone PNG exports.
        axis.nameTextStyle = { opacity: 0 };
        option.grid = { left: compact ? 35 : 42, right: compact ? 21 : 27, top: 30, bottom: 50 };
        for (const current of [axis, option.xAxis]) {
          current.axisLine = { show: false };
          current.axisTick = { show: false };
          Object.assign(current.axisLabel, {
            hideOverlap: true,
            fontSize: compact ? 10 : 11.5,
            margin: 10,
            color: '#576c86',
          });
        }
        option.xAxis.nameTextStyle = { color: '#4b627e', fontSize: 12 };
        option.xAxis.nameGap = 34;
        option.xAxis.splitLine.lineStyle = { type: 'dashed', color: '#dbe6f2' };
        axis.splitLine.lineStyle = { color: '#e4ebf4' };
        if (axis.type === 'log' && !compact) {
          const ticks = [];
          for (
            let power = Math.floor(Math.log10(axis.min));
            power <= Math.ceil(Math.log10(axis.max));
            power++
          )
            for (const factor of [1, 3]) {
              const tick = Number((factor * 10 ** power).toPrecision(12));
              if (tick >= axis.min && tick <= axis.max) ticks.push(tick);
            }
          axis.axisLabel.customValues = ticks;
          axis.splitLine.customValues = ticks;
        }
        if (!usage && option.xAxis.type === 'log') {
          const prices = option.series
            .filter((s) => s.type === 'scatter')
            .flatMap((s) => s.data.map((d) => d.value[0]));
          Object.assign(option.xAxis, Core.getChartAxisBounds(prices, 'log'));
        }
        PriceChart.configurePriceAxis(option.xAxis, option.series, chart.getWidth());
        // Both scatter charts use actual label bounds, including hidden labels
        // that appear on hover. Keep names inside the canvas without moving data.
        const priceLabelLayout = usage ? null : PriceChart.labelLayout(chart);
        for (const series of option.series) {
          if (series.type !== 'scatter') continue;
          if (!usage) {
            // One shared placement pass across colors gives the frontier first choice.
            series.labelLayout = priceLabelLayout;
            continue;
          }
          series.labelLayout = ({ rect, labelRect }) => {
            const margin = 4;
            const width = chart.getWidth();
            let x = labelRect.x;
            if (x + labelRect.width > width - margin) x = rect.x - labelRect.width - 9;
            x = Math.max(margin, Math.min(x, width - labelRect.width - margin));
            return {
              x: x + labelRect.width / 2,
              y: Math.max(
                margin,
                Math.min(labelRect.y, chart.getHeight() - labelRect.height - margin)
              ),
              align: 'center',
              verticalAlign: 'top',
              hideOverlap: true,
            };
          };
        }
        if (usage) labelUsageBudgets(chart, option);
        const linked = linkedCharts.find((entry) => entry.chart === chart);
        linked.positions.clear();
        for (const series of option.series) {
          if (series.type !== 'scatter') continue;
          series.blur = { itemStyle: { opacity: 0.14 } };
          for (const item of series.data)
            for (const point of item.members || [item.meta])
              linked.positions.set(point.slug, item.value);
        }
        if (linked.positions.size > 500) {
          option.animation = false;
          option.stateAnimation = { duration: 0 };
        }
        chart.setOption(option, true);
      }

      function intelligenceSeries(compact, overview = true) {
        return PriceChart.buildSeries(latestPriceGroups, {
          benchmark: state.benchmark,
          colors: state.colorMode === 'model' ? modelColors : platformColors,
          colorMode: state.colorMode,
          tokenUnit: state.tokenUnit,
          compact,
          overview,
          selectedSlug: state.selectedChartSlug,
        });
      }

      let analyticsSource;
      function render({ reuseQuota = false } = {}) {
        const priceLabel = '首月价格';
        container.querySelector('[data-usage-title]').textContent = `${priceLabel}与月额度`;
        container
          .querySelector('[data-chart="usage"]')
          .setAttribute('aria-label', `${priceLabel}和月 Token 散点图`);
        container.querySelector('[data-empty="usage"]').firstChild.textContent =
          `当前条件下没有可绘制的${priceLabel}与月额度。`;
        scaleControl.querySelectorAll('[data-scale-value]').forEach((button) => {
          const active = button.dataset.scaleValue === state.axisScale;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        });
        colorControl.querySelectorAll('[data-color-mode]').forEach((button) => {
          const active = button.dataset.colorMode === state.colorMode;
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        });
        benchmarkControl.querySelectorAll('[data-benchmark]').forEach((button) => {
          button.classList.toggle('is-active', button.dataset.benchmark === state.benchmark);
          button.setAttribute('aria-pressed', String(button.dataset.benchmark === state.benchmark));
        });
        const presetRenderKey = `${state.tokenUnit}:${state.presetPlatformScope}:${priceBasis}`;
        if (renderedPresetKey !== presetRenderKey) {
          if (!mountOptions.hidePresets)
            renderPresetComparisons(
              container.querySelector('[data-presets]'),
              presetConfig,
              points,
              state.tokenUnit,
              state.presetPlatformScope
            );
          renderedPresetKey = presetRenderKey;
        }
        const emptyFeatured =
          state.featuredOnly &&
          (!state.filters.platformSlugs?.length || !state.filters.modelSlugs?.length);
        let filtered = emptyFeatured
          ? []
          : (state.featuredOnly
              ? root.CodingPlanFilters.filterFeaturedPoints
              : root.CodingPlanFilters.filterPoints)(points, state.filters, {
              context,
              usdToCnyRate: rate,
              priceBasis,
            });
        if (Directory) {
          search.disabled = state.featuredOnly;
          search
            .closest('.tool-result-bar')
            .classList.toggle('is-search-paused', state.featuredOnly);
          filtered = Directory.search(filtered, state.featuredOnly ? '' : search.value);
          const previewKey = JSON.stringify([
            state.filters,
            search.value,
            priceBasis,
            locatedRelationSlug,
          ]);
          if (state.featuredOnly) {
            lastPreviewKey = null;
            showRelaxations([]);
          } else if (lastPreviewKey !== previewKey) {
            lastPreviewKey = previewKey;
            const { counts, alternatives } = Directory.previews(
              points,
              state.filters,
              search.value,
              {
                context,
                usdToCnyRate: rate,
                priceBasis,
                retainSlugs: [mountOptions.focusRelationSlug, locatedRelationSlug],
              },
              !filtered.length
            );
            root.CodingPlanFilterControls.updateCounts(
              document.getElementById('toolFilters'),
              counts,
              '条明细'
            );
            showRelaxations(alternatives);
          }
        }
        const availableColorKeys = new Set(
          filtered.map((point) => getPointColorKey(point, state.colorMode))
        );
        state.selectedColorKeys = new Set(
          [...state.selectedColorKeys].filter((key) => availableColorKeys.has(key))
        );
        const visibleFiltered = filterBySelectedColorKeys(
          filtered,
          state.colorMode,
          state.selectedColorKeys
        );
        const usageCard = container.querySelector('[data-usage-card]');
        const wasUsageHidden = usageCard.hidden;
        usageCard.hidden = state.filters.billingMode === 'payg';
        if (wasUsageHidden !== usageCard.hidden) {
          intelligenceChart.resize();
          if (!usageCard.hidden) usageChart.resize();
        }
        const usagePoints = buildUsageChartPoints(visibleFiltered);
        const intelligencePoints = buildIntelligenceChartPoints(
          visibleFiltered,
          state.benchmark,
          state.axisScale
        );
        latestPriceGroups = PriceChart.groupPoints(intelligencePoints, state.benchmark);
        const byQuota = new Map();
        for (const point of usagePoints) {
          const coordinate = JSON.stringify([point.monthlyFeeCny, point.monthlyTokenInM]);
          if (!byQuota.has(coordinate)) byQuota.set(coordinate, { members: [] });
          byQuota.get(coordinate).members.push(point);
        }
        usageGroups = [...byQuota.values()];
        if (
          !selectionGroups().some((group) =>
            group.members.some((p) => p.slug === state.selectedChartSlug)
          )
        )
          state.selectedChartSlug = null;
        previewPoint =
          PriceChart.paretoFrontier(latestPriceGroups).at(-1)?.members[0] || usagePoints[0];
        const pointLabelField = getSoloPointLabelField(visibleFiltered);
        const color = colorContext(filtered);
        renderColorLegend(color);
        const counts = container.querySelector('[data-counts]');
        if (counts) {
          const totalUsage = buildUsageChartPoints(points).length;
          const totalIntelligence = buildIntelligenceChartPoints(
            points,
            state.benchmark,
            state.axisScale
          ).length;
          counts.textContent = `额度图 ${usagePoints.length}/${totalUsage} · 智力图 ${intelligencePoints.length}/${totalIntelligence} · 明细 ${Directory ? Core.preferredServiceRows(visibleFiltered).length : visibleFiltered.length}/${Directory ? Core.preferredServiceRows(points).length : points.length}`;
        }

        const tokenUnitLabel = Numbers.tokenUnit(state.tokenUnit);
        const zoneKey = container.querySelector('.usage-zone-key');
        zoneKey.textContent = `绿色区域 ${Core.attractiveZoneLabel(state.tokenUnit)}`;
        zoneKey.hidden = usagePoints.length === 0;
        if (!reuseQuota) {
          const usageZone = buildUsageAttractiveZone(usagePoints, state.tokenUnit, state.axisScale);
          setScatterOptions(
            usageChart,
            Object.assign(
              chartBase((params) =>
                tooltipHtml(
                  params.data.meta,
                  state.benchmark,
                  state.colorMode,
                  state.tokenUnit,
                  priceBasis
                )
              ),
              {
                xAxis: {
                  type: state.axisScale,
                  name: `${priceLabel}（人民币）`,
                  nameLocation: 'middle',
                  nameGap: 38,
                  min: usageZone.xBounds.min,
                  max: usageZone.xBounds.max,
                  logBase: 10,
                  axisLabel: { formatter: (v) => Numbers.monthlyFee(v) },
                  splitLine: { lineStyle: { color: '#e5e7eb' } },
                },
                yAxis: {
                  type: state.axisScale,
                  name: `月 Token（${tokenUnitLabel}）`,
                  nameLocation: 'middle',
                  nameGap: 55,
                  min: usageZone.yBounds.min,
                  max: usageZone.yBounds.max,
                  logBase: 10,
                  axisLabel: { formatter: (v) => Numbers.tokens(v) },
                  splitLine: { lineStyle: { color: '#e5e7eb' } },
                },
                series: [
                  buildUsageAttractiveZoneSeries(usageZone),
                  ...seriesByColor(
                    usagePoints,
                    state.colorMode,
                    color.colors,
                    (point) => ({
                      value: [
                        point.monthlyFeeCny,
                        tokenAmountInUnit(point.monthlyTokenInM, state.tokenUnit),
                      ],
                      meta: point,
                    }),
                    'usage',
                    pointLabelField
                  ),
                ],
              }
            ),
            true
          );
        }
        setScatterOptions(
          intelligenceChart,
          Object.assign(
            chartBase((params) => {
              if (!params.data?.meta) return '';
              return (
                tooltipHtml(
                  params.data.meta,
                  state.benchmark,
                  state.colorMode,
                  state.tokenUnit,
                  priceBasis
                ) +
                (params.data.members.length > 1
                  ? `<div class="price-chart-overlap">此位置共 ${params.data.members.length} 个方案，点击后可逐条查看。</div>`
                  : '')
              );
            }),
            {
              xAxis: {
                type: state.axisScale,
                name: `综合单价（人民币 / ${tokenUnitLabel} Token）`,
                nameLocation: 'middle',
                nameGap: 38,
                min: state.axisScale === 'log' ? undefined : 0,
                logBase: 10,
                axisLabel: { formatter: (v) => Numbers.unitPrice(v) },
                splitLine: { lineStyle: { color: '#edf1f6', type: 'dashed' } },
              },
              yAxis: {
                type: 'value',
                name:
                  state.benchmark === 'arena'
                    ? 'Arena 净改善（%）'
                    : `${BENCHMARKS[state.benchmark].short} 评分`,
                nameLocation: 'middle',
                nameGap: 45,
                scale: true,
                axisLabel: {
                  formatter: (v) =>
                    state.benchmark === 'arena' ? `${formatNumber(v, 1)}%` : formatNumber(v, 1),
                },
                splitLine: { lineStyle: { color: '#edf1f6' } },
              },
              series: intelligenceSeries(intelligenceChart.getWidth() < 480),
            }
          ),
          false
        );
        renderChartDetail();
        renderDataTable('comparison', filtered);
        container.querySelector('[data-empty="usage"]').hidden = usagePoints.length > 0;
        container.querySelector('[data-empty="intelligence"]').hidden =
          intelligencePoints.length > 0;
      }

      function selectionGroups() {
        return selectedFromUsage ? usageGroups : latestPriceGroups;
      }
      function markQuote(point) {
        if (point)
          container.style.setProperty(
            '--quote-color',
            state.colorMode === 'model'
              ? modelColors[point.modelSlug]
              : platformColors[point.platformSlug]
          );
        for (const { chart, ring, positions } of linkedCharts) {
          const value = positions.get(point?.slug);
          ring.hidden = !value;
          if (!value) continue;
          const [x, y] = chart.convertToPixel({ gridIndex: 0 }, value);
          ring.style.left = x + 'px';
          ring.style.top = y + 'px';
        }
      }
      function previewQuote(point) {
        markQuote(point);
        const host = container.querySelector('[data-chart-detail]');
        host.innerHTML = point
          ? PriceChart.summaryHtml(
              point,
              state.benchmark,
              state.tokenUnit,
              '<button type="button" class="tool-button" data-lock-quote>报价详情</button>'
            )
          : '';
      }
      let chartSelects;
      function renderChartDetail() {
        const host = container.querySelector('[data-chart-detail]');
        const disclosure = host.querySelector('.price-chart-offer-note');
        const wasOpen = disclosure?.open;
        chartSelects?.destroy();
        chartSelects = null;
        if (!state.selectedChartSlug) return previewQuote(previewPoint);
        markQuote(points.find((point) => point.slug === state.selectedChartSlug));
        host.innerHTML = PriceChart.detailHtml(selectionGroups(), state.selectedChartSlug, {
          benchmark: state.benchmark,
          tokenUnit: state.tokenUnit,
          tooltipHtml: (point) =>
            tooltipHtml(point, state.benchmark, state.colorMode, state.tokenUnit, priceBasis),
        });
        if (wasOpen && host.querySelector('.price-chart-offer-note'))
          host.querySelector('.price-chart-offer-note').open = true;
        chartSelects = root.CodingPlanSingleSelect.mountAll(host);
      }
      for (const { chart } of linkedCharts) {
        chart.on('mouseover', ({ data }) => {
          if (data?.meta && !state.selectedChartSlug) previewQuote(data.meta);
        });
        chart.on('mouseout', () => {
          if (!state.selectedChartSlug) previewQuote(previewPoint);
        });
        chart.on('click', ({ data }) => {
          if (!data?.meta) return;
          selectedFromUsage = chart === usageChart;
          state.selectedChartSlug = data.meta.slug;
          chart.dispatchAction({ type: 'hideTip' });
          render({ reuseQuota: true });
        });
        chart.getZr().on('click', (event) => {
          if (event.target || !state.selectedChartSlug) return;
          state.selectedChartSlug = null;
          render({ reuseQuota: true });
        });
      }
      container.addEventListener('change', (event) => {
        const target = event.target;
        if (target.matches('[data-chart-member]')) {
          state.selectedChartSlug = target.value;
          render({ reuseQuota: true });
          const select = container.querySelector('[data-chart-member]');
          if (select)
            root.CodingPlanSingleSelect.mount(select, select.getAttribute('aria-label'), {
              showLabel: false,
            }).focus();
          return;
        }
      });
      function onSharedFilterChange(event) {
        analyticsSource = event?.detail?.source;
        const nextBasis = root.EntityData.displayPriceBasis();
        if (priceBasis !== nextBasis) {
          priceBasis = nextBasis;
          points = root.EntityData.withComparisonPriceBasis(originalPoints, context, priceBasis);
        }
        // Business filters supersede the temporary legend restriction; display units do not.
        if (!event || !event.detail || event.detail.source !== 'display') {
          state.selectedColorKeys.clear();
          state.selectedChartSlug = null;
        }
        if (event?.detail?.source === 'reset') state.benchmark = 'artificialAnalysis';
        if (event?.detail?.source === 'reset') state.axisScale = 'log';
        applyExternalFilter(event && event.detail && event.detail.state);
        render();
        analyticsSource = undefined;
      }
      root.addEventListener('codingplan:filters-changed', onSharedFilterChange);
      const onTokenUnitChange = (event) => {
        if (state.tokenUnit === event.detail.tokenUnit) return;
        state.tokenUnit = event.detail.tokenUnit;
        render();
      };
      root.addEventListener('codingplan:token-unit-changed', onTokenUnitChange);
      const onPriceBasisChange = () => {
        if (priceBasis === root.EntityData.displayPriceBasis()) return;
        priceBasis = root.EntityData.displayPriceBasis();
        points = root.EntityData.withComparisonPriceBasis(originalPoints, context, priceBasis);
        render();
      };
      root.addEventListener('codingplan:price-basis-changed', onPriceBasisChange);
      cleanupListeners = () => {
        chartSelects?.destroy();
        colorControl.removeEventListener('click', onColorModeClick);
        benchmarkControl.removeEventListener('click', onBenchmarkClick);
        scaleControl.removeEventListener('click', onAxisScaleClick);
        root.removeEventListener('codingplan:filters-changed', onSharedFilterChange);
        root.removeEventListener('codingplan:token-unit-changed', onTokenUnitChange);
        root.removeEventListener('codingplan:price-basis-changed', onPriceBasisChange);
        if (onPinStorage) root.removeEventListener('storage', onPinStorage);
      };
      function setChartSeriesHighlight(chart, id, active) {
        // Use the live series instead of cloning every quotation on each pointer event.
        const model = chart
          .getModel()
          .getSeries()
          .find((series) => series.id === id);
        if (!model) return;
        if (chart === intelligenceChart)
          model.getData().eachItemGraphicEl((group) =>
            group.traverse((element) => {
              const text = element.getTextContent();
              if (text) text.ensureState('emphasis').ignore = active && text.ignore;
            })
          );
        chart.dispatchAction({ type: active ? 'highlight' : 'downplay', seriesId: id });
      }

      function setColorHighlight(key, active) {
        setChartSeriesHighlight(usageChart, `usage:${key}`, active);
        setChartSeriesHighlight(intelligenceChart, `intelligence:${key}`, active);
      }
      container.addEventListener('mouseover', (event) => {
        const item = event.target.closest('[data-color-key]');
        if (!item || item.contains(event.relatedTarget)) return;
        item.classList.add('is-hovered');
        setColorHighlight(item.dataset.colorKey, true);
      });
      container.addEventListener('mouseout', (event) => {
        const item = event.target.closest('[data-color-key]');
        if (!item || item.contains(event.relatedTarget)) return;
        item.classList.remove('is-hovered');
        setColorHighlight(item.dataset.colorKey, false);
      });
      container.addEventListener('click', (event) => {
        if (UI.toggleNotePreview(event)) {
          UI.invalidateTableRows(event.target.closest('tbody'));
          return;
        }
        if (event.target.closest('[data-lock-quote]') && previewPoint) {
          selectedFromUsage = !linkedCharts[0].positions.has(previewPoint.slug);
          state.selectedChartSlug = previewPoint.slug;
          render({ reuseQuota: true });
          container.querySelector('.price-chart-offer-note').open = true;
          return;
        }
        if (event.target.closest('[data-chart-reset]')) {
          document.querySelector('#toolFilters [data-filter-action="restore-defaults"]')?.click();
          return;
        }
        if (event.target.closest('[data-chart-clear]')) {
          state.selectedChartSlug = null;
          locatedRelationSlug = null;
          render({ reuseQuota: true });
          return;
        }
        const exportButton = event.target.closest('[data-chart-export]');
        if (exportButton) {
          const usage = exportButton.dataset.chartExport === 'usage';
          const option = (usage ? usageChart : intelligenceChart).getOption();
          if (!usage) option.series = intelligenceSeries(false, false);
          const basis = priceBasis === 'monthly' ? '每月价格' : '首月价格';
          const title = usage ? `首月价格与月额度` : '模型能力与价格';
          const link = document.createElement('a');
          link.download =
            (usage ? title : `${title}-${BENCHMARKS[state.benchmark].short}`) + '.png';
          link.href = root.PricingChartExport.render(option, {
            usage,
            title,
            colorMode: state.colorMode,
            subtitle: usage
              ? '每个点是一组平台、套餐和模型。越靠左上，花费越少、参考月额度越多。'
              : `订阅按${basis}折算。越靠左上，综合单价越低、模型评分越高。`,
            date: data.config?.header?.updateDate?.match(/\d{4}[.\/-]\d{2}[.\/-]\d{2}/)?.[0],
          });
          link.click();
          root.CodingPlanAnalytics?.track('image_export', {
            area: usage ? 'usage_chart' : 'price_chart',
          });
          return;
        }
        const locate = event.target.closest('[data-chart-locate], [data-source-locate]');
        if (locate) {
          const slug = locate.dataset.chartLocate || locate.dataset.sourceLocate;
          if (Directory) {
            if (locate.dataset.chartLocate) locatedRelationSlug = slug;
            renderDataTable('comparison', latestTableRows.comparison, slug);
          }
          const row = [...container.querySelectorAll('[data-point-id]')].find(
            (row) => row.dataset.pointId === slug
          );
          container
            .querySelectorAll('.price-chart-focus-row')
            .forEach((row) => row.classList.remove('price-chart-focus-row'));
          if (row) {
            row.classList.add('price-chart-focus-row');
            row.tabIndex = -1;
            row.focus({ preventScroll: true });
            row.scrollIntoView({ block: 'center', behavior: locate.dataset.sourceLocate ? 'instant' : 'smooth' });
            if (locate.dataset.sourceLocate)
              setTimeout(() => row.classList.remove('price-chart-focus-row'), 2200);
          }
          return;
        }
        const pageButton = event.target.closest('[data-price-page]');
        if (Directory && pageButton) {
          pageIndex =
            pageButton.dataset.pricePage === 'first'
              ? 0
              : pageIndex + (pageButton.dataset.pricePage === 'next' ? 1 : -1);
          renderDataTable('comparison', latestTableRows.comparison);
          if (
            pageButton.parentElement ===
            container.querySelector('.usage-data-card > .price-pagination')
          )
            container.querySelector('.usage-data-card').scrollIntoView({ block: 'start' });
          return;
        }
        const pin = event.target.closest('[data-price-pin]');
        if (Directory && pin) {
          const slug = pin.dataset.pricePin;
          savedPins = savedPins.includes(slug)
            ? savedPins.filter((id) => id !== slug)
            : [slug, ...savedPins];
          Directory.writePins(root.localStorage, savedPins);
          renderDataTable('comparison', latestTableRows.comparison);
          [...container.querySelectorAll('[data-price-pin]')]
            .find((button) => button.dataset.pricePin === slug)
            ?.focus({ preventScroll: true });
          return;
        }
        if (event.target.closest('.ui-help')) return;
        const sortHeader = event.target.closest('[data-table-sort][data-sort-key]');
        if (sortHeader) {
          const tableName = sortHeader.dataset.tableSort;
          const sort = tableSortState[tableName];
          const key = sortHeader.dataset.sortKey;
          if (Directory) tableSortState[tableName] = Directory.cycleSort(sort, key);
          else {
            sort.direction = sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc';
            sort.key = key;
          }
          renderDataTable(tableName, latestTableRows[tableName]);
          return;
        }
        if (event.target.closest('[data-legend-toggle]')) {
          const group = container.querySelector('.pricing-chart-group');
          const legend = group.querySelector('.tool-legend');
          const collapsingTallList = state.legendExpanded && legend.offsetHeight > root.innerHeight;
          state.legendExpanded = !state.legendExpanded;
          layoutColorLegend();
          // Keep the toggle in view when closing a multi-screen model list from its end.
          if (collapsingTallList) {
            const top = parseFloat(legend.style.getPropertyValue('--chart-legend-top')) || 0;
            const delta = group.getBoundingClientRect().top - top - 12;
            if (delta < 0) root.scrollBy({ top: delta, behavior: 'instant' });
          }
          return;
        }
        if (event.target.closest('[data-legend-all]')) {
          state.selectedColorKeys.clear();
          render();
          container.querySelector('[data-legend-all]')?.focus({ preventScroll: true });
          return;
        }
        const colorLegendItem = event.target.closest('[data-color-key]');
        if (colorLegendItem) {
          const key = colorLegendItem.dataset.colorKey;
          if (state.selectedColorKeys.has(key)) state.selectedColorKeys.delete(key);
          else state.selectedColorKeys.add(key);
          render();
          container.querySelectorAll('[data-color-key]').forEach((item) => {
            if (item.dataset.colorKey === key) item.focus({ preventScroll: true });
          });
          return;
        }
        const presetPlatformScopeButton = event.target.closest('[data-preset-platform-scope]');
        if (presetPlatformScopeButton) {
          state.presetPlatformScope = normalizePresetPlatformScope(
            presetPlatformScopeButton.dataset.presetPlatformScope
          );
          render();
          return;
        }
      });
      container.addEventListener('keydown', (event) => {
        if (
          (event.key === 'Enter' || event.key === ' ') &&
          event.target.matches('[data-table-sort][data-sort-key]')
        ) {
          event.preventDefault();
          event.target.click();
        }
      });
      let resizeFrame = 0;
      let compactPriceLabels = intelligenceChart.getWidth() < 480;
      let compactUsageLabels = usageChart.getWidth() < 600;
      const resize = () => {
        if (!container.__usageMounted) return;
        if (resizeFrame) return;
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          if (!container.__usageMounted) return;
          [usageChart, intelligenceChart].forEach((chart) => {
            const element = chart.getDom();
            if (
              element.clientWidth === chart.getWidth() &&
              element.clientHeight === chart.getHeight()
            )
              return;
            chart.resize();
          });
          const nextCompact = intelligenceChart.getWidth() < 480;
          const nextUsageCompact = usageChart.getWidth() < 600;
          if (compactPriceLabels !== nextCompact || compactUsageLabels !== nextUsageCompact) {
            compactPriceLabels = nextCompact;
            compactUsageLabels = nextUsageCompact;
            render();
          }
          markQuote(
            state.selectedChartSlug
              ? points.find((p) => p.slug === state.selectedChartSlug)
              : previewPoint
          );
          UI.syncNotePreviews(container);
        });
      };
      root.addEventListener('resize', resize);
      if (root.ResizeObserver) {
        const observer = new root.ResizeObserver(resize);
        [usageChart, intelligenceChart].forEach((chart) => observer.observe(chart.getDom()));
      }
      if (root.ResizeObserver) {
        let legendWidth = 0;
        const legendObserver = new root.ResizeObserver((entries) => {
          if (!container.__usageMounted) return;
          const width = entries[0].contentRect.width;
          if (width !== legendWidth) {
            legendWidth = width;
            layoutColorLegend();
          }
        });
        legendObserver.observe(container.querySelector('[data-color-legend]'));
      }
      document.fonts?.ready.then(() => {
        if (!container.__usageMounted) return;
        layoutColorLegend();
        UI.syncNotePreviews(container);
      });
      render();
      if (Directory) {
        let inlineExpanded = state.legendExpanded;
        mountStickyLegend(container, (docked) => {
          if (docked) inlineExpanded = state.legendExpanded;
          state.legendExpanded = docked ? false : inlineExpanded;
          layoutColorLegend();
        });
      }
      container.__usageMounted = true;
      container.__usageSyncUrl = syncUrl;
      if (!Directory) root.StaticContent?.ready(container);
    })().catch((error) => {
      container.__usageCleanup?.();
      throw error;
    });
    return container.__usageMountPromise;
  }

  return { mountModelComparisonView, loadCharts: loadEcharts };
});
