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
        const config = (appConfig && appConfig.platformCatalog) || {};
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
        const showing = host.querySelector('[data-hub-showing]');
        const pinned = root.PlatformCatalog.readPinnedIdsFromStorage(root.localStorage);
        let pinnedIds = root.PlatformCatalog.sanitizePinnedIds(pinned, platforms);

        function render() {
          Url.replace(searchSchema, { query: search.value });
          const featuredSlugs = context.featuredPlatformSlugs || [];
          const selection = root.PlatformHub.select(platforms, state, {
            featuredOnly,
            featuredSlugs,
            pinnedIds,
            query: search.value,
            filterOptions: {
              platformCatalog: config,
              context,
              usdToCnyRate: appConfig.usdToCnyRate,
              entityData: root.EntityData,
            },
          });
          const cardHtml = (platform) => {
            const apiGroups = root.EntityData.buildApiPricingGroups(context, platform.slug);
            return root.PlatformCatalog.buildPlatformCardHtml(platform, plans, {
              hasApiPlan: apiGroups.length > 0,
              supportedModels: root.PlatformHub.prioritizeFeaturedModels(
                root.EntityData.platformModels(context, platform.slug),
                context.modelGroups
              ),
              featured: featuredSlugs.includes(platform.slug),
              modelMaxRows: 2,
              pinnedIds,
              sanitizeUrl: root.CodingPlanUI.sanitizeUrl,
            });
          };
          grid.innerHTML = selection.visible.map(cardHtml).join('');
          root.StaticContent?.ready(host);
          modelRows.refresh();
          search.disabled = featuredOnly;
          search.closest('.tool-result-bar').classList.toggle('is-search-paused', featuredOnly);
          host.setAttribute('aria-busy', 'false');
          empty.hidden = selection.visible.length > 0;
          showing.innerHTML = root.PlatformHub.countHtml(selection, featuredOnly);
          root.CodingPlanEvents?.results({
            result_count: selection.visible.length,
            result_key: JSON.stringify([state, selection.visible.map((x) => x.slug)]),
          });
          if (root.PlatformDetail && root.PlatformDetail.syncPinUi) root.PlatformDetail.syncPinUi();
        }

        search.addEventListener('input', render);
        function togglePin(id, placement) {
          pinnedIds = root.PlatformCatalog.sanitizePinnedIds(
            root.PlatformCatalog.togglePinnedId(pinnedIds, id),
            platforms
          );
          root.PlatformCatalog.writePinnedIdsToStorage(root.localStorage, pinnedIds);
          render();
          root.CodingPlanEvents?.track('pin_change', {
            entity_type: 'platform',
            entity_slug: id,
            pinned: pinnedIds.includes(id),
            placement,
          });
        }
        host.removeEventListener('click', toggleModels);
        root.PlatformCatalog.bindPlatformCardActions(host, {
          onTogglePin: (id, event) => {
            event.preventDefault();
            event.stopPropagation();
            togglePin(id, 'platforms');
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
            onJumpPlansTable: (platformName) => {
              window.location.href = root.CodingPlanUI.route('plans', {
                platform: platforms.find((item) => item.name === platformName)?.slug,
              });
            },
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
            render();
          }
        );
        root.CodingPlanToolPage.mountSearch(search, showing);
        root.CodingPlanToolPage.mountDirectoryFilters('platforms', search, showing);
      })
      .catch((error) => {
        const loading = document.querySelector('#toolFilters .tool-filter-loading');
        if (loading) loading.textContent = '筛选条件暂时无法加载，仍可浏览下方平台信息';
        root.CodingPlanToolPage.error(host, error.message, { preserveContent: true });
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
