// 弹层共用滚动隔离；只有模态或手机菜单锁背景，不接管开合和焦点。
(() => {
  'use strict';
  const panels = new Map();
  const regionSelector =
    '.filter-picker-menu, #settingsPanel, .ui-help-content, .model-image-input-tooltip, .site-section-nav, #communityDialog';
  let restore = null;
  let touch = null;

  function lockedPanels() {
    return [...panels]
      .filter(
        ([panel, modal]) =>
          panel.isConnected && panel.getClientRects().length && (modal || innerWidth <= 800)
      )
      .map(([panel]) => panel);
  }
  function sync() {
    for (const panel of panels.keys()) if (!panel.isConnected) panels.delete(panel);
    const locked = lockedPanels().length > 0;
    if (locked && !restore) {
      // Lock the root: hiding body overflow creates a new sticky containing block.
      const properties = [[document.documentElement, 'overflow', 'hidden']];
      // Overlay scrollbars (including phones) need no gutter; adding one changes wrapping.
      if (innerWidth > document.documentElement.clientWidth)
        properties.unshift([document.documentElement, 'scrollbar-gutter', 'stable']);
      const saved = properties.map(([node, key]) => [
        node,
        key,
        node.style.getPropertyValue(key),
        node.style.getPropertyPriority(key),
      ]);
      properties.forEach(([node, key, value]) => node.style.setProperty(key, value));
      restore = () =>
        saved.forEach(([node, key, value, priority]) => {
          if (value) node.style.setProperty(key, value, priority);
          else node.style.removeProperty(key);
        });
    } else if (!locked && restore) {
      restore();
      restore = null;
    }
  }
  function setOpen(panel, open, modal = false) {
    if (open) panels.set(panel, modal);
    else panels.delete(panel);
    sync();
  }
  function lock(panel) {
    setOpen(panel, true, true);
    return () => setOpen(panel, false);
  }
  // details 的 toggle 不冒泡，捕获监听也覆盖动态创建的单选/多选菜单。
  document.addEventListener(
    'toggle',
    (event) => {
      if (!event.target.matches('.filter-picker')) return;
      const panel = event.target.querySelector('.filter-picker-menu');
      if (panel) setOpen(panel, event.target.open);
    },
    true
  );
  window.addEventListener('resize', sync);

  function guard(event, dx, dy) {
    const target = event.target;
    const locks = lockedPanels();
    const containing = locks.findLast((panel) => panel.contains(target));
    const region = target.closest(regionSelector) || containing;
    if (locks.length && !containing && !target.closest('.ui-help-content[data-ui-help-open]')) {
      event.preventDefault();
      return;
    }
    if (!region) return;
    const vertical = Math.abs(dy) >= Math.abs(dx);
    const delta = vertical ? dy : dx;
    // 横向拖动范围滑块仍交给浏览器。
    if (!delta || (!vertical && target.closest('input[type="range"]'))) return;
    for (let node = target; node && region.contains(node); node = node.parentElement) {
      const style = getComputedStyle(node);
      const overflow = vertical ? style.overflowY : style.overflowX;
      const size = vertical
        ? node.scrollHeight - node.clientHeight
        : node.scrollWidth - node.clientWidth;
      const position = vertical ? node.scrollTop : node.scrollLeft;
      if (
        /(auto|scroll)/.test(overflow) &&
        size > 1 &&
        (delta < 0 ? position > 0 : position < size - 1)
      )
        return;
      if (node === region) break;
    }
    event.preventDefault();
  }
  document.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey) guard(event, event.deltaX, event.deltaY);
    },
    { passive: false }
  );
  document.addEventListener(
    'touchstart',
    (event) => {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!touch || event.touches.length !== 1) return;
      const next = event.touches[0];
      guard(event, touch.clientX - next.clientX, touch.clientY - next.clientY);
      touch = next;
    },
    { passive: false }
  );
  window.CodingPlanScroll = { setOpen, lock };
})();
