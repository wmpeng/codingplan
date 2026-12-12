(function (root) {
  'use strict';
  const {
    CodingPlanUI: UI,
    FeaturedCatalog: Catalog,
    ModelComparisonCore: Core,
    NumberDisplay: Numbers,
    BenchmarkScores: Scores,
    ComparisonValue: Value,
  } = root;
  const esc = UI.escapeHtml;
  const color = (platform) => root.FeaturedTableColors.platform[platform.slug] || '#294260';
  const badge = (offer) => (offer.restricted ? '<em>购买受限</em>' : '');

  function offersFor(model, context, rate, basis) {
    const selection = { modelSlugs: [model.slug] };
    return Catalog.modelOffers(model, context).map((plan) => {
      const platform = context.platformBySlug.get(plan.platformSlug);
      const rows = Core.preferredServiceRows(Value.selected(plan, context, selection, rate, basis));
      const restricted =
        plan.planStatus === 'restricted' || platform.platformStatus === 'restricted';
      return { platform, plan, rows, restricted };
    });
  }

  function fee(point) {
    const currency = Value.currencySymbol(point.originalCurrency);
    const price = Numbers.monthlyFee(point.originalMonthlyFee, currency, '未知');
    let secondary = '';
    if (point.originalMonthlyFee !== point.regularMonthlyFee)
      secondary = '每月 ' + Numbers.monthlyFee(point.regularMonthlyFee, currency, '未知');
    else if (currency === '$' && point.monthlyFeeCny != null)
      secondary = '约 ' + Numbers.monthlyFee(point.monthlyFeeCny);
    return `<div class="fee"><strong>${esc(price)}</strong>${secondary ? `<small>${esc(secondary)}</small>` : ''}</div>`;
  }

  function render(modal, model, context, rate) {
    const basis = root.EntityData.displayPriceBasis();
    const period = basis === 'monthly' ? '每月价格' : '首月价格';
    const unit = root.CodingPlanDisplaySettings?.getTokenUnit() || 'yi';
    const suffix = Numbers.tokenUnit(unit);
    const counts = Catalog.modelChannelCounts(model, context);
    const offers = offersFor(model, context, rate, basis);
    const scale = Core.buildUnitPriceVisualScale(
      offers.flatMap((offer) => offer.rows),
      'log'
    );
    const api = offers.filter((o) => o.plan.billingMode === 'payg');
    const subs = offers.filter((o) => o.plan.billingMode !== 'payg');
    const order = new Set([...context.featuredPlatformSlugs, ...context.platformBySlug.keys()]);
    const groups = [...order]
      .map((slug) =>
        subs
          .filter((o) => o.platform.slug === slug)
          .sort(
            (a, b) =>
              Number(a.restricted) - Number(b.restricted) ||
              (a.rows[0].monthlyFeeCny ?? Infinity) - (b.rows[0].monthlyFeeCny ?? Infinity)
          )
      )
      .filter((group) => group.length);

    function priceText(perM) {
      const price = perM * Numbers.tokenFactor(unit);
      return price > 0 && price < 1
        ? Numbers.referencePrice(Number(price.toPrecision(3)))
        : Numbers.tokenPrice(perM, unit);
    }
    function metric(point) {
      const price = point.unitPriceCnyPerM;
      const multiple = root.EntityData.comparisonValueMultiple(point);
      const percent = Core.getUnitPriceVisualPercent(price, scale);
      const bar =
        percent != null && scale.max > scale.min
          ? `<i class="track"><i style="width:${percent}%"></i></i>`
          : '';
      const reference = point.officialUnitPriceCnyPerM;
      const hint =
        reference != null
          ? `对应官方参考价 ${priceText(reference)} / ${suffix} Token`
          : '官方参考价未知';
      return `<span class="unit-price" data-label="综合单价 / ${suffix}">${bar}<b>${priceText(price)}</b></span>
        <span class="factor" data-label="价值倍数" title="${hint}">${multiple === null ? '—' : esc(Numbers.amount(multiple)) + '×'}</span>`;
    }
    function subscription(offer) {
      const rates = offer.rows
        .map(
          (p) => `<div class="rate">
        <span class="quota-amount" data-label="月参考额度">${p.tierLabel ? `<small>${esc(p.tierLabel)}</small>` : ''}${esc(Core.formatTokenAmount(p.monthlyTokenInM, unit))}</span>
        ${metric(p)}</div>`
        )
        .join('');
      return `<div class="offer">
        <div class="who"><span>${esc(offer.plan.name)} ${badge(offer)}</span>${fee(offer.rows[0])}</div>
        <div class="rates">${rates}</div></div>`;
    }
    function apiProvider(offer) {
      const relations = context.relationsByPlanSlug.get(offer.plan.slug);
      const prices = offer.rows
        .map((p) => {
          const pricing = relations.find((row) => row.slug === p.slug).pricing;
          const quote = (key) =>
            Numbers.referencePrice(
              pricing?.[key] == null ? null : pricing[key] * Numbers.tokenFactor(unit),
              '¥',
              '—'
            );
          const input = quote('inputCnyPerM'),
            cache = quote('cacheCnyPerM'),
            output = quote('outputCnyPerM');
          const tier = { '[谷]': '谷时', '[峰]': '峰时' }[p.tierLabel] || p.tierLabel || '标准';
          return `<div class="api-quote">
          <div class="api-parts"><span>${esc(tier)} ${badge(offer)}</span><span>${input}</span><span>${cache}</span></div>
          <div class="rate"><span>${output}</span>${metric(p)}</div>
          <span class="api-subline">输入 ${input} · 缓存 ${cache} · 输出 ${output}</span>
        </div>`;
        })
        .join('');
      return `<div class="api-provider"><strong style="color:${color(offer.platform)}">${esc(offer.platform.name)}</strong><div>${prices}</div></div>`;
    }
    const apiTable = api.length
      ? `<section class="api-table" aria-label="按量 API">
      <div class="api-header">
        <strong>按量 API <small>${api.length} 项</small></strong>
        <div class="api-quote">
          <div class="api-parts"><span>档位</span><span>输入 / ${suffix}</span><span>缓存 / ${suffix}</span></div>
          <div class="rate"><span>输出 / ${suffix}</span><span>综合单价 / ${suffix}</span><span>价值倍数</span></div>
        </div>
      </div>${api.map(apiProvider).join('')}</section>`
      : '';
    const subscriptions = groups.length
      ? `<section class="subscriptions" aria-label="订阅套餐">
      <div class="columns" data-period="${period}">
        <strong>${api.length ? `订阅套餐 <small>${subs.length}</small>` : '平台'}</strong>
        <div class="offer"><div class="who"><span>套餐</span><span>${period}</span></div>
          <div class="rate"><span>月参考额度</span><span>综合单价 / ${suffix}</span><span>价值倍数</span></div>
        </div>
      </div>
      ${groups
        .map((group) => {
          const { platform } = group[0];
          return `<section class="platform-block" id="vendor-${esc(platform.slug)}">
          <h3 style="color:${color(platform)}">${esc(platform.name)}</h3>
          <div class="offers">${group.map(subscription).join('')}</div></section>`;
        })
        .join('')}</section>`
      : '';
    const jump =
      groups.length > 8
        ? `<button popovertarget="vendor-list" class="jump">定位平台 ⌄</button>
      <div id="vendor-list" popover>${groups.map(([{ platform }]) => `<button data-jump="${esc(platform.slug)}">${esc(platform.name)}</button>`).join('')}</div>`
        : '';
    const hasScores = Scores.keys.some((key) => Scores.value(model.scores?.[key]) !== null);
    const scores = Scores.keys
      .map(
        (key) =>
          `<div><span>${Scores.definitions[key].label}</span><b>${Scores.format(model.scores?.[key], key)}</b></div>`
      )
      .join('');
    const meta = [
      Catalog.modalities(model),
      counts.total && counts.total + ' 个平台',
      subs.length && !api.length && subs.length + ' 个订阅套餐',
      !hasScores && '暂无评分',
    ]
      .filter(Boolean)
      .join(' · ');
    const help = `<button class="guide" popovertarget="calculation">计算说明</button>
      <div id="calculation" popover><b>综合单价与价值倍数</b>
        <p>订阅按${period}和单模型参考月额度折算，假设用满额度。多模型共享额度，实际使用还受短周期限额影响。</p>
        <p>按量 API 使用价格页的统一工作负载估算，实际费用随输入、缓存和输出比例变化。</p>
        <p>价值倍数 = 对应官方档位综合参考价 ÷ 综合单价。峰谷档分别对照对应档位，按原始精度计算。</p>
        <p>订阅和按量共用同一对数尺度，横条越短单价越低。无法计算时显示 —。1 美元约合 ${esc(rate)} 元。</p>
      </div>`;
    const hint = [
      api.length && `按量单价按每${{ M: '百万', B: '十亿', yi: '亿' }[unit]} Token 计`,
      subs.length && `按${period}用满单模型额度估算`,
    ]
      .filter(Boolean)
      .join('，');
    modal.classList.toggle('has-api', api.length > 0);
    modal.innerHTML = `<header class="headline"><div><h2 id="modelDetailTitle">${esc(model.name)}</h2>
      <div class="meta">${esc(meta)} ${jump}${root.ModelDirectory.tokenConsumptionHtml(model,'detail')}</div></div>
      ${hasScores ? `<div class="scores">${scores}</div>` : ''}
      <button class="close" autofocus aria-label="关闭快速查看">${UI.collapseIcon}</button>
      </header>
      <div class="quotes">${apiTable}${subscriptions}${!counts.total ? '<div class="no-offer">暂无在售平台收录</div>' : ''}</div>
      ${counts.total ? `<footer><div class="hint">${hint}　${help}</div>${Catalog.directoryLinks(model, counts)}</footer>` : ''}`;
  }

  function mount(host, context, config) {
    const modal = document.createElement('dialog');
    modal.id = 'modelDetail';
    modal.setAttribute('aria-labelledby', 'modelDetailTitle');
    document.body.append(modal);
    let release;
    // 仅在按量报价足够短时固定，避免挡住订阅列表。
    const measure = new ResizeObserver(([entry]) => {
      const height = entry.target.offsetHeight;
      modal.classList.toggle('pin-api', height < root.innerHeight * 0.35);
      modal.style.setProperty('--measured-api-height', height + 'px');
    });
    function refresh() {
      measure.disconnect();
      const offset = modal.querySelector('.quotes')?.scrollTop || 0;
      const model = context.modelBySlug.get(modal.dataset.modelSlug);
      render(modal, model, context, config.usdToCnyRate);
      const api = modal.querySelector('.api-table');
      if (api) measure.observe(api);
      else modal.classList.remove('pin-api');
      modal.querySelector('.quotes').scrollTop = offset;
      modal.querySelector('.close').focus({ preventScroll: true });
    }
    host.addEventListener('click', (event) => {
      let trigger = event.target.closest('[data-model-detail]');
      if (!trigger) {
        if (event.target.closest('a,button,.ui-help') || root.getSelection()?.toString()) return;
        trigger = event.target.closest('.model-card')?.querySelector('h3 [data-model-detail]');
      }
      if (!trigger) return;
      const slug = trigger.closest('[data-model-slug]').dataset.modelSlug;
      modal.dataset.modelSlug = slug;
      refresh();
      modal.showModal();
      release = root.CodingPlanDialogs.activate(modal, {
        trigger,
        initialFocus: modal.querySelector('.close'),
        onClose: () => modal.close(),
      });
      root.CodingPlanAnalytics?.catalogAction('open_detail', { type: 'model', slug });
    });
    modal.addEventListener('close', () => {
      measure.disconnect();
      release();
      modal.replaceChildren();
    });
    modal.addEventListener('click', (event) => {
      if (event.target.closest('.close')) return modal.close();
      if (event.target === modal) {
        const box = modal.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          modal.close();
      }
      const slug = event.target.closest('[data-jump]')?.dataset.jump;
      if (slug) {
        modal.querySelector('#vendor-list').hidePopover();
        const group = document.getElementById('vendor-' + slug);
        group.scrollIntoView({ block: 'start' });
        group.animate([{ background: '#dfecff' }, { background: 'transparent' }], {
          duration: 1200,
        });
      }
    });
    for (const name of ['codingplan:price-basis-changed', 'codingplan:token-unit-changed'])
      root.addEventListener(name, () => {
        if (modal.open) refresh();
      });
  }
  root.ModelDetail = { mount };
})(globalThis);
