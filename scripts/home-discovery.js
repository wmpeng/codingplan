(function () {
  'use strict';
  async function boot() {
    const restore = window.CodingPlanToolPage?.capturePreview(
      document.getElementById('featuredPlatforms'),
      document.getElementById('recommendedPlans'),
      document.getElementById('featuredComparisons')
    );
    if (!restore) return;
    try {
      const C = FeaturedCatalog;
      const [{ context, config }, preset] = await Promise.all([
        CodingPlanToolPage.load(),
        CodingPlanToolPage.loadPreset(),
      ]);
      C.validate(preset, context);
      context.modelGroups = preset.groups;
      window.codingplanEntityContext = context;
      const plans = EntityData.buildPlanCatalog(context).filter(
          (plan) => plan.billingMode === 'subscription'
        ),
        grid = document.getElementById('featuredPlatforms');
      let modelRows;
      function platforms() {
        grid.innerHTML = preset.platformSlugs
          .map((slug) =>
            PlatformCatalog.buildPlatformCardHtml(context.platformBySlug.get(slug), plans, {
              showHarnessApi: false,
              supportedModels: CodingPlanUI.prioritizeFeaturedModels(
                EntityData.platformModels(context, slug),
                preset.groups
              ),
              hasApiPlan: EntityData.buildApiPricingGroups(context, slug).length > 0,
              showPin: false,
              sanitizeUrl: C.url,
            })
          )
          .join('');
        modelRows?.refresh();
      }
      platforms();
      modelRows = CodingPlanUI.observeModelTagRows(grid);
      PlatformDetail.init({
        getPlans: () => plans,
        getEntityContext: () => context,
        getConfig: () => config,
      });
      PlatformCatalog.bindPlatformCardActions(grid, {
        onOpen: (slug, card) =>
          PlatformDetail.open(context.platformBySlug.get(slug), { triggerEl: card }),
      });
      const models = document.getElementById('featuredModels');
      models.innerHTML = ModelDirectory.modelGroups(preset, context);
      ModelDetail.mount(models, context, config);
      C.mountTables(document.getElementById('featuredComparisons'), preset, context, config, {
        hideHeading: true,
      });
      OfferResults.mount(document.getElementById('purchaseGuideResults'), context, config);
      PlatformDetail.bindLinks(document.getElementById('purchaseGuideResults'), context);
      CodingPlanFilterUI.mount({ context, config, featuredPreset: preset });
      RecommendedPlans.mount(document.getElementById('recommendedPlans'), context, config);
      window.StaticContent?.ready();
      document.querySelectorAll('[data-open-guide]').forEach((button) => {
        button.disabled = false;
      });
      document.getElementById('homeLoading')?.remove();
      window.CodingPlanAnalytics?.toolStatus('ready');
      window.dispatchEvent(new Event('codingplan:home-ready'));
    } catch (e) {
      console.error('Coding Plan 首页加载失败', e);
      // 接管可能已完成一部分；恢复生成的正文，也移除旧节点上的交互监听。
      restore();
      const filters = document.getElementById('homepageUnifiedFiltersMount');
      filters.hidden = true;
      filters.inert = true;
      document.getElementById('purchaseGuideResults').hidden = true;
      document.getElementById('purchaseGuide').hidden = true;
      window.StaticContent?.fail();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
