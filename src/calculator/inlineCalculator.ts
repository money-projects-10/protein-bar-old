import {
  ACTIVITY_OPTIONS,
  DIET_OPTIONS,
  GOAL_OPTIONS,
  MUNCHI_CONFIG,
  type ActivityLevel,
  type DietPreference,
  type ProteinGoal,
  type UnitSystem,
} from '../config/proteinConfig.ts';
import {
  calculateProteinPlan,
  clampWeight,
  kgToLb,
  lbToKg,
  parseCalculatorParams,
  serializeCalculatorParams,
  type ProteinCalculatorInput,
  type UtmParams,
} from '../lib/proteinCalculator.ts';

declare global {
  interface Window {
    __munchiBridge?: {
      applyPackAndScroll?: (indices: number[]) => void;
      [key: string]: unknown;
    };
  }
}

const SLOT_COLORS = ['#b79474', '#94bdb4', '#ab9ac4', '#d1ad6c'];
const GMAIL_REGEX = /^[^\s@]+@gmail\.com$/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function initInlineProteinCalculator(): void {
  const section = document.getElementById('protein');
  if (!section) return;

  const gateForm = document.getElementById('protGateForm') as HTMLFormElement | null;
  const gateInput = document.getElementById('protGateEmail') as HTMLInputElement | null;
  const gateError = document.getElementById('protGateErr') as HTMLElement | null;
  const gateView = document.getElementById('protGateView') as HTMLElement | null;
  const calcWrap = document.getElementById('protCalcWrap') as HTMLElement | null;
  const previewCard = document.getElementById('protPreviewCard') as HTMLElement | null;

  if (!gateForm || !gateInput || !gateError || !gateView || !calcWrap) return;

  const parsed = parseCalculatorParams(window.location.search);
  let input: ProteinCalculatorInput = { ...parsed.input };
  const utms: UtmParams = { ...parsed.utms };

  let unlocked = false;
  let mobileStep = 0; // 0: weight, 1: activity, 2: goal & diet, 3: results
  let displayedTarget = calculateProteinPlan(input).targetGrams;
  let animRaf = 0;
  let copiedShare = false;

  const showGateError = (msg: string) => {
    gateError.textContent = msg;
    gateError.hidden = false;
    gateInput.setAttribute('aria-invalid', 'true');
  };

  const clearGateError = () => {
    gateError.textContent = '';
    gateError.hidden = true;
    gateInput.removeAttribute('aria-invalid');
  };

  const animateTarget = (nextTarget: number, targetEl: HTMLElement | null) => {
    if (!targetEl) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (animRaf) cancelAnimationFrame(animRaf);
    if (prefersReduced || displayedTarget === nextTarget) {
      displayedTarget = nextTarget;
      targetEl.textContent = `About ${nextTarget}g`;
      return;
    }

    const from = displayedTarget;
    const start = performance.now();
    const dur = 280;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(from + (nextTarget - from) * eased);
      displayedTarget = val;
      targetEl.textContent = `About ${val}g`;
      if (t < 1) {
        animRaf = requestAnimationFrame(step);
      } else {
        displayedTarget = nextTarget;
      }
    };
    animRaf = requestAnimationFrame(step);
  };

  const syncShareUrl = () => {
    if (!unlocked) return;
    const qs = serializeCalculatorParams(input, utms);
    const nextUrl = `${window.location.pathname}?${qs}#protein`;
    window.history.replaceState(null, '', nextUrl);
  };

  const renderCalculator = () => {
    const plan = calculateProteinPlan(input);
    const bounds = MUNCHI_CONFIG.weightBounds[input.units];
    const clampedW = clampWeight(input.weight, input.units);
    const packIndices = plan.suggestedPack.map((f) => f.index);
    const resultsVisibleMobile = mobileStep === 3;
    const stepNames = ['Weight', 'Activity', 'Goal & diet', 'Daily plan'];

    calcWrap.innerHTML = `
      <div class="prot-calc-head">
        <p class="prot-eyebrow">Daily protein calculator</p>
        <h2 class="prot-head disp">YOUR DAILY PROTEIN TARGET</h2>
      </div>

      <div class="prot-mob-steps" aria-label="Calculator steps">
        <div class="prot-mob-meta">
          <span>Step ${mobileStep + 1} of 4 · ${stepNames[mobileStep]}</span>
          ${
            mobileStep < 3
              ? '<button type="button" class="prot-skip-step" data-action="step" data-step="3">See plan</button>'
              : ''
          }
        </div>
        <div class="prot-mob-bars" role="tablist">
          ${[0, 1, 2, 3]
            .map(
              (s) => `
              <button
                type="button"
                role="tab"
                aria-selected="${mobileStep === s}"
                aria-label="Go to step ${s + 1}"
                class="prot-mob-bar ${s <= mobileStep ? 'on' : ''}"
                data-action="step"
                data-step="${s}"
              ></button>
            `
            )
            .join('')}
        </div>
      </div>

      <div class="prot-calc-grid">
        <!-- Left column: Compact soft controls -->
        <div class="prot-controls ${resultsVisibleMobile ? 'mob-hide' : ''}">
          <!-- Body weight -->
          <div class="prot-block ${mobileStep === 0 ? '' : 'mob-hide'}">
            <div class="prot-block-top">
              <h3 class="prot-block-title">Body weight</h3>
              <div class="prot-unit-toggle" role="group" aria-label="Weight units">
                ${(['lb', 'kg'] as const)
                  .map(
                    (u) => `
                  <button
                    type="button"
                    data-action="units"
                    data-units="${u}"
                    aria-pressed="${input.units === u}"
                    class="prot-unit-btn ${input.units === u ? 'active' : ''}"
                  >${u}</button>
                `
                  )
                  .join('')}
              </div>
            </div>

            <div class="prot-weight-row">
              <div class="prot-slider-col">
                <input
                  id="protWeightRange"
                  type="range"
                  aria-label="Body weight slider"
                  min="${bounds.min}"
                  max="${bounds.max}"
                  step="${bounds.step}"
                  value="${clampedW}"
                  class="prot-range"
                />
                <div class="prot-range-ends">
                  <span>${bounds.min} ${input.units}</span>
                  <span>${bounds.max} ${input.units}</span>
                </div>
              </div>
              <div class="prot-num-box">
                <label class="sr-only" for="protWeightNumber">Weight in ${input.units}</label>
                <input
                  id="protWeightNumber"
                  type="number"
                  inputmode="decimal"
                  min="${bounds.min}"
                  max="${bounds.max}"
                  step="${bounds.step}"
                  value="${input.weight}"
                />
                <span>${input.units}</span>
              </div>
            </div>
          </div>

          <!-- Activity level -->
          <div class="prot-block prot-sep ${mobileStep === 1 ? '' : 'mob-hide'}">
            <h3 class="prot-block-title">Activity level</h3>
            <div class="prot-opt-grid">
              ${ACTIVITY_OPTIONS.map((opt) => {
                const active = input.activity === opt.id;
                return `
                  <button
                    type="button"
                    data-action="activity"
                    data-val="${opt.id}"
                    aria-pressed="${active}"
                    class="prot-opt ${active ? 'active' : ''}"
                  >
                    <span class="prot-opt-lbl">${escapeHtml(opt.label)}</span>
                    <span class="prot-opt-det">${escapeHtml(opt.detail)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Goal + Diet -->
          <div class="prot-block prot-sep ${mobileStep === 2 ? '' : 'mob-hide'}">
            <h3 class="prot-block-title">Goal</h3>
            <div class="prot-opt-grid">
              ${GOAL_OPTIONS.map((opt) => {
                const active = input.goal === opt.id;
                return `
                  <button
                    type="button"
                    data-action="goal"
                    data-val="${opt.id}"
                    aria-pressed="${active}"
                    class="prot-opt ${active ? 'active' : ''}"
                  >
                    <span class="prot-opt-lbl">${escapeHtml(opt.label)}</span>
                    <span class="prot-opt-det">${escapeHtml(opt.detail)}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="prot-diet-wrap">
              <h3 class="prot-block-title">Diet <small>(optional)</small></h3>
              <div class="prot-diet-seg" role="group" aria-label="Diet preference">
                ${DIET_OPTIONS.map((opt) => {
                  const active = input.diet === opt.id;
                  return `
                    <button
                      type="button"
                      data-action="diet"
                      data-val="${opt.id}"
                      aria-pressed="${active}"
                      class="prot-diet-btn ${active ? 'active' : ''}"
                    >${escapeHtml(opt.label)}</button>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <div class="prot-mob-nav">
            <button
              type="button"
              class="prot-mob-back"
              data-action="step"
              data-step="${Math.max(0, mobileStep - 1)}"
              ${mobileStep === 0 ? 'disabled' : ''}
            >Back</button>
            <button
              type="button"
              class="prot-mob-next"
              data-action="step"
              data-step="${Math.min(3, mobileStep + 1)}"
            >${mobileStep === 2 ? 'See my target' : 'Next'}</button>
          </div>
        </div>

        <!-- Right column: Compact soft results surface -->
        <div class="prot-results-col ${resultsVisibleMobile ? '' : 'mob-hide'}">
          ${
            resultsVisibleMobile
              ? '<button type="button" class="prot-mob-edit" data-action="step" data-step="0">← Adjust weight or goal</button>'
              : ''
          }

          <div class="prot-soft-surface">
            <div class="prot-res-top">
              <div>
                <div class="prot-res-kicker">Suggested daily target</div>
                <p id="protTargetVal" class="prot-target" aria-live="polite">About ${displayedTarget}g</p>
                <p class="prot-range-copy">
                  ${plan.minGrams}–${plan.maxGrams} g/day · ~${plan.perMealMinGrams}–${plan.perMealMaxGrams} g/meal
                </p>
              </div>
              <button type="button" class="prot-share-btn" data-action="share">
                ${copiedShare ? 'Copied' : 'Share'}
              </button>
            </div>

            <div class="prot-res-section">
              <div class="prot-day-head">
                <strong>Sample day</strong>
                <span>1 Munchi bar covers ~${plan.munchiBarPercent}%</span>
              </div>
              <div class="prot-bar-soft" aria-hidden="true">
                ${plan.sampleDay
                  .map(
                    (slot, idx) =>
                      `<span style="width:${(slot.grams / plan.targetGrams) * 100}%;background:${SLOT_COLORS[idx]}"></span>`
                  )
                  .join('')}
              </div>
              <div class="prot-meal-grid">
                ${plan.sampleDay
                  .map(
                    (slot, idx) => `
                    <div class="prot-meal-chip ${slot.isMunchiBar ? 'hi' : ''}">
                      <div class="prot-meal-chip-top">
                        <span class="prot-meal-name"><i style="background:${SLOT_COLORS[idx]}"></i>${escapeHtml(slot.label)}</span>
                        <strong class="prot-meal-g">${slot.grams}g</strong>
                      </div>
                      <div class="prot-meal-ex" title="${escapeHtml(slot.example)}">${escapeHtml(slot.example)}</div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </div>

            <div class="prot-res-section">
              <strong class="prot-tips-title">Practical ways to reach ${plan.targetGrams}g</strong>
              <ol class="prot-tips-list">
                ${plan.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
              </ol>
            </div>

            <div class="prot-res-actions">
              <div class="prot-mix-note">
                Suggested mix: <strong>${plan.suggestedPack.map((f) => escapeHtml(f.name)).join(' · ')}</strong>
              </div>
              <button
                type="button"
                class="prot-pack-btn"
                data-action="apply-pack"
                data-pack="${packIndices.join(',')}"
              >
                Build 3-pack ($7.48) →
              </button>
            </div>
          </div>

          <p class="prot-health-note">
            ${escapeHtml(MUNCHI_CONFIG.healthNote)}
          </p>
        </div>
      </div>
    `;

    animateTarget(plan.targetGrams, document.getElementById('protTargetVal'));
    bindCalculatorEvents();
    syncShareUrl();
  };

  const updatePlanOnly = () => {
    const activeId = document.activeElement?.id;
    renderCalculator();
    if (activeId === 'protWeightNumber' || activeId === 'protWeightRange') {
      const el = document.getElementById(activeId) as HTMLInputElement | null;
      if (el) el.focus();
    }
  };

  const bindCalculatorEvents = () => {
    const rangeEl = document.getElementById('protWeightRange') as HTMLInputElement | null;
    const numEl = document.getElementById('protWeightNumber') as HTMLInputElement | null;

    rangeEl?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      if (!Number.isFinite(val)) return;
      input = { ...input, weight: val };
      if (numEl) numEl.value = String(val);

      const plan = calculateProteinPlan(input);
      animateTarget(plan.targetGrams, document.getElementById('protTargetVal'));

      const rangeCopy = calcWrap.querySelector('.prot-range-copy');
      if (rangeCopy) {
        rangeCopy.textContent = `${plan.minGrams}–${plan.maxGrams} g/day · ~${plan.perMealMinGrams}–${plan.perMealMaxGrams} g/meal`;
      }
      const daySpan = calcWrap.querySelector('.prot-day-head span');
      if (daySpan) {
        daySpan.textContent = `1 Munchi bar covers ~${plan.munchiBarPercent}%`;
      }
      const barSpans = calcWrap.querySelectorAll<HTMLElement>('.prot-bar-soft > span');
      const mealStrong = calcWrap.querySelectorAll<HTMLElement>('.prot-meal-g');
      plan.sampleDay.forEach((slot, i) => {
        if (barSpans[i]) barSpans[i].style.width = `${(slot.grams / plan.targetGrams) * 100}%`;
        if (mealStrong[i]) mealStrong[i].textContent = `${slot.grams}g`;
      });
      const tipsTitle = calcWrap.querySelector('.prot-tips-title');
      if (tipsTitle) {
        tipsTitle.textContent = `Practical ways to reach ${plan.targetGrams}g`;
      }
      syncShareUrl();
    });

    rangeEl?.addEventListener('change', () => {
      updatePlanOnly();
    });

    numEl?.addEventListener('change', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      if (!Number.isFinite(val)) return;
      input = { ...input, weight: clampWeight(val, input.units) };
      updatePlanOnly();
    });

    calcWrap.querySelectorAll<HTMLElement>('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (action === 'units') {
          const nextU = (btn.dataset.units === 'kg' ? 'kg' : 'lb') as UnitSystem;
          if (nextU === input.units) return;
          const converted = nextU === 'kg' ? lbToKg(input.weight) : kgToLb(input.weight);
          input = {
            ...input,
            units: nextU,
            weight: clampWeight(converted, nextU),
          };
          renderCalculator();
          return;
        }
        if (action === 'activity') {
          input = { ...input, activity: btn.dataset.val as ActivityLevel };
          renderCalculator();
          return;
        }
        if (action === 'goal') {
          input = { ...input, goal: btn.dataset.val as ProteinGoal };
          renderCalculator();
          return;
        }
        if (action === 'diet') {
          input = { ...input, diet: btn.dataset.val as DietPreference };
          renderCalculator();
          return;
        }
        if (action === 'step') {
          mobileStep = Math.max(0, Math.min(3, Number(btn.dataset.step) || 0));
          renderCalculator();
          return;
        }
        if (action === 'share') {
          syncShareUrl();
          navigator.clipboard?.writeText(window.location.href).then(
            () => {
              copiedShare = true;
              renderCalculator();
              setTimeout(() => {
                copiedShare = false;
                if (unlocked) renderCalculator();
              }, 2000);
            },
            () => {}
          );
          return;
        }
        if (action === 'apply-pack') {
          const indices = String(btn.dataset.pack || '')
            .split(',')
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isInteger(n) && n >= 0 && n < 5);
          if (indices.length === 3 && window.__munchiBridge?.applyPackAndScroll) {
            window.__munchiBridge.applyPackAndScroll(indices);
          } else {
            const rangeElTarget = document.getElementById('range');
            rangeElTarget?.scrollIntoView({ behavior: 'smooth' });
          }
        }
      });
    });
  };

  const unlockWithEmail = (emailRaw: string) => {
    const trimmed = emailRaw.trim();
    if (!GMAIL_REGEX.test(trimmed)) {
      showGateError('Please enter a @gmail.com email address to continue.');
      gateInput.focus();
      return;
    }

    clearGateError();
    unlocked = true;
    gateView.hidden = true;
    calcWrap.hidden = false;
    renderCalculator();
    section.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  gateForm.addEventListener('submit', (e) => {
    e.preventDefault();
    unlockWithEmail(gateInput.value);
  });

  gateInput.addEventListener('input', () => {
    if (!gateError.hidden && GMAIL_REGEX.test(gateInput.value.trim())) {
      clearGateError();
    }
  });

  if (previewCard) {
    previewCard.addEventListener('click', () => {
      if (!unlocked) {
        gateInput.focus();
        showGateError('Enter a @gmail.com email address first.');
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initInlineProteinCalculator);
} else {
  initInlineProteinCalculator();
}
