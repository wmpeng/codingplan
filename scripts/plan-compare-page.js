(function (root) {
  'use strict';
  function boot() {
    const host = document.getElementById('planComparePage');
    if (!host || !root.PlanCompare) return;
    const content = host.querySelector('#planCompareContent');
    const picker = document.getElementById('planComparePicker');
    const toast = document.getElementById('planCompareToast');
    const ghost = document.getElementById('planCompareDragGhost');
    const status = document.getElementById('planCompareSortStatus');
    const UI = root.CodingPlanUI;
    root.CodingPlanToolPage.load()
      .then(({ context, config }) => {
        const allPlans = root.EntityData.buildPlanCatalog(context).filter(
          (plan) => plan.billingMode === 'subscription'
        );
        const byId = new Map(allPlans.map((plan) => [plan.slug, plan]));
        const clean = (ids) => root.PlanCompare.cleanIds(ids, allPlans);
        // Only the first visit imports pins; this page never changes the directory's pins.
        let initialIds = [];
        if (!new URLSearchParams(location.search).has('plans')) {
          try {
            initialIds = root.PlanDirectory.readPins(root.localStorage, allPlans);
          } catch (_) {}
        }
        const readIds = () => {
          const params = new URLSearchParams(location.search);
          return params.has('plans') ? clean(params.get('plans').split(',')) : clean(initialIds);
        };
        function getModelFocus() {
          const params = new URLSearchParams(location.search);
          const requested = (params.get('model') || params.get('models') || '').split(',');
          const modelSlugs = [
            ...new Set(requested.filter((slug) => context.modelBySlug.has(slug))),
          ];
          return { modelSlugs, modelMatch: params.get('match') };
        }
        let differencesOnly = false;
        let ids = readIds(),
          x = 0,
          draft = [],
          undo = null,
          releasePicker = null;
        let layoutObserver,
          drag = null,
          dragFrame = 0;
        let currentLayout = () => {},
          setHorizontal = () => {};
        const expanded = new Map();
        const trackedActions = new Set();
        const modelTags = UI.observeModelTagRows(content);
        const expandedModels = new Set();
        root.PlatformDetail?.init({
          getPlans: () => allPlans,
          getModelFocus,
          getEntityContext: () => context,
          getConfig: () => config,
        });
        root.PlatformDetail?.bindLinks(host, context);
        const announce = (message) => {
          status.textContent = message;
        };
        function syncUrl(push) {
          const url = new URL(location.href);
          url.searchParams.set('plans', ids.join(','));
          if (url.href !== location.href)
            history[push ? 'pushState' : 'replaceState'](null, '', url);
        }
        function capturePosition() {
          const dock = content.querySelector('.pc-dock');
          const edge = dock?.getBoundingClientRect().bottom ?? 0;
          const row = [...content.querySelectorAll('.pc-body-scroll tbody tr[id]')].find(
            (node) => node.getBoundingClientRect().bottom > edge + 1
          );
          return { id: row?.id, top: row?.getBoundingClientRect().top, y: scrollY };
        }
        function render(anchor) {
          endDrag(false);
          layoutObserver?.disconnect();
          currentLayout = () => {};
          setHorizontal = () => {};
          content
            .querySelectorAll('details[data-detail]')
            .forEach((node) => expanded.set(node.dataset.detail, node.open));
          content.querySelectorAll('#pc-row-models td').forEach((cell) => {
            const button = cell.querySelector('[data-toggle-models]');
            const plan = cell.getAttribute('headers').split(' ')[0];
            if (button?.getAttribute('aria-expanded') === 'true') expandedModels.add(plan);
            else expandedModels.delete(plan);
          });
          content.innerHTML = root.PlanCompare.render(
            ids.map((id) => byId.get(id)),
            context,
            {
              differencesOnly,
              modelSlugs: getModelFocus().modelSlugs,
              tokenUnit: root.CodingPlanDisplaySettings?.getTokenUnit() || 'yi',
              priceBasis: root.EntityData.displayPriceBasis(),
              usdToCnyRate: config.usdToCnyRate,
            }
          );
          content.querySelectorAll('details[data-detail]').forEach((node) => {
            node.open = expanded.get(node.dataset.detail) || false;
          });
          content.querySelectorAll('#pc-row-models td').forEach((cell) => {
            const button = cell.querySelector('[data-toggle-models]');
            if (button && expandedModels.has(cell.getAttribute('headers').split(' ')[0]))
              UI.setModelsExpanded(button, true);
          });
          host.querySelector('[data-compare-count]').textContent = `${ids.length} 个套餐`;
          content.setAttribute('aria-busy', 'false');
          host.dataset.mounted = '1';
          setupScrolling();
          modelTags.refresh();
          for (const action of ids.length >= 2 ? ['open', 'use'] : ['open']) {
            if (trackedActions.has(action)) continue;
            trackedActions.add(action);
            root.CodingPlanAnalytics?.track('plan_compare', { action, plan_count: ids.length });
          }
          if (anchor) {
            const row = anchor.id && document.getElementById(anchor.id);
            if (row) root.scrollBy(0, row.getBoundingClientRect().top - anchor.top);
            else root.scrollTo(0, anchor.y);
          }
        }
        function update(next, anchor = capturePosition()) {
          ids = clean(next);
          render(anchor);
          syncUrl(true);
        }
        function setupScrolling() {
          const board = content.querySelector('.pc-board');
          if (!board) return;
          const head = board.querySelector('.pc-head-scroll');
          const body = board.querySelector('.pc-body-scroll');
          const dock = board.querySelector('.pc-dock');
          const header = document.querySelector('body > .site-header');
          const syncedOffsets = new WeakMap();
          function writeOffset(node, value) {
            if (node.scrollLeft === value) return;
            node.scrollLeft = value;
            syncedOffsets.set(node, node.scrollLeft);
          }
          function sync(from, to) {
            const expected = syncedOffsets.get(from);
            syncedOffsets.delete(from);
            if (from.scrollLeft === expected) return;
            x = from.scrollLeft;
            writeOffset(to, x);
          }
          setHorizontal = (value) => {
            writeOffset(head, value);
            x = head.scrollLeft;
            writeOffset(body, x);
          };
          head.addEventListener('scroll', () => sync(head, body), { passive: true });
          body.addEventListener('scroll', () => sync(body, head), { passive: true });
          function layout() {
            const width = body.clientWidth;
            const label = parseFloat(getComputedStyle(board).getPropertyValue('--pc-label-width'));
            // A narrow viewport always has room for one complete plan beside the fixed labels.
            const desktopMinimum = board.classList.contains('pc-diff-on') ? 260 : 450;
            const minimum = innerWidth <= 800 ? Math.max(232, width - label) : desktopMinimum;
            const planWidth = Math.max(minimum, (width - label) / ids.length);
            board.classList.toggle('pc-compact-metrics', planWidth < 430);
            board.style.setProperty('--pc-plan-width', `${planWidth}px`);
            board.style.setProperty('--pc-table-width', `${label + ids.length * planWidth}px`);
            board.style.setProperty('--pc-view-width', `${width}px`);
            const offset = header?.getBoundingClientRect().height || 0;
            board.style.setProperty('--pc-header-offset', `${offset}px`);
            board.style.setProperty('--pc-dock-height', `${dock.offsetHeight}px`);
            board.classList.toggle(
              'pc-short-viewport',
              innerHeight - offset - dock.offsetHeight < 120
            );
            setHorizontal(x);
          }
          layout();
          layoutObserver = new ResizeObserver(layout);
          for (const node of [board, dock, header]) if (node) layoutObserver.observe(node);
          currentLayout = layout;
        }
        root.addEventListener('resize', () => currentLayout());
        function pickerChoices() {
          picker.querySelector('[data-compare-choices]').innerHTML = root.PlanCompare.pickerRows(
            allPlans,
            draft,
            picker.querySelector('[data-compare-search]').value
          );
          picker.querySelector('[data-compare-picked]').textContent = `已选 ${draft.length} 个`;
        }
        function closePicker(restoreFocus = true) {
          picker.hidden = true;
          releasePicker?.(restoreFocus);
          releasePicker = null;
        }
        function openPicker(trigger) {
          draft = [...ids];
          picker.querySelector('[data-compare-search]').value = '';
          pickerChoices();
          picker.hidden = false;
          releasePicker = root.CodingPlanDialogs.activate(picker, {
            trigger,
            initialFocus: picker.querySelector('[data-compare-search]'),
            onClose: closePicker,
          });
        }
        picker.querySelector('[data-compare-search]').addEventListener('input', pickerChoices);
        picker.querySelector('[data-compare-choices]').addEventListener('change', (event) => {
          const input = event.target.closest('[data-pick]');
          if (!input) return;
          const id = input.dataset.pick;
          draft = input.checked ? clean([...draft, id]) : draft.filter((item) => item !== id);
          picker.querySelector('[data-compare-picked]').textContent = `已选 ${draft.length} 个`;
        });
        picker.addEventListener('click', (event) => {
          if (event.target === picker || event.target.closest('[data-compare-cancel]'))
            closePicker();
          if (event.target.closest('[data-compare-apply]')) {
            const anchor = capturePosition();
            closePicker(false);
            update(draft, anchor);
            content.querySelector('[data-add]')?.focus({ preventScroll: true });
          }
        });
        function showUndo(plan) {
          toast.innerHTML = `<span>已移除 ${UI.escapeHtml(plan.platformName + ' ' + plan.name)}</span><button type="button" class="tool-button" data-undo>撤销</button><button type="button" class="ui-icon-button pc-toast-close" data-dismiss aria-label="关闭提示">×</button>`;
          toast.hidden = false;
        }
        content.addEventListener('change', (event) => {
          if (!event.target.matches('[data-differences-only]')) return;
          differencesOnly = event.target.checked;
          render(capturePosition());
          content.querySelector('[data-differences-only]').focus({ preventScroll: true });
          announce(
            differencesOnly ? content.querySelector('.pc-position').textContent : '显示全部对比项'
          );
          root.CodingPlanAnalytics?.track('plan_compare', {
            action: differencesOnly ? 'diff_on' : 'diff_off',
            plan_count: ids.length,
          });
        });
        content.addEventListener('click', (event) => {
          if (UI.toggleModels(event)) return;
          const button = event.target.closest('button,a');
          if (!button) return;
          if (button.hasAttribute('data-add')) openPicker(button);
          if (button.hasAttribute('data-remove')) {
            const id = button.dataset.remove;
            undo = { id, index: ids.indexOf(id) };
            update(ids.filter((item) => item !== id));
            showUndo(byId.get(id));
            const controls = content.querySelectorAll('[data-remove]');
            (
              controls[Math.min(undo.index, controls.length - 1)] ||
              content.querySelector('[data-add]')
            )?.focus({ preventScroll: true });
          }
          if (button.hasAttribute('data-jump')) {
            event.preventDefault();
            const target = document.getElementById(button.dataset.jump);
            const board = content.querySelector('.pc-board');
            if (target && board) {
              const offset = parseFloat(
                getComputedStyle(board).getPropertyValue('--pc-header-offset')
              );
              const dockHeight = board.classList.contains('pc-short-viewport')
                ? 0
                : board.querySelector('.pc-dock').offsetHeight;
              root.scrollTo(
                0,
                scrollY + target.getBoundingClientRect().top - offset - dockHeight - 10
              );
            }
          }
        });
        toast.addEventListener('click', (event) => {
          if (event.target.closest('[data-undo]') && undo) {
            const restored = undo.id;
            if (!ids.includes(restored)) {
              const next = [...ids];
              next.splice(Math.min(undo.index, next.length), 0, restored);
              update(next);
            }
            undo = null;
            toast.hidden = true;
            content
              .querySelector(`[data-remove="${CSS.escape(restored)}"]`)
              ?.focus({ preventScroll: true });
          }
          if (event.target.closest('[data-dismiss]')) toast.hidden = true;
        });
        function moveColumn(id, target) {
          const from = ids.indexOf(id),
            to = Math.max(0, Math.min(ids.length - 1, target));
          if (from < 0 || from === to) return;
          const next = [...ids];
          next.splice(from, 1);
          next.splice(to, 0, id);
          update(next);
          const handle = content.querySelector(`[data-drag="${CSS.escape(id)}"]`);
          handle?.focus({ preventScroll: true });
          const scroller = content.querySelector('.pc-head-scroll');
          const column = handle.closest('[data-plan-head]').getBoundingClientRect();
          const fixedEdge = scroller.querySelector('.pc-field').getBoundingClientRect().right;
          const rightEdge = scroller.getBoundingClientRect().right;
          if (column.left < fixedEdge) setHorizontal(scroller.scrollLeft + column.left - fixedEdge);
          else if (column.right > rightEdge)
            setHorizontal(scroller.scrollLeft + column.right - rightEdge);
          announce(`${byId.get(id).name} 已移到第 ${to + 1} 列`);
        }
        function dropTarget() {
          if (!drag?.active) return;
          const scroller = content.querySelector('.pc-head-scroll');
          const frame = scroller.getBoundingClientRect();
          const field = scroller.querySelector('.pc-field').getBoundingClientRect();
          const pointer = Math.max(field.right + 1, Math.min(drag.x, frame.right - 1));
          const heads = [...scroller.querySelectorAll('[data-plan-head]')];
          let slot = 0;
          for (const head of heads) {
            const rect = head.getBoundingClientRect();
            if (pointer > rect.left + rect.width / 2) slot++;
            head.classList.remove('pc-drop-before', 'pc-drop-after');
          }
          drag.target = Math.max(0, Math.min(heads.length - 1, slot - (slot > drag.from ? 1 : 0)));
          if (drag.target !== drag.from)
            heads[drag.target].classList.add(
              drag.target < drag.from ? 'pc-drop-before' : 'pc-drop-after'
            );
          ghost.style.left = `${Math.max(8, Math.min(innerWidth - ghost.offsetWidth - 8, drag.x + 12))}px`;
          ghost.style.top = `${Math.max(8, Math.min(innerHeight - ghost.offsetHeight - 8, drag.y + 14))}px`;
        }
        function dragTick() {
          if (!drag?.active) return;
          const scroller = content.querySelector('.pc-head-scroll');
          const frame = scroller.getBoundingClientRect();
          const left = scroller.querySelector('.pc-field').getBoundingClientRect().right;
          const speed =
            drag.x > frame.right - 40
              ? Math.min(16, (drag.x - frame.right + 40) / 2)
              : drag.x < left + 40
                ? -Math.min(16, (left + 40 - drag.x) / 2)
                : 0;
          if (speed) setHorizontal(scroller.scrollLeft + speed);
          dropTarget();
          dragFrame = requestAnimationFrame(dragTick);
        }
        function endDrag(commit) {
          if (!drag) return;
          const previous = drag;
          drag = null;
          cancelAnimationFrame(dragFrame);
          content
            .querySelectorAll('.pc-drag-source,.pc-drop-before,.pc-drop-after')
            .forEach((node) =>
              node.classList.remove('pc-drag-source', 'pc-drop-before', 'pc-drop-after')
            );
          host.classList.remove('pc-sorting');
          ghost.hidden = true;
          if (previous.handle.hasPointerCapture(previous.pointerId))
            previous.handle.releasePointerCapture(previous.pointerId);
          if (commit && previous.active) moveColumn(previous.id, previous.target);
          else if (previous.active) announce('已取消移动');
        }
        content.addEventListener('pointerdown', (event) => {
          const handle = event.target.closest('[data-drag]');
          if (!handle || drag || event.isPrimary === false || event.button !== 0 || ids.length < 2)
            return;
          const from = ids.indexOf(handle.dataset.drag);
          drag = {
            id: handle.dataset.drag,
            from,
            target: from,
            startX: event.clientX,
            startY: event.clientY,
            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId,
            handle,
            active: false,
          };
          handle.setPointerCapture(event.pointerId);
        });
        content.addEventListener('pointermove', (event) => {
          if (!drag || event.pointerId !== drag.pointerId) return;
          drag.x = event.clientX;
          drag.y = event.clientY;
          if (!drag.active && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 6) {
            drag.active = true;
            host.classList.add('pc-sorting');
            drag.handle.closest('[data-plan-head]').classList.add('pc-drag-source');
            ghost.textContent = byId.get(drag.id).name;
            ghost.hidden = false;
            dragTick();
          }
          if (drag.active) {
            event.preventDefault();
            dropTarget();
          }
        });
        content.addEventListener('pointerup', (event) => {
          if (event.pointerId === drag?.pointerId) endDrag(true);
        });
        content.addEventListener('pointercancel', () => endDrag(false));
        content.addEventListener('lostpointercapture', () => endDrag(false));
        content.addEventListener('keydown', (event) => {
          const handle = event.target.closest('[data-drag]');
          if (!handle || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
          event.preventDefault();
          const index = ids.indexOf(handle.dataset.drag);
          moveColumn(
            handle.dataset.drag,
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? ids.length - 1
                : index + (event.key === 'ArrowLeft' ? -1 : 1)
          );
        });
        root.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && drag) {
            event.preventDefault();
            endDrag(false);
          }
        });
        root.addEventListener('blur', () => endDrag(false));
        root.addEventListener('popstate', () => {
          if (releasePicker) closePicker(false);
          ids = readIds();
          undo = null;
          toast.hidden = true;
          render(capturePosition());
        });
        for (const event of ['codingplan:token-unit-changed', 'codingplan:price-basis-changed'])
          root.addEventListener(event, () => {
            render(capturePosition());
            if (releasePicker) pickerChoices();
          });
        syncUrl(false);
        render();
      })
      .catch((error) => root.CodingPlanToolPage.error(content, error));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(globalThis);
