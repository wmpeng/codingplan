(function (root) {
  'use strict';
  async function boot() {
    const host = document.getElementById('pricingPage');
    const presets = document.getElementById('pricingPresets');
    const filters = document.getElementById('toolFilters');
    const restore = root.CodingPlanToolPage?.capturePreview(host, presets);
    if (!restore) return;
    let columns;
    try {
      const data = await root.CodingPlanToolPage.load();
      const preset = await root.CodingPlanToolPage.loadPreset();
      root.FeaturedCatalog.validate(preset, data.context);
      // Keep the published tables untouched until every required download is ready.
      await root.ModelComparison.loadCharts();
      const plans = root.EntityData.buildPlanCatalog(data.context).filter(
        (plan) => plan.billingMode === 'subscription'
      );
      root.CodingPlanToolPage.filters(data, 'pricing');
      const results = document.createElement('div');
      results.className = 'tool-result-bar pricing-result-bar';
      results.innerHTML =
        '<input type="search" data-price-search placeholder="搜索平台、套餐或模型" aria-label="搜索平台、套餐或模型"><span class="tool-count" data-pricing-result-count aria-live="polite"></span>';
      host.before(results);
      const search = results.querySelector('input');
      const count = results.querySelector('[data-pricing-result-count]');
      root.CodingPlanToolPage.mountSearch(search, count);
      host.insertAdjacentHTML(
        'beforebegin',
        `<div class="price-table-actions" data-table-header-tools>
          <div class="price-model-summary" hidden>
            <b></b><span></span>
            <button class="tool-button table-guide-action" type="button" data-guide-position="pricing_source" data-guide-destination="locate"></button>
          </div>
          ${root.CodingPlanUI.columnsControl({ attribute: 'data-price-columns' })}
        </div>`
      );
      columns = host.previousElementSibling;
      const summary = columns.querySelector('.price-model-summary');
      const locate = summary.querySelector('button');
      const params = new URLSearchParams(location.search);
      const relation = params.get('relation');
      const plan = data.context.planBySlug.get(params.get('plan'));
      const focusRelationSlugs = relation
        ? [relation]
        : (data.context.relationsByPlanSlug.get(plan?.slug) || []).map((row) => row.slug);
      const filterController = document.getElementById('toolFilters').filterController;
      function getFilterView() {
        const state = filterController.getState();
        const featured = root.CodingPlanFilters.createFeaturedState(
          data.context,
          data.config,
          'pricing',
          state.tokenUnit
        );
        const featuredOnly = filterController.isFeaturedOnly();
        return {
          state: featuredOnly ? { ...featured, mainlandRequired: state.mainlandRequired } : state,
          featuredOnly,
          featuredState: featured,
        };
      }
      const method = document.createElement('details');
      method.className = 'tool-secondary';
      method.id = 'pricingMethod';
      const label = document.createElement('summary');
      label.textContent = '价格、汇率与额度口径';
      const methodContent = document.createElement('div');
      methodContent.className = 'usage-method-note';
      method.append(label, methodContent);
      const filterState = filterController.getState();
      await root.ModelComparison.mountModelComparisonView(host, {
        mode: 'full',
        hidePresets: true,
        data,
        preset,
        filterState,
        focusRelationSlugs,
        focusRelationSlug: relation,
        directory: root.PricingDirectory,
        getFilterView,
        methodHost: methodContent,
        colorControlHost: document.querySelector('#toolFilters .filter-state-grid'),
        benchmarkControlHost: document.querySelector('#toolFilters .filter-state-grid'),
        scaleControlHost: document.querySelector('#toolFilters .filter-state-grid'),
        search,
        count,
        columns: columns.querySelector('input'),
        sourcePlatform: root.PricingDirectory.sourcePlatform(document.referrer, location.origin),
        updateSummary(info) {
          summary.hidden = !info;
          if (!info) return;
          summary.querySelector('b').textContent = data.context.modelBySlug.get(info.model).name;
          summary.querySelector('span').textContent = info.count + ' 个平台';
          locate.hidden = !info.target;
          if (info.target) {
            locate.dataset.sourceLocate = info.target.slug;
            locate.textContent = '定位 ' + info.target.platformName + ' ↓';
          }
        },
      });
      root.CodingPlanToolPage.mountDirectoryFilters('pricing', search, count);
      const evidence = document.createElement('p');
      evidence.innerHTML = '<strong>额度实测：</strong>' + root.CodingPlanToolPage.quotaEvidence();
      method.append(evidence);
      host.append(method);
      root.FeaturedCatalog.mountTables(presets, preset, data.context, data.config, {
        pricing: true,
        hideHeading: true,
        modelDetail: true,
      });
      root.ModelDetail.mount(host.closest('main'), data.context, data.config);
      root.PlatformDetail.init({
        getPlans: () => plans,
        getEntityContext: () => data.context,
        getConfig: () => data.config,
      });
      root.PlatformDetail.bindLinks(host, data.context);
      root.StaticContent?.ready(host);
      const details = host.querySelector('.usage-data-card');
      details.id = 'pricingDetails';
      const openAnchor = (hash) => {
        if (hash === '#pricingMethod') {
          method.open = true;
          method.scrollIntoView({ block: 'start' });
        } else if (hash === '#pricingDetails') details.scrollIntoView({ block: 'start' });
      };
      root.addEventListener('hashchange', () => openAnchor(location.hash));
      document.getElementById('pricingPresets').addEventListener('click', (event) => {
        if (event.target.closest('a[href="/pricing/#pricingMethod"]')) method.open = true;
      });
      // 定向入口只在首次进入时定位，分享的完整筛选快照沿用自己的锚点。
      const targeted = filterController.hasInitialSelection && !plan && !relation;
      const anchor = location.hash || (targeted ? '#pricingDetails' : '');
      if (anchor === '#pricingDetails') await new Promise(root.requestAnimationFrame);
      openAnchor(anchor);
      const rows = [...host.querySelectorAll('.price-focus-row')];
      if (rows[0]) {
        rows[0].tabIndex = -1;
        rows[0].focus({ preventScroll: true });
        rows[0].scrollIntoView({ block: 'center' });
      }
      host.__usageSyncUrl();
      document.querySelector('[data-load-status]').remove();
      root.CodingPlanAnalytics?.toolStatus('ready');
    } catch (error) {
      host.__usageCleanup?.();
      restore();
      // Partly mounted controls have no usable dynamic result after a failed boot.
      filters.replaceWith(filters.cloneNode(false));
      columns?.remove();
      root.StaticContent?.fail();
      console.error('Coding Plan 数据加载失败', error);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis);
