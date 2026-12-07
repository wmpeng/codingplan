(function (root) {
  'use strict';
  let pending;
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
  function load() {
    if (!pending)
      pending = Promise.all([
        ...['platforms.json', 'plans.json', 'models.json', 'config.json'].map(loadJson),
        loadPreset().catch(() => null),
        root.ChangeNotices ? loadJson('changes.json').catch(() => null) : null,
      ])
        .then(([platforms, plans, models, config, preset, changes]) => {
          root.appConfig = config;
          const context = root.EntityData.buildContext(platforms, plans, models);
          context.changes = changes;
          if (preset) {
            context.modelGroups = preset.groups || [];
            context.featuredPlatformSlugs = preset.platformSlugs || [];
          }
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
  root.CodingPlanToolPage = {
    capturePreview,
    load,
    loadPreset,
    filters,
    mountSearch,
    mountDirectoryFilters,
    error,
  };
})(globalThis);
