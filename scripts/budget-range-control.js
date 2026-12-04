(function (root) {
  'use strict';
  const Range = root.CodingPlanFilterControls.range;
  const numericMax = (Range.knots.budget.length - 1) * 100;
  const sliderMax = numericMax + 100;
  const billingModes = { all: 'all', subscription: 'subscription', api: 'payg' };

  function mount(picker, { getState, onChange, subscriptionOnly = false }) {
    const control = picker.querySelector('.budget-range-control');
    const track = control.querySelector('.budget-range-slider');
    const inputs = {},
      handles = {};
    for (const bound of ['min', 'max']) {
      inputs[bound] = control.querySelector(`[data-budget-part="${bound}"]`);
      handles[bound] = control.querySelector(`[data-budget-handle="${bound}"]`);
    }
    let draft = null;
    let lastBound = 'max';
    let dragging = null;
    let pointerOffset = 0;
    let forceInputsNext = false;
    function range() {
      return draft || getState().budgetCny || { min: null, max: null };
    }
    function position(value, bound) {
      if (value != null) return Range.position('budget', value);
      return bound === 'max' ? sliderMax : 0;
    }
    function amount(pos, bound) {
      if (bound === 'max' && pos > numericMax) return null;
      return Range.value('budget', Math.max(0, Math.min(numericMax, pos)));
    }
    function clampValue(bound, value, current) {
      if (value == null) return null;
      if (bound === 'min' && current.max != null) return Math.min(value, current.max);
      if (bound === 'max' && current.min != null) return Math.max(value, current.min);
      return value;
    }
    function change(bound, value, fromInput = false, source = 'manual') {
      const current = range();
      const next = { ...current, [bound]: fromInput ? value : clampValue(bound, value, current) };
      lastBound = bound;
      if (next.min != null && next.max != null && next.min > next.max) {
        if (fromInput) {
          draft = next;
          sync();
        }
        return;
      }
      draft = null;
      onChange({ budgetCny: next.min == null && next.max == null ? null : next }, source);
    }
    function resetDraft() {
      draft = null;
      forceInputsNext = true;
    }
    function priceSummary(budget) {
      if (!budget) return '不限';
      if (budget.min == null) return `≤¥${budget.max}`;
      if (budget.max == null) return `≥¥${budget.min}`;
      if (budget.min === budget.max) return `¥${budget.min}`;
      return `¥${budget.min}–${budget.max}`;
    }
    function syncClearButton() {
      control.querySelector('[data-budget-clear]').disabled = !Object.values(inputs).some(
        (input) => input.value !== '' || input.validity.badInput
      );
    }
    function sync(forceInputs = forceInputsNext) {
      forceInputsNext = false;
      const state = getState(),
        current = range();
      const error = control.querySelector('.budget-range-error');
      error.hidden = !draft;
      error.textContent = draft ? '最低价不能高于最高价' : '';
      const low = (position(current.min, 'min') / sliderMax) * 100;
      const high = (position(current.max, 'max') / sliderMax) * 100;
      const overlap = Math.abs(low - high) < 2;
      for (const bound of ['min', 'max']) {
        const value = current[bound] ?? null;
        if (
          forceInputs ||
          document.activeElement !== inputs[bound] ||
          Number(inputs[bound].value) !== value
        )
          inputs[bound].value = value ?? '';
        inputs[bound].setAttribute('aria-invalid', String(!!draft));
        handles[bound].style.left = `${bound === 'min' ? low : high}%`;
        let offset = '-50%';
        if (overlap) offset = bound === 'min' ? '-90%' : '-10%';
        handles[bound].style.transform = `translateX(${offset})`;
        handles[bound].classList.toggle('is-last-handle', lastBound === bound);
        handles[bound].setAttribute('aria-valuenow', String(position(value, bound)));
        handles[bound].setAttribute(
          'aria-valuetext',
          value == null ? `${bound === 'min' ? '最低' : '最高'}价不限` : `${value} 元`
        );
      }
      syncClearButton();
      const fill = control.querySelector('.budget-range-fill');
      fill.style.left = `${low}%`;
      fill.style.width = `${Math.max(0, high - low)}%`;
      control
        .querySelectorAll('[data-budget-billing]')
        .forEach((button) =>
          button.setAttribute(
            'aria-pressed',
            String(billingModes[button.dataset.budgetBilling] === state.billingMode)
          )
        );
      control
        .querySelectorAll('[data-budget-knot]')
        .forEach((button) =>
          button.setAttribute(
            'aria-pressed',
            String(
              button.dataset.budgetKnot === 'unlimited'
                ? current.max == null
                : current[lastBound] === Number(button.dataset.budgetKnot)
            )
          )
        );
      const budget = state.budgetCny;
      const price = priceSummary(budget);
      const billingLabels = { payg: '仅按量', subscription: '仅订阅' };
      const billing = subscriptionOnly ? '' : billingLabels[state.billingMode] || '';
      let summary = price;
      if (billing) summary = billing + (budget ? ` · ${price}` : '');
      picker.querySelector('[data-budget-label]').textContent = summary;
      picker.querySelector('summary').setAttribute('aria-label', `月价格：${summary}`);
    }
    control.addEventListener('input', (event) => {
      const input = event.target.closest('[data-budget-part]');
      if (!input) return;
      if (input.validity.badInput) {
        syncClearButton();
        return;
      }
      const value = input.value === '' ? null : Math.max(0, Number(input.value));
      if (value == null || Number.isFinite(value)) change(input.dataset.budgetPart, value, true);
    });
    control.addEventListener('focusout', (event) => {
      const input = event.target.closest('[data-budget-part]');
      if (input) {
        input.value = range()[input.dataset.budgetPart] ?? '';
        syncClearButton();
      }
    });
    control.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-budget-clear')) {
        draft = null;
        onChange({ budgetCny: null }, 'manual');
      } else if (button.dataset.budgetBilling) {
        onChange({ billingMode: billingModes[button.dataset.budgetBilling] }, 'manual');
      } else if (button.hasAttribute('data-budget-knot')) {
        draft = null;
        const unlimited = button.dataset.budgetKnot === 'unlimited';
        const bound = unlimited ? 'max' : lastBound;
        const value = unlimited ? null : Number(button.dataset.budgetKnot);
        change(bound, value);
      }
    });
    function pointerPosition(event) {
      const rect = track.getBoundingClientRect();
      return Math.max(
        0,
        Math.min(sliderMax, ((event.clientX - rect.left) / rect.width) * sliderMax - pointerOffset)
      );
    }
    function slide(event) {
      if (!dragging) return;
      change(dragging, amount(pointerPosition(event), dragging), false, 'range');
    }
    track.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      draft = null;
      pointerOffset = 0;
      const handle = event.target.closest('[data-budget-handle]');
      const current = range(),
        pos = pointerPosition(event);
      if (handle) {
        dragging = handle.dataset.budgetHandle;
        pointerOffset = pos - position(current[dragging], dragging);
      } else {
        const min = position(current.min, 'min'),
          max = position(current.max, 'max');
        const minDistance = Math.abs(pos - min),
          maxDistance = Math.abs(pos - max);
        if (minDistance === maxDistance) dragging = lastBound === 'min' ? 'max' : 'min';
        else dragging = minDistance < maxDistance ? 'min' : 'max';
      }
      lastBound = dragging;
      handles[dragging].focus({ preventScroll: true });
      track.setPointerCapture(event.pointerId);
      if (!handle) slide(event);
      sync();
    });
    track.addEventListener('pointermove', slide);
    track.addEventListener('pointerup', () => {
      dragging = null;
    });
    track.addEventListener('pointercancel', () => {
      dragging = null;
    });
    track.addEventListener('keydown', (event) => {
      const handle = event.target.closest('[data-budget-handle]');
      if (
        !handle ||
        ![
          'ArrowLeft',
          'ArrowDown',
          'ArrowRight',
          'ArrowUp',
          'PageUp',
          'PageDown',
          'Home',
          'End',
        ].includes(event.key)
      )
        return;
      event.preventDefault();
      draft = null;
      const bound = handle.dataset.budgetHandle,
        current = range();
      let pos = position(current[bound], bound);
      if (event.key === 'Home') pos = 0;
      else if (event.key === 'End') pos = bound === 'max' ? sliderMax : numericMax;
      else {
        const direction = ['ArrowLeft', 'ArrowDown', 'PageDown'].includes(event.key) ? -1 : 1;
        pos += direction * (event.key.startsWith('Page') ? 100 : 10);
        if (direction < 0 && pos > numericMax) pos = numericMax;
      }
      change(bound, amount(pos, bound));
    });
    return { sync, resetDraft };
  }
  root.CodingPlanBudgetRange = { mount };
})(globalThis);
