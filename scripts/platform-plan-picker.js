(function (root) {
  'use strict';
  const esc = root.CodingPlanUI.escapeHtml;

  function optionsHtml(context) {
    return context.platforms
      .map((platform) => {
        const plans = (context.plans || [])
          .filter((plan) => plan.platformSlug === platform.slug)
          .sort(root.EntityData.delistedPlansLast);
        const id = `platform-plans-${platform.slug}`;
        return `<div class="platform-plan-group" data-platform-plan-group="${esc(platform.slug)}">
        <div class="platform-plan-heading"><label data-filter-option data-search-text="${esc(platform.name || platform.slug)}"><input type="checkbox" value="${esc(platform.slug)}"><span>${esc(platform.name || platform.slug)}</span></label>${plans.length ? `<button type="button" class="ui-icon-button platform-plan-toggle" data-platform-plan-toggle aria-expanded="false" aria-controls="${esc(id)}" aria-label="展开${esc(platform.name || platform.slug)}套餐"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m7 4 6 6-6 6"/></svg></button>` : ''}</div>
        <div class="platform-plan-children" id="${esc(id)}" hidden>${plans.map((plan) => `<label data-plan-option="${esc(plan.slug)}"><input type="checkbox" value="${esc(plan.slug)}" aria-label="${esc(platform.name || platform.slug)} ${esc(plan.name)}"><span class="platform-plan-copy"><span>${esc(plan.name)}${plan.planStatus === 'delisted' ? '（已下架）' : ''}</span><span class="platform-plan-price" data-plan-price></span></span></label>`).join('')}</div>
      </div>`;
      })
      .join('');
  }

  function mount(picker, { context, getState, onChange }) {
    const expanded = new Set();
    let beforeSearch = null;
    const search = picker.querySelector('[data-picker-search]');
    const groups = [...picker.querySelectorAll('[data-platform-plan-group]')].map((element) => {
      const slug = element.dataset.platformPlanGroup;
      return {
        element,
        slug,
        platform: context.platformBySlug.get(slug),
        parent: element.querySelector('[data-filter-option] input'),
        toggle: element.querySelector('[data-platform-plan-toggle]'),
        children: element.querySelector('.platform-plan-children'),
        options: [...element.querySelectorAll('[data-plan-option]')].map((label) => ({
          label,
          input: label.querySelector('input'),
          plan: context.planBySlug.get(label.dataset.planOption),
        })),
      };
    });

    function sync({ searchChanged = false, opening = false } = {}) {
      const state = getState();
      const q = root.CodingPlanUI.searchKey(search.value);
      if (opening) {
        expanded.clear();
        beforeSearch = q ? new Set() : null;
      }
      if (searchChanged) {
        if (q && beforeSearch === null) beforeSearch = new Set(expanded);
        if (!q && beforeSearch !== null) {
          expanded.clear();
          beforeSearch.forEach((slug) => expanded.add(slug));
          beforeSearch = null;
        }
      }
      const matches = [];
      for (const group of groups) {
        const platformMatch = root.CodingPlanUI.platformMatch(group.platform, q);
        const full = state.platformSlugs === null || state.platformSlugs.includes(group.slug);
        // Search narrows the list, not the scope of the parent checkbox.
        let total = 0;
        let checked = 0;
        for (const { label, input, plan } of group.options) {
          const included = state.includeDiscontinued || plan.planStatus !== 'delisted';
          label.hidden =
            !included ||
            (!!q &&
              !platformMatch &&
              !root.CodingPlanUI.searchKey(`${plan.name} ${plan.slug}`).includes(q));
          input.checked = full || state.planSlugs.includes(plan.slug);
          if (included) {
            total++;
            if (input.checked) checked++;
          }
          const value = root.EntityData.subscriptionPrice(plan, 'firstMonth');
          label.querySelector('[data-plan-price]').textContent =
            plan.billingMode === 'payg'
              ? '按量计费'
              : root.NumberDisplay.monthlyFee(value, plan.currency || '¥', '价格未知') +
                (value === null ? '' : ' / 首月');
        }
        const visible = group.options.filter(({ label }) => !label.hidden);
        group.element.hidden = !!q && !platformMatch && !visible.length;
        if (!group.element.hidden) {
          const planHit = visible.some(({ plan }) =>
            root.CodingPlanUI.searchKey(`${plan.name} ${plan.slug}`).includes(q));
          matches.push(planHit ? { planHit: true } : group.platform);
        }
        group.parent.checked = full || (total > 0 && checked === total);
        group.parent.indeterminate = checked > 0 && checked < total;
        group.parent.closest('label').classList.toggle('is-partial', group.parent.indeterminate);
        if (opening && group.parent.indeterminate) (beforeSearch || expanded).add(group.slug);
        if ((opening || searchChanged) && q && !group.element.hidden) expanded.add(group.slug);
        const open = expanded.has(group.slug);
        group.children.hidden = !open || !visible.length;
        if (group.toggle) {
          group.toggle.hidden = !visible.length;
          group.toggle.setAttribute('aria-expanded', String(open));
          group.toggle.setAttribute(
            'aria-label',
            `${open ? '收起' : '展开'}${group.platform.name}套餐`
          );
        }
      }
      root.CodingPlanAnalytics?.platformSearch?.('platform_picker', search.value, matches);
      picker.querySelector('.filter-search-empty').hidden = groups.some(
        (group) => !group.element.hidden
      );
    }

    picker.addEventListener('input', (event) => {
      if (event.target !== search) return;
      event.stopPropagation();
      sync({ searchChanged: true });
      root.CodingPlanFilterPopovers.positionSelectionPanels(picker.closest('#toolFilters'));
    });
    picker.addEventListener('click', (event) => {
      const toggle = event.target.closest('[data-platform-plan-toggle]');
      if (!toggle) return;
      const slug = toggle.closest('[data-platform-plan-group]').dataset.platformPlanGroup;
      if (expanded.has(slug)) expanded.delete(slug);
      else expanded.add(slug);
      sync();
      root.CodingPlanFilterPopovers.positionSelectionPanels(picker.closest('#toolFilters'));
    });
    picker.addEventListener('change', (event) => {
      const input = event.target;
      if (!input.matches('[data-filter-option] input, [data-plan-option] input')) return;
      event.stopPropagation();
      const state = getState();
      const group = groups.find((item) => item.element.contains(input));
      const platforms = new Set(
        state.platformSlugs === null ? context.platforms.map((p) => p.slug) : state.platformSlugs
      );
      const plans = new Set(state.planSlugs);
      if (input === group.parent) {
        if (input.checked) platforms.add(group.slug);
        else platforms.delete(group.slug);
        group.options.forEach(({ plan }) => plans.delete(plan.slug));
      } else {
        if (platforms.delete(group.slug)) group.options.forEach(({ plan }) => plans.add(plan.slug));
        if (input.checked) plans.add(input.value);
        else plans.delete(input.value);
        if (group.options.every(({ plan }) => plans.has(plan.slug))) {
          platforms.add(group.slug);
          group.options.forEach(({ plan }) => plans.delete(plan.slug));
        }
      }
      onChange({ platformSlugs: [...platforms], planSlugs: [...plans] });
    });
    return { sync, onOpen: () => sync({ opening: true }) };
  }

  root.CodingPlanPlatformPlanPicker = { optionsHtml, mount };
})(globalThis);
