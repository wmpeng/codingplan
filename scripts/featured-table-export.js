(function (root) {
  'use strict';

  const WIDTH = 720;
  const SCALE = 2;
  const PADDING = 22;
  const DETAIL_WIDTH = 310;
  const MODEL_X = 344;
  const MODEL_WIDTH = 236;
  const PRICE_X = 592;
  const PRICE_WIDTH = 106;
  const FONT = '"DejaVu Sans", "PingFang SC", "Microsoft YaHei", "WenQuanYi Zen Hei", sans-serif';
  const { platform: PLATFORM_COLORS, model: MODEL_COLORS } = root.FeaturedTableColors;
  const styles = {
    title: { size: 25, weight: 700, lineHeight: 33, color: '#203146' },
    domain: { size: 14, weight: 700, lineHeight: 19, color: '#294f76' },
    subtitle: { size: 14, weight: 400, lineHeight: 19, color: '#4b6173' },
    heading: { size: 11, weight: 400, lineHeight: 16, color: '#64748b' },
    platform: { size: 14, weight: 650, lineHeight: 19, color: '#475569' },
    plan: { size: 12, weight: 600, lineHeight: 17, color: '#334155' },
    cost: { size: 12, weight: 400, lineHeight: 17, color: '#475569' },
    arrow: { size: 10, weight: 400, lineHeight: 17, color: '#94a3b8' },
    quota: { size: 12, weight: 600, lineHeight: 17, color: '#1e293b' },
    model: { size: 15, weight: 750, lineHeight: 20.25, color: '#1e293b' },
    price: { size: 19, weight: 750, lineHeight: 23, color: '#0f766e' },
    unit: { size: 12, weight: 500, lineHeight: 23, color: '#0f766e' },
    multiple: { size: 12, weight: 400, lineHeight: 15, color: '#64748b' },
    footer: { size: 13, weight: 400, lineHeight: 18, color: '#475d71' },
  };

  function font(style) {
    return `${style.weight} ${style.size}px ${FONT}`;
  }

  // Measure once in CSS pixels; drawing uses the same lines at twice the resolution.
  function wrapText(context, value, width, style) {
    context.font = font(style);
    const lines = [];
    for (const paragraph of String(value ?? '').split('\n')) {
      let line = '';
      const tokens = paragraph.match(/\s+|[\u3000-\u9fff]|[^\s\u3000-\u9fff]+/gu) || [''];
      for (const token of tokens) {
        if (context.measureText(line + token).width <= width) {
          line += token;
          continue;
        }
        if (line.trim()) lines.push(line.trimEnd());
        line = token.trimStart();
        if (context.measureText(line).width <= width) continue;
        let part = '';
        for (const character of line) {
          if (part && context.measureText(part + character).width > width) {
            lines.push(part);
            part = '';
          }
          part += character;
        }
        line = part;
      }
      lines.push(line.trimEnd());
    }
    return { lines, style, height: lines.length * style.lineHeight };
  }

  function drawText(context, text, x, y, width, align = 'left') {
    context.font = font(text.style);
    context.fillStyle = text.style.color;
    context.textAlign = align;
    for (const [index, line] of text.lines.entries()) {
      context.fillText(
        line,
        x + (align === 'right' ? width : 0),
        y + index * text.style.lineHeight
      );
    }
  }

  function flowText(context, parts, width, lineHeight) {
    const items = [];
    const maxSize = Math.max(...parts.map((part) => part.style.size));
    let x = 0;
    let y = 0;
    for (const [partIndex, part] of parts.entries()) {
      const text = wrapText(context, part.text, width, part.style);
      const gap = x ? (part.gap ?? 4) : 0;
      let groupWidth = 0;
      if (part.keepTogether) {
        for (const [index, next] of parts
          .slice(partIndex, partIndex + part.keepTogether)
          .entries()) {
          context.font = font(next.style);
          groupWidth += context.measureText(next.text).width + (index ? (next.gap ?? 4) : 0);
        }
      }
      context.font = font(part.style);
      if (
        x &&
        (text.lines.length > 1 ||
          x + gap + context.measureText(text.lines[0]).width > width ||
          (groupWidth <= width && x + gap + groupWidth > width))
      ) {
        x = 0;
        y += lineHeight;
      }
      if (x) x += gap;
      for (const [index, line] of text.lines.entries()) {
        if (index) {
          x = 0;
          y += lineHeight;
        }
        items.push({
          text: { lines: [line], style: part.style },
          x,
          y,
          offsetY: maxSize - part.style.size,
        });
        x += context.measureText(line).width;
      }
    }
    return { items, height: y + lineHeight };
  }

  function drawFlow(context, flow, x, y) {
    for (const item of flow.items)
      drawText(context, item.text, x + item.x, y + item.y + item.offsetY, 0);
  }

  function numbers(plan) {
    return [
      { text: plan.price, style: styles.cost, keepTogether: 3 },
      { text: '→', style: styles.arrow },
      { text: plan.quota, style: styles.quota },
    ];
  }

  function measureDetail(context, row) {
    const platformStyle = {
      ...styles.platform,
      color: PLATFORM_COLORS[row.platformSlug] || styles.platform.color,
    };
    const platformWidth = 132;
    const platform = wrapText(context, row.platform, platformWidth, platformStyle);
    const planX = platformWidth + 9;
    const planWidth = DETAIL_WIDTH - planX;
    const plans = row.plans.map((plan) => {
      const flow = flowText(
        context,
        [
          { text: plan.name, style: styles.plan },
          ...numbers(plan).map((part, index) => ({ ...part, gap: index ? 4 : 10 })),
        ],
        planWidth,
        17
      );
      return { flow, height: flow.height };
    });
    const plansHeight =
      plans.reduce((height, plan) => height + plan.height, 0) + Math.max(0, plans.length - 1) * 3;
    return {
      platform,
      platformWidth,
      planX,
      plans,
      plansHeight,
      height: Math.max(platform.height, plansHeight),
    };
  }

  function drawDetail(context, detail, y) {
    drawText(
      context,
      detail.platform,
      PADDING,
      y + (detail.height - detail.platform.height) / 2,
      detail.platformWidth
    );
    let planY = y + (detail.height - detail.plansHeight) / 2;
    for (const plan of detail.plans) {
      drawFlow(context, plan.flow, PADDING + detail.planX, planY);
      planY += plan.height + 3;
    }
  }

  async function loadLogo() {
    const logo = new Image();
    logo.src = '/assets/brand-mark.svg';
    try {
      await logo.decode();
      return logo;
    } catch (_) {
      return null;
    }
  }

  async function render({ title, date, priceBasis, rows, domain }) {
    if (document.fonts) await document.fonts.ready;
    const logo = await loadLogo();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('图片绘制不可用，请稍后重试。');
    const innerWidth = WIDTH - PADDING * 2;
    const period = priceBasis === 'monthly' ? '每月' : '首月';
    const domainText = wrapText(context, domain, 180, styles.domain);
    const titleText = wrapText(context, title, innerWidth - 33 - 192, styles.title);
    const headerHeight = Math.max(titleText.height, domainText.height, 24);
    const subtitle = wrapText(
      context,
      `${period}报价 · 按综合单价升序（元 / 亿 Token）`,
      innerWidth,
      styles.subtitle
    );
    const headingY = 17 + headerHeight + 5 + subtitle.height + 18;
    const headingHeight = 25;
    const measuredRows = rows.map((row) => {
      const detail = measureDetail(context, row);
      const model = wrapText(context, row.model, MODEL_WIDTH, {
        ...styles.model,
        color: MODEL_COLORS[row.modelSlug] || styles.model.color,
      });
      const price = flowText(
        context,
        [
          { text: row.unitPrice, style: styles.price },
          { text: '/亿', style: styles.unit, gap: 2 },
        ],
        PRICE_WIDTH,
        23
      );
      const multiple = wrapText(context, `价值 ${row.multiple}`, PRICE_WIDTH, styles.multiple);
      const priceHeight = price.height + multiple.height;
      const height = Math.max(34, detail.height + 8, model.height + 8, priceHeight + 8);
      return { detail, model, price, multiple, priceHeight, height };
    });
    const tableBottom =
      headingY + headingHeight + measuredRows.reduce((height, row) => height + row.height, 0);
    const footerLeft = wrapText(context, `${rows.length} 组报价 · ${date}`, 230, styles.footer);
    const footerY = tableBottom + 12;
    const height = Math.ceil(footerY + footerLeft.height + 12);
    canvas.width = WIDTH * SCALE;
    canvas.height = height * SCALE;
    context.scale(SCALE, SCALE);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, WIDTH, height);
    context.textBaseline = 'top';

    if (logo) context.drawImage(logo, PADDING, 17 + (headerHeight - 24) / 2, 24, 24);
    drawText(context, titleText, PADDING + (logo ? 33 : 0), 17, innerWidth - 225);
    drawText(
      context,
      domainText,
      WIDTH - PADDING - 180,
      17 + (headerHeight - domainText.height) / 2,
      180,
      'right'
    );
    drawText(context, subtitle, PADDING, 17 + headerHeight + 5, innerWidth);
    const heading = (text, width) => wrapText(context, text, width, styles.heading);
    drawText(
      context,
      heading(`平台 / 套餐 · ${period}价 → 月额度`, DETAIL_WIDTH),
      PADDING,
      headingY,
      DETAIL_WIDTH
    );
    drawText(context, heading('模型', MODEL_WIDTH), MODEL_X, headingY, MODEL_WIDTH);
    drawText(context, heading('综合单价', PRICE_WIDTH), PRICE_X, headingY, PRICE_WIDTH, 'right');

    function divider(y, color) {
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(PADDING, y);
      context.lineTo(WIDTH - PADDING, y);
      context.stroke();
    }
    let y = headingY + headingHeight;
    divider(y, '#cbd5e1');
    for (const row of measuredRows) {
      drawDetail(context, row.detail, y + (row.height - row.detail.height) / 2);
      const modelY = y + (row.height - row.model.height) / 2;
      drawText(context, row.model, MODEL_X, modelY, MODEL_WIDTH);
      const priceY = y + (row.height - row.priceHeight) / 2;
      for (const item of row.price.items) {
        // Right-align each price line while keeping the smaller unit next to the amount.
        const lineItems = row.price.items.filter((part) => part.y === item.y);
        const last = lineItems[lineItems.length - 1];
        context.font = font(last.text.style);
        const lineWidth = last.x + context.measureText(last.text.lines[0]).width;
        drawText(
          context,
          item.text,
          PRICE_X + PRICE_WIDTH - lineWidth + item.x,
          priceY + item.y + item.offsetY,
          0
        );
      }
      drawText(context, row.multiple, PRICE_X, priceY + row.price.height, PRICE_WIDTH, 'right');
      y += row.height;
      divider(y, '#e2e8f0');
    }
    divider(tableBottom + 5, '#d1dce4');
    drawText(context, footerLeft, PADDING, footerY, 230);
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('图片生成失败，请稍后重试。'))),
        'image/png'
      );
    });
  }

  root.FeaturedTableExport = { render };
})(globalThis);
