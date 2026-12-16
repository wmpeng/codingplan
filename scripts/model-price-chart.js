(function (root, factory) {
  const api = factory(
    root.BenchmarkScores ||
      (typeof require === 'function' ? require('./benchmark-scores.js') : null),
    root.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null),
    root.NumberDisplay || (typeof require === 'function' ? require('./number-display.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ModelPriceChart = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Scores, UI, Numbers) {
  'use strict';
  const esc = UI.escapeHtml;

  function configurePriceAxis(axis, series, width) {
    if (axis.type !== 'log') return;
    const values = [
      axis.min,
      axis.max,
      ...series
        .filter((item) => item.type === 'scatter')
        .flatMap((item) => item.data.map((point) => point.value[0])),
    ].filter((value) => Number.isFinite(value) && value > 0);
    const ticks = [];
    const dense = width >= 480;
    if (values.length) {
      // Cover automatic decade padding; ECharts clips ticks to the actual extent.
      const first = Math.floor(Math.log10(Math.min(...values))) - 1;
      const last = Math.ceil(Math.log10(Math.max(...values))) + 1;
      for (let power = first; power <= last; power++)
        for (const factor of dense ? [1, 2, 5] : [1])
          ticks.push(Number((factor * 10 ** power).toPrecision(12)));
    }
    axis.axisLabel = { ...axis.axisLabel, customValues: ticks };
    axis.axisTick = { ...axis.axisTick, customValues: ticks };
    const lineStyle = axis.splitLine.lineStyle;
    const major = Array.isArray(lineStyle.color) ? lineStyle.color[0] : lineStyle.color;
    axis.splitLine = {
      ...axis.splitLine,
      customValues: ticks,
      // The visible range can start at any intermediate tick.
      lineStyle: { ...lineStyle, color: major },
    };
  }

  // Group exact coordinates across billing modes and keep every underlying
  // offer; no jitter, rounding or model-name rewriting.
  function groupPoints(points, benchmark) {
    const groups = new Map();
    for (const point of points) {
      const price = point.unitPriceCnyPerM;
      const score = Scores.value(point.scores?.[benchmark]);
      if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || score === null)
        continue;
      const key = JSON.stringify([price, score]);
      if (!groups.has(key)) groups.set(key, { key, price, score, members: [] });
      groups.get(key).members.push(point);
    }
    return [...groups.values()];
  }

  function paretoFrontier(groups) {
    const sorted = [...groups].sort((a, b) => a.price - b.price || b.score - a.score);
    const frontier = [];
    let best = -Infinity;
    for (const group of sorted) {
      if (group.score <= best) continue;
      frontier.push(group);
      best = group.score;
    }
    return frontier;
  }

  function cheapestModelLabels(groups) {
    const cheapest = new Map();
    for (const group of groups) {
      for (const member of group.members) {
        if (
          !cheapest.has(member.modelSlug) ||
          group.price < cheapest.get(member.modelSlug).group.price
        ) {
          cheapest.set(member.modelSlug, { group, member });
        }
      }
    }
    const labels = new Map();
    for (const { group, member } of cheapest.values()) {
      if (!labels.has(group.key)) labels.set(group.key, []);
      const platforms = [
        ...new Set(
          group.members
            .filter((point) => point.modelSlug === member.modelSlug)
            .map((point) => point.platformName)
        ),
      ];
      labels.get(group.key).push(`${member.modelName}\n${platforms.join('、')}`);
    }
    return labels;
  }

  function buildSeries(groups, options) {
    const { colors, colorMode, tokenUnit, compact, selectedSlug } = options;
    const selectedGroup = groups.find((group) =>
      group.members.some((point) => point.slug === selectedSlug)
    );
    const selected = selectedGroup?.members.find((point) => point.slug === selectedSlug);
    const labels = cheapestModelLabels(groups);
    const frontier = paretoFrontier(groups);
    const frontierCoordinates = new Set(
      frontier.map((group) => JSON.stringify([group.price, group.score]))
    );
    const byColor = new Map();
    for (const group of groups) {
      const sameModel =
        selected && group.members.some((point) => point.modelSlug === selected.modelSlug);
      const point =
        group.members.find((point) => point.slug === selectedSlug) ||
        (sameModel && group.members.find((point) => point.modelSlug === selected.modelSlug)) ||
        group.members[0];
      const key = colorMode === 'model' ? point.modelSlug : point.platformSlug;
      if (!byColor.has(key)) byColor.set(key, []);
      const active = group === selectedGroup;
      const onFrontier = frontierCoordinates.has(JSON.stringify([group.price, group.score]));
      byColor.get(key).push({
        value: [group.price * Numbers.tokenFactor(tokenUnit), group.score],
        meta: point,
        members: group.members,
        groupKey: group.key,
        labelPriority: active ? 3 : onFrontier ? 2 : 1,
        symbol: 'circle',
        symbolSize: active ? 16 : 11,
        itemStyle: {
          color: colors[key],
          opacity: selected && !sameModel ? 0.14 : 0.86,
          borderColor: '#fff',
          borderWidth: active ? 2 : 1.3,
        },
        label: {
          show:
            active ||
            (!selected && !compact && labels.has(group.key) && (!options.overview || onFrontier)),
          formatter: active
            ? `${selected.modelName}\n${selected.platformName}`
            : options.overview
              ? [...new Set(group.members.map((m) => m.modelName))].join('\n')
              : labels.has(group.key)
                ? labels.get(group.key).join('\n')
                : `${point.modelName}\n${point.platformName}`,
          position: 'top',
          distance: 9,
          color: '#344b69',
          textBorderColor: '#fff',
          textBorderWidth: 3,
          fontSize: 12,
          lineHeight: 15,
          fontWeight: onFrontier ? 600 : 400,
        },
        emphasis: {
          label: {
            show: true,
            formatter:
              options.overview && !active
                ? point.modelName
                : `${point.modelName}\n${point.platformName}`,
          },
        },
      });
    }
    return [
      {
        id: 'intelligence-frontier',
        name: '价格—能力优势前沿',
        type: 'line',
        silent: true,
        symbol: 'none',
        z: 1,
        lineStyle: { color: '#386dc4', type: 'dashed', width: 1.7, opacity: selected ? 0.5 : 0.9 },
        data: frontier.map((group) => [group.price * Numbers.tokenFactor(tokenUnit), group.score]),
      },
      ...[...byColor.entries()].map(([key, data]) => ({
        id: `intelligence:${key}`,
        name: key,
        type: 'scatter',
        z: 3,
        data,
        labelLine: {
          show: false,
          length2: 0,
          lineStyle: { color: '#7c8da2', width: 0.8, opacity: 0.55 },
        },
        emphasis: {
          focus: 'series',
          scale: 1.25,
          label: { show: true },
          itemStyle: { opacity: 1 },
        },
      })),
    ];
  }

  // Place important labels first. Search only beside their own point, never
  // stack them into a distant column or move the underlying quotations.
  function placeLabels(labels, points, bounds) {
    const placed = [];
    const result = new Map();
    const bottom = bounds.bottom ?? bounds.height - 4;
    const leftEdge = bounds.left ?? 4;
    const intersects = (a, b, gap = 3) =>
      a.x < b.x + b.width + gap &&
      a.x + a.width + gap > b.x &&
      a.y < b.y + b.height + gap &&
      a.y + a.height + gap > b.y;
    const candidates = (label) => {
      const { x, y, width: w, height: h, radius = 6 } = label;
      const boxes = [];
      for (const gap of label.priority === 2 && bounds.frontier?.length
        ? [9, 17, 25, 36, 48, 60]
        : [9, 17, 25]) {
        const d = radius + gap;
        for (const [left, top] of [
          [x - w / 2, y - d - h],
          [x - w / 2 + 16, y - d - h],
          [x - w / 2 - 16, y - d - h],
          [x - w / 2 + 32, y - d - h],
          [x - w / 2 - 32, y - d - h],
          [x, y - d - h],
          [x - w, y - d - h],
          [x + d, y - d - h],
          [x - d - w, y - d - h],
          [x + d, y - h / 2],
          [x - d - w, y - h / 2],
          [x - w / 2, y + d],
          [x - w / 2 + 16, y + d],
          [x - w / 2 - 16, y + d],
          [x - w / 2 + 32, y + d],
          [x - w / 2 - 32, y + d],
          [x, y + d],
          [x - w, y + d],
          [x + d, y + d],
          [x - d - w, y + d],
        ]) {
          const box = { x: left, y: top, width: w, height: h };
          if (left >= leftEdge && top >= 4 && left + w <= bounds.width - 4 && top + h <= bottom)
            boxes.push(box);
        }
      }
      return boxes;
    };
    const obstacles = points.map((p) => ({
      x: p.x - p.radius,
      y: p.y - p.radius,
      width: p.radius * 2,
      height: p.radius * 2,
    }));
    // The price frontier goes up and right. Prefer a clear line, but keep
    // a readable label if all nearby positions touch a segment.
    const crossesLine = (box) =>
      bounds.frontier?.some(([x, y], i, path) => {
        if (!i) return false;
        const [x0, y0] = path[i - 1];
        if (x < box.x || x0 > box.x + box.width || y0 < box.y || y > box.y + box.height)
          return false;
        if (x === x0) return true;
        const slope = (y - y0) / (x - x0);
        return (
          y0 + slope * (box.x - x0) >= box.y &&
          y0 + slope * (box.x + box.width - x0) <= box.y + box.height
        );
      });
    const sorted = [...labels].sort((a, b) => b.priority - a.priority || a.y - b.y || a.x - b.x);
    for (const label of sorted) {
      // Hidden labels only need a bounded hover anchor, never collision search.
      const choices = label.priority ? candidates(label) : [];
      let box;
      for (const candidate of choices) {
        if (
          placed.some((other) => intersects(candidate, other)) ||
          obstacles.some((p) => intersects(candidate, p, 2))
        )
          continue;
        box ??= candidate;
        if (!crossesLine(candidate)) {
          box = candidate;
          break;
        }
      }
      // Even a suppressed label needs an on-canvas hover position.
      const fallback = choices[0] || {
        x: Math.max(
          4,
          Math.min(Math.max(leftEdge, label.x - label.width / 2), bounds.width - label.width - 4)
        ),
        y: Math.max(4, Math.min(label.y - label.height - 15, bottom - label.height)),
        width: label.width,
        height: label.height,
      };
      const visible = Boolean(box) || label.priority === 3;
      const position = box || fallback;
      const displaced =
        Math.abs(position.x - (label.x - label.width / 2)) > 0.5 ||
        Math.abs(position.y - (label.y - (label.radius ?? 6) - 9 - label.height)) > 0.5;
      result.set(label.key, { ...position, visible, displaced });
      if (visible && label.priority > 0) placed.push(position);
    }
    return result;
  }

  function labelLayout(chart) {
    let positions;
    let size;
    let elements;
    return ({ seriesIndex, dataIndex }) => {
      const nextSize = `${chart.getWidth()}:${chart.getHeight()}`;
      if (!positions || size !== nextSize) {
        size = nextSize;
        elements = new Map();
        const labels = [],
          points = [];
        chart.getModel().eachSeries((series) => {
          if (series.subType !== 'scatter') return;
          series.getData().eachItemGraphicEl((group, index) => {
            const raw = series.getData().getRawDataItem(index);
            const [x, y] = chart.convertToPixel({ seriesIndex: series.seriesIndex }, raw.value);
            const radius = raw.symbolSize / 2;
            points.push({ x, y, radius });
            group.traverse((element) => {
              const text = element.getTextContent();
              if (!text) return;
              const rect = text.getBoundingRect();
              const key = `${series.seriesIndex}:${index}`;
              elements.set(key, { text, raw });
              labels.push({
                key,
                x,
                y,
                radius,
                width: rect.width,
                height: rect.height,
                priority: raw.label.show ? raw.labelPriority : 0,
              });
            });
          });
        });
        const grid = chart.getModel().getComponent('grid').coordinateSystem.getRect();
        const frontier = chart
          .getModel()
          .getSeries()
          .find((s) => s.id === 'intelligence-frontier');
        positions = placeLabels(labels, points, {
          frontier: frontier?.option.data.map((pair) =>
            chart.convertToPixel({ gridIndex: 0 }, pair)
          ),
          width: chart.getWidth(),
          height: chart.getHeight(),
          bottom: grid.y + grid.height - 4,
          left: grid.x + 4,
        });
      }
      const key = `${seriesIndex}:${dataIndex}`;
      const position = positions.get(key);
      const element = elements.get(key);
      if (!position || !element) return {};
      element.text.ignore = !element.raw.label.show || !position.visible;
      element.text.ensureState('emphasis').ignore = false;
      // ECharts connects the circle edge to the nearest label edge and keeps
      // the guide line's visibility in sync with normal/emphasis text states.
      element.raw.labelLine = { show: position.displaced };
      return {
        x: position.x,
        y: position.y,
        align: 'left',
        verticalAlign: 'top',
        hideOverlap: false,
      };
    };
  }

  function summaryHtml(point, benchmark, tokenUnit, actions) {
    return (
      `<div class="price-chart-selection"><div class="price-chart-identity"><strong>${esc(point.relationLabel || point.modelName)}</strong><span>${esc(point.platformName)} · ${esc(point.planName)} · ${point.billingMode === 'payg' ? '按量 API' : '订阅参考折算'}</span>${point.planStatus !== 'open' ? `<span class="plan-status" data-price-status="${esc(point.planStatus)}">${esc(UI.statusLabels[point.planStatus] || point.planStatus)}</span>` : ''}</div>` +
      `<div class="price-chart-metric"><small>综合单价 / ${Numbers.tokenUnit(tokenUnit)} Token</small><strong>${Numbers.tokenPrice(point.unitPriceCnyPerM, tokenUnit)}</strong></div>` +
      `<div class="price-chart-metric"><small>${esc(Scores.definitions[benchmark].short)} 评分</small><strong>${esc(Scores.format(point.scores[benchmark], benchmark))}</strong></div>` +
      `<div class="price-chart-metric"><small>首月价格</small><strong>${point.billingMode === 'payg' ? '按量' : Numbers.monthlyFee(point.monthlyFeeCny)}</strong></div>` +
      `<div class="price-chart-metric"><small>月额度 / ${Numbers.tokenUnit(tokenUnit)} Token</small><strong>${Numbers.tokenAmount(point.monthlyTokenInM, tokenUnit)}</strong></div>` +
      `${actions}</div>`
    );
  }

  function detailHtml(groups, selectedSlug, options) {
    const group = groups.find((item) => item.members.some((point) => point.slug === selectedSlug));
    const point = group?.members.find((item) => item.slug === selectedSlug);
    if (!point) return '';
    const { benchmark, tokenUnit, tooltipHtml } = options;
    const members =
      group.members.length > 1
        ? `<div class="price-chart-members">此位置共 ${group.members.length} 个方案<select data-custom-select data-chart-member aria-label="查看重合报价">${group.members.map((member) => `<option value="${esc(member.slug)}"${member.slug === selectedSlug ? ' selected' : ''}>${esc(`${member.platformName} · ${member.planName} · ${member.relationLabel}`)}</option>`).join('')}</select></div>`
        : '';
    return (
      summaryHtml(
        point,
        benchmark,
        tokenUnit,
        `<div class="price-chart-actions"><button type="button" class="tool-button" data-chart-locate="${esc(point.slug)}">查看价格明细 ↓</button><button type="button" class="price-chart-clear" data-chart-clear>取消高亮</button></div>`
      ) +
      members +
      `<details class="price-chart-offer-note"><summary>价格、额度与适用条件</summary>${tooltipHtml(point)}${point.note ? `<p>${UI.formatInlineMarkdown(point.note)}</p>` : ''}<p>评分来自对应模型的基准评测，平台实际配置与体验可能不同；优势前沿仅比较当前条件下的综合单价和评分。</p></details>`
    );
  }

  return {
    configurePriceAxis,
    groupPoints,
    paretoFrontier,
    cheapestModelLabels,
    buildSeries,
    placeLabels,
    labelLayout,
    summaryHtml,
    detailHtml,
  };
});
