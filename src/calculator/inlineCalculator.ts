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
      buildThreePack?: (flavours: string[], addToCart?: boolean) => Record<string, unknown>;
      [key: string]: unknown;
    };
  }
}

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

  if (!gateForm || !gateInput || !gateError || !gateView || !calcWrap) return;

  const parsed = parseCalculatorParams(window.location.search);
  let input: ProteinCalculatorInput = { ...parsed.input };
  const utms: UtmParams = { ...parsed.utms };

  let unlocked = false;
  let copiedShare = false;
  let packAddedFeedback = false;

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
    const packNames = plan.suggestedPack.map((f) => f.name);

    calcWrap.innerHTML = `
      <div class="prot-calc-head">
        <h2 class="prot-head">Daily Protein Calculator</h2>
        <p class="prot-copy">Adjust your weight, activity level, goal, and diet preference below.</p>
      </div>

      <div class="prot-calc-grid">
        <!-- Left column: Clunky stacked vertical HTML form controls -->
        <div class="prot-controls">
          <div class="prot-block">
            <div class="prot-block-top">
              <label class="prot-block-title" for="protWeightNumber">1. Body Weight</label>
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
              <div class="prot-num-box">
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
                  <span>Min: ${bounds.min} ${input.units}</span>
                  <span>Max: ${bounds.max} ${input.units}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="prot-block prot-sep">
            <h3 class="prot-block-title">2. Activity Level</h3>
            <div class="prot-opt-stack">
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
                    <span class="prot-opt-lbl">${active ? '[x]' : '[ ]'} ${escapeHtml(opt.label)}</span>
                    <span class="prot-opt-det">${escapeHtml(opt.detail)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="prot-block prot-sep">
            <h3 class="prot-block-title">3. Goal</h3>
            <div class="prot-opt-stack">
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
                    <span class="prot-opt-lbl">${active ? '[x]' : '[ ]'} ${escapeHtml(opt.label)}</span>
                    <span class="prot-opt-det">${escapeHtml(opt.detail)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="prot-block prot-sep">
            <h3 class="prot-block-title">4. Diet Preference (Optional)</h3>
            <div class="prot-diet-stack" role="group" aria-label="Diet preference">
              ${DIET_OPTIONS.map((opt) => {
                const active = input.diet === opt.id;
                return `
                  <button
                    type="button"
                    data-action="diet"
                    data-val="${opt.id}"
                    aria-pressed="${active}"
                    class="prot-diet-btn ${active ? 'active' : ''}"
                  >${active ? '[x]' : '[ ]'} ${escapeHtml(opt.label)}</button>
                `;
              }).join('')}
            </div>
          </div>
        </div>

        <!-- Right column: Plain white bordered box with stark HTML table -->
        <div class="prot-results-col">
          <div class="prot-result-box">
            <div class="prot-res-top">
              <div>
                <div class="prot-res-kicker">Suggested Daily Protein Target</div>
                <p id="protTargetVal" class="prot-target" aria-live="polite">About ${plan.targetGrams}g</p>
                <p class="prot-range-copy">
                  Recommended range: ${plan.minGrams}–${plan.maxGrams} g/day (~${plan.perMealMinGrams}–${plan.perMealMaxGrams} g per meal)
                </p>
              </div>
              <button type="button" class="prot-share-btn" data-action="share">
                ${copiedShare ? 'Link Copied' : 'Copy Share Link'}
              </button>
            </div>

            <div class="prot-res-section">
              <div class="prot-day-head">
                <strong>Sample Daily Breakdown</strong>
                <span>1 Munchi Bar (12g) = ~${plan.munchiBarPercent}% of target</span>
              </div>
              <table class="prot-table">
                <thead>
                  <tr>
                    <th>Meal</th>
                    <th>Example</th>
                    <th>Protein</th>
                    <th>Share</th>
                  </tr>
                </thead>
                <tbody>
                  ${plan.sampleDay
                    .map(
                      (slot) => `
                    <tr class="${slot.isMunchiBar ? 'hi' : ''}">
                      <td><strong>${escapeHtml(slot.isMunchiBar ? 'Munchi Bar (12g)' : slot.label)}</strong></td>
                      <td>${escapeHtml(slot.example)}</td>
                      <td><strong>${slot.grams}g</strong></td>
                      <td>${slot.sharePercent}%</td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>

            <div class="prot-res-section">
              <strong class="prot-tips-title">Tips to reach ${plan.targetGrams}g per day:</strong>
              <ul class="prot-tips-list">
                ${plan.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
              </ul>
            </div>

            <div class="prot-res-actions">
              <div class="prot-mix-note">
                Suggested 3-Pack: <strong>${packNames.map((n) => escapeHtml(n)).join(', ')}</strong>
              </div>
              <button
                type="button"
                class="prot-pack-btn"
                data-action="add-suggested-pack"
                data-pack="${packIndices.join(',')}"
                data-names="${escapeHtml(packNames.join('|'))}"
              >
                ${packAddedFeedback ? 'Added Suggested 3-Pack to Cart' : 'Add Suggested 3-Pack ($7.48)'}
              </button>
            </div>

            <p class="prot-health-note">
              ${escapeHtml(MUNCHI_CONFIG.healthNote)}
            </p>
          </div>
        </div>
      </div>
    `;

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
      const targetEl = document.getElementById('protTargetVal');
      if (targetEl) targetEl.textContent = `About ${plan.targetGrams}g`;

      const rangeCopy = calcWrap.querySelector('.prot-range-copy');
      if (rangeCopy) {
        rangeCopy.textContent = `Recommended range: ${plan.minGrams}–${plan.maxGrams} g/day (~${plan.perMealMinGrams}–${plan.perMealMaxGrams} g per meal)`;
      }
      const daySpan = calcWrap.querySelector('.prot-day-head span');
      if (daySpan) {
        daySpan.textContent = `1 Munchi Bar (12g) = ~${plan.munchiBarPercent}% of target`;
      }
      const rows = calcWrap.querySelectorAll('.prot-table tbody tr');
      plan.sampleDay.forEach((slot, i) => {
        const row = rows[i];
        if (!row) return;
        const cells = row.querySelectorAll('td');
        if (cells[2]) cells[2].innerHTML = `<strong>${slot.grams}g</strong>`;
        if (cells[3]) cells[3].textContent = `${slot.sharePercent}%`;
      });
      const tipsTitle = calcWrap.querySelector('.prot-tips-title');
      if (tipsTitle) {
        tipsTitle.textContent = `Tips to reach ${plan.targetGrams}g per day:`;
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
        if (action === 'add-suggested-pack') {
          const indices = String(btn.dataset.pack || '')
            .split(',')
            .map((v) => Number(v.trim()))
            .filter((n) => Number.isInteger(n) && n >= 0 && n < 5);
          const names = String(btn.dataset.names || '')
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean);

          if (names.length === 3 && window.__munchiBridge?.buildThreePack) {
            window.__munchiBridge.buildThreePack(names, true);
            packAddedFeedback = true;
            renderCalculator();
            setTimeout(() => {
              packAddedFeedback = false;
              if (unlocked) renderCalculator();
            }, 1800);
          } else if (indices.length === 3 && window.__munchiBridge?.applyPackAndScroll) {
            window.__munchiBridge.applyPackAndScroll(indices);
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
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initInlineProteinCalculator);
} else {
  initInlineProteinCalculator();
}
