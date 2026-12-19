// 生成的默认正文先可读；有自定义状态时，等对应组件完成首次渲染再展示。
(function (root) {
  'use strict';
  const doc = root.document;
  if (!doc) return;
  const get = (key) => {
    try {
      return root.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  };
  const pinned = (key) => {
    if (!key) return false;
    try {
      const value = JSON.parse(get(key));
      return Array.isArray(value) && value.length > 0;
    } catch (_) {
      return false;
    }
  };
  const page = root.location.pathname.replace(/index\.html$/, '').replace(/\/$/, '') || '/';
  // Reserve space only while scripts can take over. Keep native navigation on failure.
  if (page === '/') {
    doc.documentElement.classList.add('home-nav-pending');
    const reveal = () => doc.documentElement.classList.remove('home-nav-pending');
    doc.addEventListener('DOMContentLoaded', () => root.requestAnimationFrame(reveal), { once: true });
    root.setTimeout(reveal, 5000);
  }
  if (page === '/models') doc.documentElement.classList.add('model-filters-pending');
  const pinKeys = {
    '/plans': 'codingplanPinnedPlans',
    '/pricing': 'codingplanPinnedPriceRows',
    '/models': 'codingplanPinnedModels',
    '/platforms': 'platformCatalogPinnedIds',
  };
  const customResults = Boolean(root.location.search) || pinned(pinKeys[page]);
  if (customResults) doc.documentElement.classList.add('static-custom-results');
  if (['M', 'B'].includes(get('codingplanTokenUnit')) || get('codingplanPriceBasis') === 'monthly')
    doc.documentElement.classList.add('static-custom-prices');
  if (pinned('platformCatalogPinnedIds'))
    doc.documentElement.classList.add('static-custom-platforms');
  const nodes = (host) => [
    ...(host.matches?.('[data-static-content]') ? [host] : []),
    ...host.querySelectorAll('[data-static-content]'),
  ];
  const fallbackNotes = new WeakMap();
  // Keep the published children. On failure a fresh host also drops partially attached listeners.
  function capture(...hosts) {
    const saved = hosts.map((host) => ({
      host,
      shell: host.cloneNode(false),
      children: [...host.childNodes],
    }));
    return () => {
      for (const { host, shell, children } of saved) {
        shell.append(...children);
        host.replaceWith(shell);
      }
    };
  }
  function ready(host = doc) {
    for (const node of nodes(host)) {
      node.removeAttribute('data-static-content');
      node.removeAttribute('data-static-fallback');
      fallbackNotes.get(node)?.remove();
      fallbackNotes.delete(node);
      node.querySelectorAll('[data-static-disabled]').forEach((control) => {
        control.disabled = false;
        control.removeAttribute('data-static-disabled');
      });
    }
  }
  function fail(host = doc) {
    doc.documentElement.classList.remove('model-filters-pending');
    const status = doc.querySelector('[data-load-status]');
    const affected = nodes(host);
    if (status) {
      status.setAttribute('role', 'alert');
      status.querySelector('span').textContent = '加载失败，当前显示默认内容。';
      const retry = status.querySelector('[data-load-retry]');
      retry.hidden = false;
      retry.onclick = () => root.location.reload();
    }
    for (const node of affected) {
      if (node.hasAttribute('data-static-fallback')) continue;
      node.setAttribute('data-static-fallback', '');
      if (status) continue;
      const note = doc.createElement('p');
      note.className = 'tool-muted static-fallback-note';
      note.setAttribute('data-static-note', '');
      note.textContent = '当前显示发布时的默认内容，尚未应用筛选与个人显示设置。';
      fallbackNotes.set(node, note);
      node.before(note);
    }
    if (status || affected.length) root.CodingPlanAnalytics?.toolStatus('fallback');
  }
  root.StaticContent = { ready, fail, capture };
  // 文字已在 HTML 中，先按实际宽度收起备注，不等待 JSON；隐藏的个人条件结果留待接管。
  doc.addEventListener(
    'DOMContentLoaded',
    () => {
      for (const host of doc.querySelectorAll('[data-static-content]')) {
        if (host.getClientRects().length) root.CodingPlanUI?.syncNotePreviews(host);
      }
    },
    { once: true }
  );
  // 统计资源可能被浏览器拦截，下载失败不影响静态正文接管。
  function isOptionalAnalytics(src) {
    if (!src) return false;
    try {
      const { origin, pathname } = new URL(src, doc.baseURI);
      if (origin === root.location.origin && pathname.startsWith('/scripts/tdem/')) return true;
      if (origin === 'https://hm.baidu.com' && pathname === '/hm.js') return true;
      return origin === 'https://static.cloudflareinsights.com' &&
        (pathname === '/beacon.min.js' || pathname.startsWith('/beacon.min.js/'));
    } catch {
      return false;
    }
  }
  // 核心脚本下载失败时不能让自定义链接一直隐藏已有正文。
  root.addEventListener(
    'error',
    (event) => {
      if (event.target !== root) {
        if (event.target?.tagName !== 'SCRIPT' || isOptionalAnalytics(event.target.src)) return;
      }
      if (doc.readyState === 'loading')
        doc.addEventListener('DOMContentLoaded', () => fail(), { once: true });
      else fail();
    },
    true
  );
  // 在目录数据到达前切换显示单位时，同样不能继续展示旧口径。
  for (const name of ['codingplan:token-unit-changed', 'codingplan:price-basis-changed'])
    root.addEventListener(name, () => doc.documentElement.classList.add('static-custom-prices'));
})(globalThis);
