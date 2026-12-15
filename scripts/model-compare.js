(function (root) {
  'use strict';
  const {
    CodingPlanUI: UI,
    FeaturedCatalog: Catalog,
    ModelDirectory: Directory,
    BenchmarkScores: Scores,
  } = root;
  const esc = UI.escapeHtml;

  function plansLink(slugs, platform) {
    return UI.route('plans', {
      filters: 1,
      models: slugs.join(','),
      match: 'all',
      platforms: platform,
    });
  }

  function channelLink(model, api, label, platform) {
    const href = UI.route(api ? 'pricing' : 'plans', {
      filters: 1,
      models: model.slug,
      platforms: platform,
      billing: api ? 'payg' : undefined,
    });
    return `<a data-model-slug="${esc(model.slug)}" class="${api ? 'api' : 'subscription'}" href="${esc(href)}${api ? '#pricingDetails' : ''}">${label}</a>`;
  }

  function modelHeading(model) {
    return `<th scope="col"><div class="identity">${Directory.seriesIcon(model)}<b>${esc(model.name)}</b>
      <button type="button" class="ui-icon-button" data-remove-model="${esc(model.slug)}" aria-label="移除 ${esc(model.name)}">${UI.closeIcon}</button></div></th>`;
  }

  function scoreRow(models, key) {
    const records = models.map((model) => model.scores?.[key]);
    const values = records.map(Scores.value).filter((v) => v !== null);
    const best = Math.max(...values);
    const highlight = best > Math.min(...values);
    return `<tr><th scope="row">${Scores.definitions[key].label}</th>${records
      .map((record) => {
        const value = Scores.value(record);
        if (value === null) return '<td class="missing">—</td>';
        return `<td><strong class="${highlight && value === best ? 'best' : ''}">${Scores.format(record, key)}</strong></td>`;
      })
      .join('')}</tr>`;
  }

  function platformRow(row, models, slugs) {
    const { platform, cells, common } = row;
    const shared = common.length
      ? `<a class="common" data-model-common="platform" href="${esc(plansLink(slugs, platform.slug))}">共同套餐 ${common.length} →</a>`
      : '';
    const channels = cells.map((plans, i) => {
      if (!plans.length) return '<td class="missing">—</td>';
      const links = [false, true].map((api) => {
        const offers = plans.filter((plan) => (plan.billingMode === 'payg') === api);
        if (!offers.length) return '';
        const restricted =
          platform.platformStatus === 'restricted' ||
          offers.every((plan) => plan.planStatus === 'restricted');
        const label = (api ? '按量' : '订阅') + (restricted ? '（受限）' : '');
        return channelLink(models[i], api, label, platform.slug);
      });
      return `<td>${links.join('')}</td>`;
    });
    return `<tr class="channels"><th scope="row"><span data-platform-id="${esc(platform.slug)}">${root.ModelDetail.platformLink(platform)}</span>${shared}</th>${channels.join('')}</tr>`;
  }

  // 只指定比较的系列，具体型号和顺序随站内精选更新。
  function quickPairs(context) {
    const group = (id) =>
      UI.modelPresetSlugs(context.modelGroups, id, context.models)
        .map((slug) => context.modelBySlug.get(slug))
        .filter((model) => Catalog.modelOffers(model, context).length);
    const top = group('sota-models');
    const value = group('high-volume-models');
    const pair = (models, a, b) => {
      const first = models.find((m) => Directory.seriesKey(m) === a);
      const second = models.find((m) => m !== first && Directory.seriesKey(m) === b);
      return [first, second];
    };
    return [
      pair(top, 'gemini', 'gemini'),
      pair(value, 'deepseek', 'glm'),
      pair(top, 'kimi', 'minimax'),
    ].filter(([a, b]) => a && b);
  }

  function mount(trigger, context) {
    const dialog = document.createElement('dialog');
    dialog.id = 'modelCompare';
    dialog.setAttribute('aria-labelledby', 'modelCompareTitle');
    dialog.innerHTML = `
      <header>
        <h2 id="modelCompareTitle">模型对比</h2><span class="selected-count"></span>
        <button type="button" class="tool-button add" aria-controls="modelComparePicker" aria-expanded="false">＋ 添加模型</button>
        <button type="button" class="ui-icon-button ui-icon-button--soft close" aria-label="关闭模型对比">${UI.closeIcon}</button>
        <section id="modelComparePicker" hidden>
          <div class="chosen" hidden></div>
          <input id="modelCompareSearch" type="search" placeholder="搜索全部模型" aria-label="搜索对比模型">
          <div class="shortcuts" hidden></div>
          <div class="choice-heading"></div>
          <div class="choices"></div>
        </section>
      </header>
      <div class="compare-scroll" tabindex="0" role="region" aria-label="模型能力与支持平台"></div>
      <footer><span class="summary"></span><a class="tool-button primary" data-model-common="all" hidden></a></footer>`;
    document.body.append(dialog);
    const body = dialog.querySelector('.compare-scroll');
    const add = dialog.querySelector('.add');
    const close = dialog.querySelector('.close');
    const picker = dialog.querySelector('#modelComparePicker');
    const search = picker.querySelector('input');
    const chosen = picker.querySelector('.chosen');
    const shortcuts = picker.querySelector('.shortcuts');
    const heading = picker.querySelector('.choice-heading');
    const choices = picker.querySelector('.choices');
    const footer = dialog.querySelector('footer');
    const allPlans = footer.querySelector('a');
    const pairs = quickPairs(context);
    let visible = [],
      others = [],
      filtered = false,
      counts,
      selected = [],
      pins = [],
      compared = false,
      pickedFirst = false,
      release;

    function recordUse(source) {
      if (compared || selected.length < 2) return;
      compared = true;
      root.CodingPlanAnalytics?.track('model_compare', {
        action: 'use',
        source,
        model_count: selected.length,
      });
    }

    function updateLabel() {
      const label =
        pins.length && pins.join(',') === selected.join(',') ? '对比已置顶' : '对比模型';
      trigger.querySelector('span').textContent = selected.length
        ? `${label} · ${selected.length}`
        : label;
    }

    const identity = (model) =>
      `<span class="candidate">${Directory.seriesIcon(model)}${esc(model.name)}</span>`;

    function renderChoices() {
      const query = UI.searchKey(search.value);
      shortcuts.hidden = !!query || !shortcuts.childElementCount;
      const available = (model) =>
        !selected.includes(model.slug) && Directory.matchesQuery(model, query);
      const matches = visible.filter(available);
      const rest = others.filter(available);
      const scoped = filtered && matches.length > 0;
      heading.innerHTML = `<b>${scoped ? '当前筛选' : query ? '搜索结果' : selected.length ? '备选模型' : '自选模型'}</b>${
        counts ? '<span>共同套餐</span>' : ''
      }`;
      const choice = (model) => {
        const common = counts
          ? `<span class="common-count" aria-label="共同套餐 ${counts.get(model.slug) || 0} 个">${counts.get(model.slug) || 0}</span>`
          : '';
        return `<button type="button" data-add-model="${esc(model.slug)}">${identity(model)}${common}<span aria-hidden="true">＋</span></button>`;
      };
      choices.innerHTML =
        matches.map(choice).join('') +
          (scoped && rest.length ? '<div class="other-models">其他模型</div>' : '') +
          rest.map(choice).join('') || '<p>暂无可添加的匹配模型</p>';
      choices.scrollTop = 0;
    }
    function showPicker(open) {
      picker.hidden = !open;
      add.setAttribute('aria-expanded', String(open));
      if (open) {
        const first = selected.length === 1 && context.modelBySlug.get(selected[0]);
        counts = first ? Directory.commonPlanCounts(first, context) : null;
        chosen.hidden = !first;
        chosen.innerHTML = first
          ? `已选 ${identity(first)}<button type="button" class="ui-icon-button" data-remove-model="${esc(first.slug)}" aria-label="移除 ${esc(first.name)}">${UI.closeIcon}</button>`
          : '';
        shortcuts.replaceChildren();
        if (!selected.length && !filtered && pairs.length) {
          shortcuts.innerHTML =
            '<b>快速对比</b>' +
            pairs
              .map(
                ([a, b], i) =>
                  `<button type="button" data-pair="${i}">${identity(a)}<span class="vs">VS</span>${identity(b)}<span aria-hidden="true">→</span></button>`
              )
              .join('');
        } else if (!selected.length && filtered && visible.length >= 2 && visible.length <= 3) {
          shortcuts.innerHTML = `<button type="button" class="tool-button primary" data-compare-filtered>对比当前 ${visible.length} 款模型 →</button>`;
        }
        search.value = '';
        renderChoices();
        search.focus({ preventScroll: true });
      } else {
        chosen.replaceChildren();
        choices.replaceChildren();
        if (dialog.open && !add.hidden) add.focus({ preventScroll: true });
      }
    }
    function render() {
      const models = selected.map((slug) => context.modelBySlug.get(slug));
      const count = models.length;
      dialog.classList.toggle('is-picking', count < 2);
      add.hidden = body.hidden = footer.hidden = count < 2;
      dialog.querySelector('h2').textContent =
        count < 2 ? (count ? '再选一款模型' : '选择对比模型') : '模型对比';
      dialog.querySelector('.selected-count').textContent = count >= 2 ? `已选 ${count} 款` : '';
      const summary = dialog.querySelector('.summary');
      if (count < 2) {
        body.replaceChildren();
        return;
      }
      const { columns, rows, commonCount } = Directory.compareChannels(models, context);
      const full = rows.filter((row) => row.supported === count);
      const shared = rows.filter((row) => row.common.length);
      const only = body.querySelector('[data-only-common]')?.checked;
      const cells = (fn) => columns.map((column) => `<td>${fn(column)}</td>`).join('');
      body.innerHTML = `<table style="--models:${count}">
        <thead><tr><th scope="col">模型</th>${models.map(modelHeading).join('')}</tr></thead>
        <tbody>
          ${Scores.keys.map((key) => scoreRow(models, key)).join('')}
          <tr><th scope="row">Token 消耗</th>${cells(({ model }) => Directory.tokenConsumptionHtml(model, 'compare'))}</tr>
          <tr><th scope="row">输入模态</th>${cells(({ model }) => esc(Catalog.modalities(model).replace(/输入$/, '')))}</tr>
          <tr class="purchase"><th scope="row">购买渠道</th>${cells(
            ({ model, subscriptions, apiCount }) => {
              const sub = subscriptions.length
                ? channelLink(model, false, `订阅 ${subscriptions.length}`)
                : '';
              const api = apiCount ? channelLink(model, true, `按量 ${apiCount}`) : '';
              return sub + api || '—';
            }
          )}</tr>
          <tr><td class="platform-heading" colspan="${count + 1}"><div>
            <b>支持平台 <span></span></b>
            <label>仅看全部支持<span class="toggle-switch"><input type="checkbox" role="switch" data-only-common ${only ? 'checked' : ''}><span class="toggle-slider" aria-hidden="true"></span></span></label>
          </div></td></tr>
        </tbody><tbody class="platforms"></tbody>
      </table>`;
      const toggle = body.querySelector('[data-only-common]');
      function renderPlatforms() {
        const visible = toggle.checked ? full : rows;
        body.querySelector('.platform-heading b span').textContent = visible.length;
        body.querySelector('.platforms').innerHTML =
          visible.map((row) => platformRow(row, models, selected)).join('') ||
          `<tr><td colspan="${count + 1}">${toggle.checked ? '没有平台支持全部所选模型' : '暂无在售渠道'}</td></tr>`;
      }
      toggle.addEventListener('change', renderPlatforms);
      renderPlatforms();
      summary.innerHTML = `<span>${full.length} 个平台全部支持</span> · <span>其中 ${shared.length} 个有共同套餐</span>`;
      allPlans.hidden = !commonCount;
      allPlans.href = plansLink(selected);
      allPlans.textContent = `查看 ${commonCount} 个共同套餐 →`;
    }

    search.addEventListener('input', renderChoices);
    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button === close) return dialog.close();
      if (button === add) return showPicker(picker.hidden);
      if (event.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (
          event.clientX < box.left ||
          event.clientX > box.right ||
          event.clientY < box.top ||
          event.clientY > box.bottom
        )
          return dialog.close();
      }
      if (selected.length >= 2 && !picker.hidden && !picker.contains(event.target))
        showPicker(false);
      const slug = button?.dataset.addModel;
      const removed = button?.dataset.removeModel;
      let source = 'manual';
      if (button?.hasAttribute('data-pair')) {
        selected = pairs[button.dataset.pair].map((model) => model.slug);
        source = 'quick';
      } else if (button?.hasAttribute('data-compare-filtered')) {
        selected = visible.map((model) => model.slug);
        source = 'filtered';
      } else if (slug) {
        if (!selected.length && !pickedFirst && !compared) {
          pickedFirst = true;
          root.CodingPlanAnalytics?.track('model_compare', {
            action: 'first_pick',
            model_count: 1,
          });
        }
        selected.push(slug);
      } else if (removed) selected = selected.filter((id) => id !== removed);
      else return;
      render();
      recordUse(source);
      updateLabel();
      showPicker(selected.length < 2);
      body.scrollTop = 0;
      if (slug) body.scrollLeft = body.scrollWidth;
    });
    trigger.addEventListener('click', () => {
      render();
      dialog.showModal();
      compared = false;
      pickedFirst = false;
      root.CodingPlanAnalytics?.track('model_compare', {
        action: 'open',
        model_count: selected.length,
      });
      recordUse('existing');
      release = root.CodingPlanDialogs.activate(dialog, {
        trigger,
        initialFocus: close,
        onClose: () =>
          selected.length >= 2 && !picker.hidden ? showPicker(false) : dialog.close(),
      });
      body.scrollTop = body.scrollLeft = 0;
      if (selected.length < 2) showPicker(true);
    });
    dialog.addEventListener('close', () => {
      showPicker(false);
      release();
      body.replaceChildren();
    });
    trigger.hidden = false;
    return {
      setDirectory(next, selection) {
        // 目录会额外展示不匹配筛选的置顶项，整组比较时只取真正命中的模型。
        const { matchedIds } = selection;
        filtered = matchedIds.size < context.models.length;
        visible = selection.visible.filter((model) => matchedIds.has(model.slug));
        others = filtered
          ? context.models.filter((model) => !matchedIds.has(model.slug)).sort(selection.compareModels)
          : [];
        if (pins === next) return;
        pins = next;
        if (!dialog.open) selected = [...pins];
        updateLabel();
      },
    };
  }
  root.ModelCompare = { mount };
})(globalThis);
