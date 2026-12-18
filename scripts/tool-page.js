(function (root) {
  'use strict';
  let pending, loadedContext;
  const requests = new Map();
  function dataUrl(file) {
    // 老页面/独立调试入口没有清单时保留兼容请求，避免缓存无版本的数据。
    let urls;
    try {
      urls = JSON.parse(root.document?.getElementById('site-data-requests')?.textContent || '{}');
    } catch {
      urls = {};
    }
    const url = urls[file];
    return typeof url === 'string' && url.startsWith('/' + file + '?v=') && url.split('?v=')[1]
      ? url
      : null;
  }
  function loadJson(file) {
    const url = dataUrl(file);
    if (!requests.has(file))
      requests.set(
        file,
        fetch(url || '/' + file, { cache: url ? 'default' : 'no-store' })
          .then((response) => {
            if (!response.ok) throw new Error('目录加载失败，请重试');
            return response.json();
          })
          .catch((error) => {
            requests.delete(file);
            throw error;
          })
      );
    return requests.get(file);
  }
  function loadPreset() {
    return loadJson('featured-catalog.json');
  }
  function load({ includeChanges = true } = {}) {
    if (!pending)
      pending = Promise.all([
        ...['platforms.json', 'plans.json', 'models.json', 'config.json'].map(loadJson),
        loadPreset().catch(() => null),
        includeChanges && root.ChangeNotices ? loadJson('changes.json').catch(() => null) : null,
      ])
        .then(([platforms, plans, models, config, preset, changes]) => {
          root.appConfig = config;
          const context = root.EntityData.buildContext(platforms, plans, models);
          context.changes = changes;
          if (preset) {
            context.modelGroups = preset.groups || [];
            context.featuredPlatformSlugs = preset.platformSlugs || [];
          }
          loadedContext = context;
          return { context, config };
        })
        .catch((error) => {
          pending = null;
          throw error;
        });
    return pending;
  }
  function filters(data, view, onChange) {
    return root.CodingPlanFilterUI.mount({
      element: document.getElementById('toolFilters'),
      context: data.context,
      config: data.config,
      mode: 'full',
      view,
      onChange,
    });
  }
  function mountSearch(search, count) {
    const previous = search.closest('.tool-result-bar');
    const row = document.createElement('div');
    row.className = 'tool-result-bar filter-result-search';
    document.querySelector('#toolFilters .filter-state-footer').prepend(row);
    row.append(search, count);
    if (previous && !previous.children.length) previous.remove();
  }
  function mountDirectoryFilters(view, search, count) {
    const host = document.getElementById('toolFilters');
    const controls = root.CodingPlanFilterControls.directoryControls(host, view, () =>
      host.filterController.getState()
    );
    root.DirectoryFilters.mount(host, search, count, {
      controls,
      pausedFields: host.querySelector('[data-featured-filter-fields]'),
    });
  }
  function error(host, cause, options = {}) {
    console.error('Coding Plan 数据加载失败', cause);
    const box = document.createElement('div');
    box.className = 'tool-empty';
    box.setAttribute('role', 'alert');
    const text = document.createElement('p');
    text.textContent = options.message || '数据加载失败，请重试。';
    const retry = document.createElement('button');
    retry.className = 'tool-button';
    retry.type = 'button';
    retry.textContent = '重新加载';
    retry.addEventListener('click', () => location.reload());
    box.append(text, retry);
    host.setAttribute('aria-busy', 'false');
    if (options.preserveContent) {
      root.StaticContent?.fail(host);
      host.prepend(box);
    } else host.replaceChildren(box);
  }
  function capturePreview(...hosts) {
    if (root.StaticContent) return root.StaticContent.capture(...hosts);
    error(document.querySelector('[data-load-status]'), new Error('静态内容脚本加载失败'), {
      message: '加载失败，当前显示默认内容。',
    });
    root.CodingPlanAnalytics?.toolStatus('fallback');
    return null;
  }
  function mountModelSearch(search, unit, getSuggestions) {
    const suggestions = document.createElement('div');
    suggestions.className = 'plan-model-suggestions';
    suggestions.hidden = true;
    suggestions.id = 'planModelSuggestions';
    suggestions.setAttribute('role', 'group');
    suggestions.setAttribute('aria-label', '按模型筛选');
    search.setAttribute('aria-controls', suggestions.id);
    const area = search.hasAttribute('data-plan-search') ? 'plan_directory' : 'platform_directory';
    const track = (action, props) =>
      root.CodingPlanAnalytics?.track('model_suggestion', { area, action, ...props });
    let shown = false;
    let resultCount;
    let choices;
    function showSuggestions(count = resultCount) {
      resultCount = count;
      if (!search.value.trim()) shown = false;
      suggestions.hidden = true;
      if (search.disabled || document.activeElement !== search || !search.value.trim()) return;
      const { matches, replacing } = getSuggestions(search.value);
      if (!matches.length) return;
      const label = replacing ? '将模型改为' : '按模型筛选';
      choices = matches;
      suggestions.innerHTML = matches
        .map(
          ({ name, slug, series, count }) => {
            const title = root.CodingPlanUI.escapeHtml(name);
            const text = series
              ? `<strong>${replacing ? '将模型改为 ' : ''}${title} 系列 · 任一型号</strong>`
              : `${label} ${title}`;
            return `<button type="button" data-model-choice="${root.CodingPlanUI.escapeHtml(series || slug)}"${series ? ' data-series' : ''}>${text}<span>${count} 个${unit}</span></button>`;
          }
        )
        .join('');
      // The directory toolbar moves the input between the footer and a compact menu.
      search.after(suggestions);
      suggestions.hidden = false;
      if (!shown && suggestions.getClientRects().length) {
        shown = true;
        track('show', { suggestion_count: matches.length, result_count: resultCount });
      }
    }
    function chooseModel(button) {
      const index = [...suggestions.children].indexOf(button);
      const { series, slug, modelSlugs } = choices[index];
      const choice = {
        ...(series ? { model_series: series, model_count: modelSlugs.length } : { model_slug: slug }),
        position: index + 1,
      };
      track('select', { ...choice, result_count: resultCount });
      suggestions.hidden = true;
      search.value = '';
      search.focus({ preventScroll: true });
      document
        .getElementById('toolFilters')
        .filterController.setState({ modelSlugs: modelSlugs || [slug], modelMatch: 'any' }, 'manual');
      // setState synchronously renders the actual matches, excluding extra pins.
      track('apply', { ...choice, result_count: resultCount });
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
      if (event.relatedTarget !== search && !suggestions.contains(event.relatedTarget)) {
        suggestions.hidden = true;
        shown = false;
      }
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
    search.addEventListener('focus', () => showSuggestions());
    search.addEventListener('click', () => showSuggestions());
    for (const el of [suggestions, search]) {
      el.addEventListener('focusout', leaveSuggestions);
      el.addEventListener('keydown', suggestionKey);
    }

    return showSuggestions;
  }
  function mountRelaxations(host, noun, unit, apply) {
    const box = document.createElement('div');
    box.className = 'plan-relax';
    box.hidden = true;
    if (apply) host.before(box);
    else host.prepend(box);
    let choices;
    box.addEventListener('click', (event) => {
      const button = event.target.closest('[data-relax]');
      if (!button) return;
      const { patch } = choices[button.dataset.relax];
      if (apply) apply(patch);
      else document.getElementById('toolFilters').filterController.setState(patch, 'manual');
    });
    return (items) => {
      choices = items;
      box.hidden = !items.length;
      box.innerHTML = box.hidden ? '' : '暂无符合全部条件的' + noun +
        items.map(({ label, count }, index) =>
          `<button type="button" class="tool-button" data-relax="${index}">${root.CodingPlanUI.escapeHtml(label)} · ${count} ${unit}</button>`
        ).join('');
    };
  }

  root.CodingPlanToolPage = {
    quotaEvidence(platform) {
      const articles = new Map([
        ['bytedance-ark', '字节方舟'],
        ['google-ai', 'Antigravity'],
        ['qoder-cn', 'Qoder 国内版'],
        ['workbuddy', 'WorkBuddy'],
      ]);
      const links = [];
      for (const [slug, label] of articles) {
        if (platform && platform !== slug) continue;
        const text = platform ? '查看平台额度实测' : label;
        links.push(`<a href="/articles/quota_tests/${slug}/" data-guide-position="${platform ? 'plan_quota' : 'pricing_method'}" data-guide-destination="quota_${slug}">${text}</a>`);
      }
      return links.join(' · ');
    },
    mountRelaxations,
    mountModelSearch,
    capturePreview,
    load,
    get loadedContext() {
      return loadedContext;
    },
    loadPreset,
    filters,
    mountSearch,
    mountDirectoryFilters,
    error,
  };
})(globalThis);
