(function (root) {
  'use strict';
  function boot() {
    const host = document.getElementById('platformHubApp');
    if (!host || !root.EntityData || !root.PlatformCatalog) return;
    const modelRows = root.CodingPlanUI.observeModelTagRows(host);
    const toggleModels = (event) => root.PlatformCatalog.togglePlatformModels(event);
    host.addEventListener('click', toggleModels);
    // 模型标签只操作现有 DOM；数据失败时也保留原有展开能力。
    host
      .querySelectorAll('[data-platform-toggle-models][data-static-disabled]')
      .forEach((button) => {
        button.disabled = false;
        button.removeAttribute('data-static-disabled');
      });
    host.setAttribute('aria-busy', 'true');
    root.CodingPlanToolPage.load()
      .then(({ context, config: appConfig }) => {
        const platforms = root.EntityData.listPlatforms(context);
        const plans = root.EntityData.buildPlanCatalog(context).filter(
          (plan) => plan.billingMode === 'subscription'
        );
        let state = root.CodingPlanFilters.createDefaultState(appConfig, { mode: 'full' });
        let featuredOnly = false;
        const search = host.querySelector('[data-hub-search]');
        const Url = root.CodingPlanFilterUrl,
          searchSchema = { query: Url.text('q') };
        const linkedPlatform = platforms.find(
          (platform) => platform.slug === new URLSearchParams(location.search).get('platform')
        );
        if (linkedPlatform) search.value = linkedPlatform.name;
        search.value = Url.read(searchSchema).query ?? search.value;
        search.disabled = false;
        const grid = host.querySelector('[data-hub-grid]');
        const empty = host.querySelector('[data-hub-empty]');
        const showRelaxations = root.CodingPlanToolPage.mountRelaxations(host, '平台', '个平台');
        const showing = host.querySelector('[data-hub-showing]');
        const pinned = root.PlatformCatalog.readPinnedIdsFromStorage(root.localStorage);
        let pinnedIds = root.PlatformCatalog.sanitizePinnedIds(pinned, platforms);

        const filterOptions = {
          context,
          usdToCnyRate: appConfig.usdToCnyRate,
          entityData: root.EntityData,
        };
        const showSuggestions = root.CodingPlanToolPage.mountModelSearch(search, '平台', (query) => {
          const counts = root.PlatformHub.modelCounts(state, filterOptions);
          return {
            replacing: state.modelSlugs?.length,
            matches: root.CodingPlanFilters.modelSuggestions(context.models, query, (slug) => counts.get(slug)),
          };
        });
        function render(source) {
          filterOptions.featuredOnly = featuredOnly;
          filterOptions.priceBasis = root.EntityData.displayPriceBasis();
          Url.replace(searchSchema, { query: search.value });
          const featuredSlugs = context.featuredPlatformSlugs || [];
          const select = (next, pins = pinnedIds) => root.PlatformHub.select(platforms, next, {
            featuredOnly: next.featuredOnly ?? featuredOnly,
            featuredSlugs,
            pinnedIds: pins,
            query: search.value,
            filterOptions,
          });
          const selection = select(state);
          let alternatives = [];
          if (!selection.matchedCount && search.value.trim()) {
            alternatives = root.CodingPlanFilters.singleRelaxations(state, (next) => select(next, []).results);
            for (const [enabled, patch, label] of [
              [featuredOnly, { featuredOnly: false }, '取消精选限制'],
              [state.mainlandRequired, { mainlandRequired: false }, '取消大陆可用限制'],
              [state.billingMode !== 'all', { billingMode: 'all' }, '不限计费方式'],
            ]) {
              if (!enabled) continue;
              const count = select({ ...state, ...patch }).matchedCount;
              if (count) alternatives.push({ patch, count, label });
            }
          }
          showRelaxations(alternatives);
          const cardHtml = (platform) => {
            const apiGroups = root.EntityData.buildApiPricingGroups(context, platform.slug);
            const { models, highlightCount } = root.CodingPlanUI.orderedModels(
              root.EntityData.platformModels(context, platform.slug),
              context,
              state.modelSlugs
            );
            return root.PlatformCatalog.buildPlatformCardHtml(platform, plans, {
              hasApiPlan: apiGroups.length > 0,
              supportedModels: models,
              highlightCount,
              featured: featuredSlugs.includes(platform.slug),
              modelMaxRows: 2,
              pinnedIds,
              sanitizeUrl: root.CodingPlanUI.sanitizeUrl,
            });
          };
          grid.innerHTML = selection.visible.map(cardHtml).join('');
          root.StaticContent?.ready(host);
          modelRows.refresh();
          showSuggestions(selection.matchedCount);
          root.CodingPlanFilterControls.updateCounts(
            document.getElementById('toolFilters'),
            { modelSlugs: root.PlatformHub.modelCounts(state, filterOptions, search.value) },
            '个平台'
          );
          host.setAttribute('aria-busy', 'false');
          empty.hidden = selection.visible.length > 0 || alternatives.length > 0;
          showing.innerHTML = root.PlatformHub.countHtml(selection, featuredOnly);
          if (root.PlatformDetail && root.PlatformDetail.syncPinUi) root.PlatformDetail.syncPinUi();
          root.CodingPlanAnalytics?.platformSearch?.('platform_directory', search.value, selection.matched, 'platform');
          root.CodingPlanAnalytics?.results(
            { ...state, platformSlugs: null, featuredOnly },
            selection.matchedCount,
            {
              source,
              resultType: 'platforms',
              query: search.value,
              searchMatches: (query) =>
                platforms.some((platform) => root.PlatformHub.matchesName(platform, query)),
            }
          );
        }

        search.addEventListener('input', () => render());
        root.PlatformCatalog.subscribePins(() => {
          pinnedIds = root.PlatformCatalog.readPinnedIdsFromStorage(root.localStorage);
          render();
        });
        function togglePin(id) {
          pinnedIds = root.PlatformCatalog.sanitizePinnedIds(
            root.PlatformCatalog.togglePinnedId(root.PlatformCatalog.readPinnedIdsFromStorage(root.localStorage), id),
            platforms
          );
          root.PlatformCatalog.writePinnedIdsToStorage(root.localStorage, pinnedIds);
          render();
        }
        host.removeEventListener('click', toggleModels);
        root.PlatformCatalog.bindPlatformCardActions(host, {
          onTogglePin: (id, event) => {
            event.preventDefault();
            event.stopPropagation();
            togglePin(id);
          },
          onOpen: (id, card) => {
            const platform = context.platformBySlug.get(id);
            if (platform && root.PlatformDetail)
              root.PlatformDetail.open(platform, { triggerEl: card });
          },
        });
        if (root.PlatformDetail)
          root.PlatformDetail.init({
            getPlans: () => plans,
            getEntityContext: () => context,
            getConfig: () => appConfig,
            isPlatformPinned: (id) => pinnedIds.includes(id),
            onTogglePlatformPin: togglePin,
          });
        root.CodingPlanToolPage.filters(
          { context, config: appConfig },
          'platforms',
          (next, meta) => {
            state = next;
            featuredOnly = meta.featuredOnly;
            if (meta.source === 'reset') search.value = '';
            render(meta.source);
          }
        );
        root.CodingPlanToolPage.mountSearch(search, showing);
        root.CodingPlanToolPage.mountDirectoryFilters('platforms', search, showing);
        root.CodingPlanAnalytics?.toolStatus('ready');
      })
      .catch((error) => {
        const loading = document.querySelector('#toolFilters .tool-filter-loading');
        if (loading) loading.textContent = '筛选条件暂时无法加载，仍可浏览下方平台信息';
        root.CodingPlanToolPage.error(host, error, { preserveContent: true });
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
