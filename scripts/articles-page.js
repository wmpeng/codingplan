(function (root) {
  'use strict';

  function boot() {
    const controls = document.querySelector('[data-articles-controls]');
    const search = document.getElementById('articlesSearch');
    const count = document.getElementById('articlesCount');
    const empty = document.getElementById('articlesEmpty');
    if (!controls || !search) return;

    const chips = [...controls.querySelectorAll('[data-articles-chip]')];
    const sections = [...document.querySelectorAll('[data-articles-series]')];
    const seriesIds = chips.map((button) => button.dataset.articlesChip);
    const Url = root.CodingPlanFilterUrl;
    const urlSchema = Url
      ? {
          query: Url.text('q'),
          series: Url.choice('series', seriesIds, 'all'),
        }
      : null;

    let activeSeries = 'all';
    if (urlSchema) {
      const saved = Url.read(urlSchema);
      search.value = saved.query || '';
      activeSeries = saved.series || 'all';
    }

    function apply() {
      const q = root.CodingPlanUI.searchKey(search.value);
      if (urlSchema) {
        Url.replace(urlSchema, { query: search.value, series: activeSeries });
      }
      chips.forEach((chip) => {
        chip.setAttribute('aria-pressed', String(chip.dataset.articlesChip === activeSeries));
      });
      let visibleCount = 0;
      sections.forEach((section) => {
        const series = section.dataset.articlesSeries;
        const seriesMatch = activeSeries === 'all' || series === activeSeries;
        const items = [...section.querySelectorAll('li[data-article-search]')];
        const more = section.querySelector('[data-articles-more]');
        if (more) {
          // Filtering includes the full archive; only the unfiltered overview folds it.
          const filtering = activeSeries !== 'all' || !!q;
          more.open = filtering;
          more.querySelector('summary').hidden = filtering;
        }
        let sectionVisible = 0;
        items.forEach((item) => {
          const text = item.dataset.articleSearch || '';
          const match = seriesMatch && (!q || root.CodingPlanUI.searchKey(text).includes(q));
          item.hidden = !match;
          if (match) sectionVisible += 1;
        });
        visibleCount += sectionVisible;
        const showEmptySection = !items.length && seriesMatch && !q;
        section.hidden = !sectionVisible && !showEmptySection;
      });
      if (count) {
        count.textContent = `共 ${visibleCount} 篇`;
      }
      if (empty) {
        empty.hidden = visibleCount > 0;
      }
    }

    search.addEventListener('input', apply);
    controls.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-articles-chip]');
      if (!chip) return;
      activeSeries = chip.dataset.articlesChip || 'all';
      apply();
    });
    empty?.querySelector('[data-articles-reset]')?.addEventListener('click', () => {
      search.value = '';
      activeSeries = 'all';
      apply();
      search.focus({ preventScroll: true });
    });

    apply();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(globalThis);
