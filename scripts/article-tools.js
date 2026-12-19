(() => {
  'use strict';
  const host = document.querySelector('aside[data-article-tools]');
  const navigation = document.querySelector('[data-reading-edition]');
  if (!navigation) return;
  const budget = navigation.dataset.readingSeries === 'budget';
  if (host) {
    const label = budget ? '首月预算' : '常用模型';
    const options = JSON.parse(host.dataset.options);
    const select = document.createElement('select');
    for (const [value, text] of options) select.add(new Option(text, value));
    if (budget && options.some(([value]) => value === '100')) select.value = '100';
    const link = document.createElement('a');
    link.dataset.readingLink = 'inline';
    link.textContent = budget ? '查看可选套餐 →' : '跨平台比价 →';
    function update() {
      link.href = (budget ? '/plans/?budget=,' : '/pricing/?models=') + select.value;
    }
    select.addEventListener('change', update);
    update();
    host.append(select, link);
    CodingPlanSingleSelect.mount(select, label);
    host.hidden = false;
  }

  const targets = {
    inline: budget ? 'plans' : 'pricing',
    footer: budget ? 'home' : 'models',
    comparison: navigation.querySelector('[data-reading-link=comparison]')?.pathname.includes('/model_comparisons/')
      ? 'model_article' : 'plan_article',
    quota: 'quota_article',
  };
  for (const a of document.querySelectorAll('article.doc [data-reading-link]')) {
    const slot = a.dataset.readingLink;
    const sent = new Set();
    function send(action) {
      if (sent.has(action)) return;
      sent.add(action);
      window.CodingPlanAnalytics?.track('tool_entry', {
        position: 'article_' + slot, destination: targets[slot], action,
        article_edition: navigation.dataset.readingEdition,
      });
    }
    if (window.IntersectionObserver) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
          send('impression');
          observer.disconnect();
        }
      }, { threshold: 0.5 });
      observer.observe(a);
    }
    a.addEventListener('click', () => send('click'));
    a.addEventListener('auxclick', (event) => {
      if (event.button === 1) send('click');
    });
  }
})();
