// Fixed-size sharing image for the two pricing charts.
(function (root) {
  'use strict';
  const width = 1440;
  const margin = 64;
  const plotWidth = width - margin * 2;
  const plotHeight = 790;
  const font = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", Arial, sans-serif';
  const ink = '#172d48';
  const muted = '#697b91';

  function preparePoints(scatter, layout, usage) {
    // With many quotas per model, annotate its best quota per yuan once.
    // A filter that already labels individual points keeps those labels.
    const examples = new Map();
    if (usage && !scatter.some((series) => series.label.show)) {
      for (const series of scatter) {
        for (const point of series.data) {
          const key = point.meta.modelSlug;
          const current = examples.get(key);
          if (!current || point.value[1] * current.value[0] > current.value[1] * point.value[0])
            examples.set(key, point);
        }
      }
    }
    for (const series of scatter) {
      series.labelLayout = layout;
      series.labelLine = {
        show: true,
        length2: 0,
        lineStyle: { color: muted, width: 1, opacity: 0.45 },
      };
      for (const point of series.data) {
        const label = usage ? series.label : point.label;
        const example = examples.get(point.meta.modelSlug) === point;
        point.label = {
          ...label,
          show: label.show || example,
          formatter: example
            ? `${point.meta.modelName}\n${point.meta.platformName}`
            : label.formatter,
          fontFamily: font,
          fontSize: 19,
          lineHeight: 26,
          distance: 11,
          color: ink,
          backgroundColor: '#fff',
          padding: [3, 5],
          borderRadius: 3,
        };
        point.symbolSize = Math.max(point.symbolSize || 0, 13);
        if (usage) point.labelPriority = 1;
      }
    }
  }

  function drawPlot(ctx, option, scatter, usage, top) {
    const surface = document.createElement('canvas');
    const chart = root.echarts.init(surface, null, {
      width: plotWidth,
      height: plotHeight,
      devicePixelRatio: 1,
    });
    try {
      option.animation = false;
      option.tooltip = { show: false };
      option.grid = { left: 92, right: 58, top: 30, bottom: 62, containLabel: false };
      for (const axis of [option.xAxis[0], option.yAxis[0]]) {
        axis.name = '';
        axis.axisLabel = {
          ...axis.axisLabel,
          fontFamily: font,
          fontSize: 21,
          color: muted,
          margin: 15,
          hideOverlap: true,
        };
        axis.axisLine = { show: true, lineStyle: { color: '#d9e3ef', width: 1.2 } };
        axis.axisTick = { show: false };
        axis.splitLine = { show: true, lineStyle: { color: '#e5ebf3', type: 'dashed' } };
        axis.splitNumber = 6;
      }
      root.ModelPriceChart.configurePriceAxis(option.xAxis[0], option.series, plotWidth);
      preparePoints(scatter, root.ModelPriceChart.labelLayout(chart), usage);
      const zone = option.series.find((series) => series.id === 'usage-attractive-zone');
      if (zone) {
        const renderZone = zone.renderItem;
        zone.renderItem = (params, api) => {
          const group = renderZone(params, api, true);
          const label = group.children.find((child) => child.type === 'text');
          if (label) label.style.font = `600 21px ${font}`;
          return group;
        };
      }
      chart.setOption(option);
      ctx.drawImage(chart.renderToCanvas(), margin, top, plotWidth, plotHeight);
    } finally {
      chart.dispose();
    }
  }

  function render(option, { usage, title, subtitle, colorMode, date }) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const scatter = option.series.filter(
      (series) => series.type === 'scatter' && series.data.length
    );
    const legend = scatter.map((series) => {
      const first = series.data[0];
      return {
        name: colorMode === 'model' ? first.meta.modelName : first.meta.platformName,
        color: first.itemStyle?.color || series.itemStyle.color,
      };
    });
    const frontier = option.series.find((series) => series.id === 'intelligence-frontier');
    if (frontier?.data.length > 1)
      legend.push({ name: frontier.name, color: frontier.lineStyle.color, line: true });

    ctx.font = `500 22px ${font}`;
    let x = margin,
      y = 238;
    for (const key of legend) {
      const size = ctx.measureText(key.name).width + 48;
      if (x > margin && x + size > width - margin) {
        x = margin;
        y += 51;
      }
      key.x = x;
      key.y = y;
      x += size + 24;
    }
    const axisY = y + (legend.length ? 65 : 14);
    const plotY = axisY + 43;
    const footerY = plotY + plotHeight + 102;
    canvas.width = width;
    canvas.height = footerY + 88;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, canvas.height);
    ctx.textBaseline = 'top';
    function text(value, x, y, size, color, weight = 400) {
      ctx.font = `${weight} ${size}px ${font}`;
      ctx.fillStyle = color;
      ctx.fillText(value, x, y);
    }
    ctx.fillStyle = '#2864d9';
    ctx.fillRect(margin, 38, 48, 5);
    text(title, margin, 70, 56, ink, 700);
    text(subtitle, margin, 162, 24, muted);
    for (const key of legend) {
      ctx.beginPath();
      if (key.line) {
        ctx.strokeStyle = key.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 4]);
        ctx.moveTo(key.x - 2, key.y + 15);
        ctx.lineTo(key.x + 18, key.y + 15);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = key.color;
        ctx.arc(key.x + 7, key.y + 15, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      text(key.name, key.x + 25, key.y, 22, muted, 500);
    }
    const axisTitle = (axis) => axis.name + (axis.type === 'log' ? ' · 对数' : '');
    const xName = axisTitle(option.xAxis[0]);
    text(axisTitle(option.yAxis[0]), margin + 8, axisY, 22, muted, 500);
    drawPlot(ctx, option, scatter, usage, plotY);
    if (!scatter.length) {
      ctx.textAlign = 'center';
      text('当前条件下没有可绘制的报价', width / 2, plotY + plotHeight / 2, 24, muted);
    }
    ctx.textAlign = 'right';
    text(xName, width - margin - 35, plotY + plotHeight, 22, muted, 500);
    if (date) text(`数据 ${date}`, width - margin, footerY + 4, 22, muted);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d9e3ef';
    ctx.fillRect(margin, footerY - 23, plotWidth, 1);
    const domain = new URL(document.querySelector('link[rel="canonical"]').href).hostname;
    text(domain, margin, footerY, 27, ink, 650);
    return canvas.toDataURL('image/png');
  }

  root.PricingChartExport = { render };
})(globalThis);
