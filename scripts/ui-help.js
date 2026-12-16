(function (root, factory) {
  const api = factory(
    root.CodingPlanUI || (typeof require === 'function' ? require('./ui-core.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CodingPlanHelp = api;
  if (root.document) api.bind(root.document);
})(globalThis, function (UI) {
  'use strict';
  function html(id, label, text, options = {}) {
    const esc = UI.escapeHtml;
    // Rich content must come from a renderer that escapes its own data, not raw source text.
    const rich = typeof options.contentHtml === 'string';
    const buttonClass = options.buttonClass ? ' ' + esc(options.buttonClass) : '';
    const buttonContent =
      options.buttonText == null
        ? `<span aria-hidden="true">${options.icon === 'info' ? 'i' : '?'}</span>`
        : `<span>${esc(options.buttonText)}${options.buttonSuffix == null ? '' : `<span class="ui-help-button-suffix">${esc(options.buttonSuffix)}</span>`}</span>`;
    return `<span class="ui-help${options.icon === 'info' ? ' ui-help--info' : ''}"><button type="button" class="ui-help-button${buttonClass}" popovertarget="${esc(id)}" aria-label="${esc(label)}" aria-expanded="false" aria-controls="${esc(id)}"${rich ? '' : ` aria-describedby="${esc(id)}"`}>${buttonContent}</button><span class="ui-help-content" id="${esc(id)}" popover="auto" role="${rich ? 'dialog' : 'tooltip'}"${rich ? ` aria-label="${esc(label)}"` : ''}>${rich ? `<button type="button" class="ui-help-close" data-ui-help-close aria-label="${esc(options.closeLabel || '关闭变更预告')}">×</button>${options.contentHtml}` : esc(text)}</span></span>`;
  }
  function bind(doc) {
    let active = null,
      pinned = false,
      closeTimer = null;
    const cancelClose = () => {
      clearTimeout(closeTimer);
      closeTimer = null;
    };
    const isHarness = (node) => node?.matches?.('[data-harness-api]');
    const buttonFor = (target) =>
      target?.closest?.(
        '.ui-help-button, [data-harness-api][data-harness-tooltip], [data-harness-api][title]'
      );
    const ensureHarnessTip = () => {
      let tip = doc.getElementById('uiHarnessTooltip');
      if (!tip && doc.body) {
        tip = doc.createElement('span');
        tip.className = 'ui-help-content ui-harness-tooltip';
        tip.id = 'uiHarnessTooltip';
        tip.setAttribute('popover', 'auto');
        tip.setAttribute('role', 'tooltip');
        doc.body.append(tip);
      }
      return tip;
    };
    const content = (button) =>
      isHarness(button)
        ? ensureHarnessTip()
        : doc.getElementById(button.getAttribute('aria-controls'));
    const anchorWrap = (button) => button?.closest?.('.ui-help') || button;
    const place = () => {
      if (!active?.isConnected) {
        active = null;
        return;
      }
      const box = active.getBoundingClientRect(),
        tip = content(active);
      if (!tip) return;
      const scrollTop = tip.scrollTop;
      const view = doc.defaultView.visualViewport;
      const left = view?.offsetLeft || 0,
        top = view?.offsetTop || 0;
      const width = view?.width || doc.documentElement.clientWidth;
      const height = view?.height || doc.documentElement.clientHeight;
      tip.style.maxWidth = `${Math.max(0, width - 24)}px`;
      tip.style.maxHeight = `${Math.max(0, height - 24)}px`;
      const belowSpace = Math.max(0, top + height - 12 - box.bottom - 8);
      const aboveSpace = Math.max(0, box.top - top - 12 - 8);
      const below = tip.getBoundingClientRect().height <= belowSpace || belowSpace >= aboveSpace;
      tip.style.maxHeight = `${below ? belowSpace : aboveSpace}px`;
      const size = tip.getBoundingClientRect();
      tip.style.left = `${Math.max(left + 12, Math.min(box.left, left + width - size.width - 12))}px`;
      tip.style.top = `${Math.max(top + 12, below ? box.bottom + 8 : box.top - size.height - 8)}px`;
      tip.scrollTop = scrollTop;
    };
    const close = () => {
      cancelClose();
      if (active) {
        const tip = content(active);
        if (tip?.hasAttribute('data-ui-help-open')) {
          tip.removeAttribute('data-ui-help-open');
          tip.hidePopover?.();
        }
        if (isHarness(active)) active.removeAttribute('aria-describedby');
        else active.setAttribute('aria-expanded', 'false');
      }
      active = null;
      pinned = false;
    };
    const show = (button) => {
      cancelClose();
      if (active !== button) close();
      const tip = content(button);
      if (!tip) return;
      if (isHarness(button)) {
        const text = button.dataset.harnessTooltip || button.getAttribute('title') || '';
        if (!text) return;
        button.dataset.harnessTooltip = text;
        if (button.hasAttribute('title')) button.removeAttribute('title');
        tip.textContent = text;
        button.setAttribute('aria-describedby', tip.id);
      } else {
        button.setAttribute('aria-expanded', 'true');
      }
      active = button;
      if (!tip.hasAttribute('data-ui-help-open')) {
        if (typeof tip.showPopover === 'function') tip.showPopover();
        else {
          tip.setAttribute('data-ui-help-fallback', '');
          tip.removeAttribute('popover');
        }
        tip.setAttribute('data-ui-help-open', '');
      }
      place();
    };
    doc.addEventListener('pointerover', (event) => {
      if (event.pointerType !== 'mouse') return;
      const b = buttonFor(event.target);
      if (b) show(b);
      else if (active && anchorWrap(active).contains(event.target)) cancelClose();
    });
    doc.addEventListener('pointerout', (event) => {
      if (!active || pinned || event.pointerType !== 'mouse') return;
      const wrap = anchorWrap(active);
      if (
        wrap.contains(event.target) &&
        !wrap.contains(event.relatedTarget) &&
        !wrap.contains(doc.activeElement)
      ) {
        cancelClose();
        closeTimer = setTimeout(close, 150);
      }
    });
    doc.addEventListener('focusin', (event) => {
      const b = buttonFor(event.target);
      if (b) show(b);
    });
    doc.addEventListener('focusout', (event) => {
      if (
        active &&
        !pinned &&
        anchorWrap(active).contains(event.target) &&
        !anchorWrap(active).contains(event.relatedTarget)
      )
        close();
    });
    doc.addEventListener('click', (event) => {
      if (
        event.target.closest('[data-ui-help-close]') &&
        active &&
        content(active)?.contains(event.target)
      ) {
        const button = active;
        button.focus({ preventScroll: true });
        close();
        return;
      }
      const b = buttonFor(event.target);
      if (b) {
        event.preventDefault();
        if (active === b && pinned) close();
        else {
          show(b);
          pinned = true;
        }
      } else if (active && !anchorWrap(active).contains(event.target)) close();
    });
    doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && active) {
        event.preventDefault();
        const button = active;
        if (content(button)?.contains(doc.activeElement)) button.focus({ preventScroll: true });
        close();
      }
    });
    doc.addEventListener('codingplan:close-help', (event) => {
      if (active && event.target === content(active)) close();
    });
    doc.addEventListener(
      'toggle',
      (event) => {
        if (active && event.target === content(active) && event.newState === 'closed') close();
      },
      true
    );
    doc.addEventListener(
      'scroll',
      (event) => {
        // Internal reading does not move the anchor. Remeasuring the available height
        // here would temporarily expand the tip and clamp its scroll position.
        if (active && content(active).contains(event.target)) return;
        place();
      },
      true
    );
    doc.defaultView.addEventListener('resize', place);
    doc.defaultView.visualViewport?.addEventListener('resize', place);
  }
  return { html, bind };
});
