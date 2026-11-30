import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Mail,
  Sparkles,
} from 'lucide-react';
import {
  ACTIVITY_OPTIONS,
  CALCULATOR_FAQS,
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

function useAnimatedNumber(target: number, durationMs = 360): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || prevRef.current === target) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const from = prevRef.current;
    const start = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const nextVal = Math.round(from + (target - from) * eased);
      setDisplay(nextVal);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}

const SLOT_COLORS = ['#b79474', '#94bdb4', '#ab9ac4', '#d1ad6c'];

export default function CalculatorApp() {
  const initialParsed = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseCalculatorParams(window.location.search)
        : {
            input: MUNCHI_CONFIG.defaultInputs,
            utms: {} as UtmParams,
            hasExplicitParams: false,
          },
    []
  );

  const [input, setInput] = useState<ProteinCalculatorInput>(initialParsed.input);
  const [utms] = useState<UtmParams>(initialParsed.utms);
  const [mobileStep, setMobileStep] = useState<number>(
    initialParsed.hasExplicitParams ? 3 : 0
  );
  const [copiedLink, setCopiedLink] = useState(false);

  // Email capture state
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitState, setSubmitState] = useState<
    | { status: 'idle' }
    | { status: 'submitting' }
    | {
        status: 'success';
        message: string;
        previewMode?: boolean;
        discountCode?: string;
      }
    | { status: 'error'; message: string }
  >({ status: 'idle' });

  const plan = useMemo(() => calculateProteinPlan(input), [input]);
  const animatedTarget = useAnimatedNumber(plan.targetGrams);

  // Keep shareable inputs synced in the URL query string cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = serializeCalculatorParams(input, utms);
    const nextUrl = `${window.location.pathname}?${qs}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [input, utms]);

  const weightBounds = MUNCHI_CONFIG.weightBounds[input.units];

  const handleUnitToggle = (nextUnits: UnitSystem) => {
    if (nextUnits === input.units) return;
    const converted =
      nextUnits === 'kg' ? lbToKg(input.weight) : kgToLb(input.weight);
    setInput((prev) => ({
      ...prev,
      units: nextUnits,
      weight: clampWeight(converted, nextUnits),
    }));
  };

  const handleWeightChange = (rawVal: string) => {
    const parsed = Number(rawVal);
    if (!Number.isFinite(parsed)) return;
    setInput((prev) => ({
      ...prev,
      weight: parsed,
    }));
  };

  const handleWeightBlur = () => {
    setInput((prev) => ({
      ...prev,
      weight: clampWeight(prev.weight, prev.units),
    }));
  };

  const packUrl = useMemo(() => {
    const indices = plan.suggestedPack.map((f) => f.index).join(',');
    return `/?pack=${indices}#range`;
  }, [plan.suggestedPack]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSubmitEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitState({
      status: 'success',
      message: 'Placeholder only — no email was sent.',
      previewMode: true,
      discountCode: MUNCHI_CONFIG.discountCode,
    });
  };

  const resultsVisibleOnMobile = mobileStep === 3;

  return (
    <div className="min-h-screen flex flex-col bg-[#f0e8e0] text-[#1c1a1f]">
      {/* Top Bar Contract: Brand — 5 clean links — 1 primary CTA */}
      <header className="border-b border-[#1c1a1f]/10 bg-[#f0e8e0]/95 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="shrink-0 inline-flex items-center whitespace-nowrap"
            aria-label="Munchi home"
          >
            <img
              src="/assets/aistudio/image_334e65f0.png"
              alt="Munchi"
              className="h-10 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#1c1a1f]/80"
          >
            <a
              href="/"
              className="hover:text-[#1c1a1f] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Flavors
            </a>
            <a
              href="/#shop"
              className="hover:text-[#1c1a1f] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Shop
            </a>
            <a
              href="/protein-calculator"
              aria-current="page"
              className="text-[#1c1a1f] underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Protein Calculator
            </a>
            <a
              href="/about"
              className="hover:text-[#1c1a1f] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              About
            </a>
            <a
              href="/contact"
              className="hover:text-[#1c1a1f] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
            >
              Contact
            </a>
          </nav>

          <a
            href={packUrl}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#1c1a1f] text-[#f0e8e0] text-xs sm:text-sm font-bold hover:bg-[#312d36] transition-colors whitespace-nowrap"
          >
            Build 3-Pack
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* Main Calculator Hero Band — single screen on desktop, step-by-step on mobile */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-10 lg:py-8">
          <div className="mb-6 lg:mb-7 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
            <div>
              <p className="font-mono-num text-xs uppercase tracking-[0.14em] text-[#5c5358] mb-2">
                Daily Protein Planner · 12g Plant Protein Per Bar
              </p>
              <h1 className="font-disp text-3xl sm:text-4xl lg:text-[46px] text-[#1c1a1f] max-w-2xl [text-wrap:balance]">
                How much protein do you actually need?
              </h1>
            </div>
            <p className="text-sm sm:text-[15px] text-[#4a4347] max-w-md leading-relaxed">
              Dial in your body weight, movement, and goal to see your daily target
              and how one cold-pressed Munchi bar fits cleanly into your day.
            </p>
          </div>

          {/* Mobile step progress bar (< lg) */}
          <div className="lg:hidden mb-5">
            <div className="flex items-center justify-between text-xs font-mono-num text-[#5c5358] mb-2">
              <span>
                Step {mobileStep + 1} of 4 ·{' '}
                {mobileStep === 0
                  ? 'Weight & units'
                  : mobileStep === 1
                    ? 'Activity'
                    : mobileStep === 2
                      ? 'Goal & diet'
                      : 'Your daily plan'}
              </span>
              {mobileStep < 3 && (
                <button
                  type="button"
                  onClick={() => setMobileStep(3)}
                  className="underline font-semibold text-[#1c1a1f]"
                >
                  Skip to results
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Calculator steps">
              {[0, 1, 2, 3].map((stepIdx) => (
                <button
                  key={stepIdx}
                  type="button"
                  role="tab"
                  aria-selected={mobileStep === stepIdx}
                  onClick={() => setMobileStep(stepIdx)}
                  className={`h-2 rounded-full transition-colors ${
                    stepIdx <= mobileStep ? 'bg-[#1c1a1f]' : 'bg-[#1c1a1f]/15'
                  }`}
                  aria-label={`Go to step ${stepIdx + 1}`}
                />
              ))}
            </div>
          </div>

          {/* Desktop 2-column grid / Mobile step panels */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.02fr_0.98fr] gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN: Controls (Always visible on desktop; stepped 0..2 on mobile) */}
            <div
              className={`bg-[#fbf7f0] border border-[#1c1a1f]/10 rounded-2xl p-5 sm:p-6 space-y-6 ${
                resultsVisibleOnMobile ? 'hidden lg:block' : 'block'
              }`}
            >
              {/* Step 0 on mobile: Units + Weight */}
              <div className={`${mobileStep === 0 ? 'block' : 'hidden lg:block'} space-y-4`}>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-[#1c1a1f]">
                      1. Body weight
                    </h2>
                    <p className="text-xs text-[#5c5358]">
                      Slide or enter your weight in {input.units === 'lb' ? 'pounds' : 'kilograms'}.
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label="Weight units"
                    className="inline-flex p-1 rounded-xl bg-[#f0e8e0] border border-[#1c1a1f]/10 shrink-0"
                  >
                    {(['lb', 'kg'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => handleUnitToggle(u)}
                        aria-pressed={input.units === u}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-mono-num font-medium uppercase tracking-wider transition-colors whitespace-nowrap ${
                          input.units === u
                            ? 'bg-[#1c1a1f] text-[#f0e8e0]'
                            : 'text-[#1c1a1f]/70 hover:text-[#1c1a1f]'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <input
                      type="range"
                      aria-label="Body weight slider"
                      min={weightBounds.min}
                      max={weightBounds.max}
                      step={weightBounds.step}
                      value={clampWeight(input.weight, input.units)}
                      onChange={(e) => handleWeightChange(e.target.value)}
                      className="munchi-range w-full h-3 cursor-pointer"
                    />
                    <div className="flex justify-between font-mono-num text-[11px] text-[#6d6368] mt-1">
                      <span>
                        {weightBounds.min} {input.units}
                      </span>
                      <span>
                        {weightBounds.max} {input.units}
                      </span>
                    </div>
                  </div>

                  <div className="w-28 shrink-0">
                    <label className="sr-only" htmlFor="weight-number">
                      Weight in {input.units}
                    </label>
                    <div className="flex items-center border border-[#1c1a1f]/20 rounded-xl bg-white px-3 h-12 focus-within:border-[#1c1a1f]">
                      <input
                        id="weight-number"
                        type="number"
                        inputMode="decimal"
                        min={weightBounds.min}
                        max={weightBounds.max}
                        step={weightBounds.step}
                        value={input.weight}
                        onChange={(e) => handleWeightChange(e.target.value)}
                        onBlur={handleWeightBlur}
                        className="w-full bg-transparent font-mono-num text-base font-medium text-[#1c1a1f] outline-none"
                      />
                      <span className="font-mono-num text-xs text-[#6d6368] ml-1 uppercase">
                        {input.units}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 1 on mobile: Activity level */}
              <div
                className={`${
                  mobileStep === 1 ? 'block' : 'hidden lg:block'
                } pt-0 lg:pt-4 lg:border-t lg:border-[#1c1a1f]/10 space-y-2.5`}
              >
                <h2 className="text-base font-bold text-[#1c1a1f]">
                  2. Weekly activity level
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ACTIVITY_OPTIONS.map((opt) => {
                    const active = input.activity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setInput((prev) => ({
                            ...prev,
                            activity: opt.id as ActivityLevel,
                          }))
                        }
                        aria-pressed={active}
                        className={`min-h-[54px] text-left rounded-xl px-3.5 py-2.5 border transition-colors ${
                          active
                            ? 'bg-[#1c1a1f] text-[#f0e8e0] border-[#1c1a1f]'
                            : 'bg-white text-[#1c1a1f] border-[#1c1a1f]/14 hover:border-[#1c1a1f]/40'
                        }`}
                      >
                        <div className="text-sm font-bold leading-snug">
                          {opt.label}
                        </div>
                        <div
                          className={`text-xs mt-0.5 leading-snug ${
                            active ? 'text-[#f0e8e0]/75' : 'text-[#5c5358]'
                          }`}
                        >
                          {opt.detail}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2 on mobile: Goal + Optional Diet */}
              <div
                className={`${
                  mobileStep === 2 ? 'block' : 'hidden lg:block'
                } pt-0 lg:pt-4 lg:border-t lg:border-[#1c1a1f]/10 space-y-5`}
              >
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#1c1a1f]">
                    3. Primary goal
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {GOAL_OPTIONS.map((opt) => {
                      const active = input.goal === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setInput((prev) => ({
                              ...prev,
                              goal: opt.id as ProteinGoal,
                            }))
                          }
                          aria-pressed={active}
                          className={`min-h-[54px] text-left rounded-xl px-3.5 py-2.5 border transition-colors ${
                            active
                              ? 'bg-[#1c1a1f] text-[#f0e8e0] border-[#1c1a1f]'
                              : 'bg-white text-[#1c1a1f] border-[#1c1a1f]/14 hover:border-[#1c1a1f]/40'
                          }`}
                        >
                          <div className="text-sm font-bold leading-snug">
                            {opt.label}
                          </div>
                          <div
                            className={`text-xs mt-0.5 leading-snug ${
                              active ? 'text-[#f0e8e0]/75' : 'text-[#5c5358]'
                            }`}
                          >
                            {opt.detail}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#1c1a1f]">
                      4. Diet preference <span className="font-normal text-[#5c5358]">(optional)</span>
                    </h2>
                    <span className="text-xs text-[#6d6368]">
                      Tailors tips only
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {DIET_OPTIONS.map((opt) => {
                      const active = input.diet === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setInput((prev) => ({
                              ...prev,
                              diet: opt.id as DietPreference,
                            }))
                          }
                          aria-pressed={active}
                          className={`min-h-[44px] px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#ab9ac4] text-[#1c1a1f] border-[#1c1a1f]'
                              : 'bg-white text-[#1c1a1f] border-[#1c1a1f]/14 hover:border-[#1c1a1f]/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Mobile step navigation controls */}
              <div className="lg:hidden flex items-center justify-between gap-3 pt-3 border-t border-[#1c1a1f]/10">
                <button
                  type="button"
                  disabled={mobileStep === 0}
                  onClick={() => setMobileStep((s) => Math.max(0, s - 1))}
                  className="min-h-[46px] px-4 rounded-xl border border-[#1c1a1f]/20 text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setMobileStep((s) => Math.min(3, s + 1))}
                  className="min-h-[46px] px-5 rounded-xl bg-[#1c1a1f] text-[#f0e8e0] text-sm font-bold inline-flex items-center gap-1.5"
                >
                  {mobileStep === 2 ? 'See my target' : 'Next'}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN: Results (Always live on desktop; Step 3 on mobile) */}
            <div
              className={`space-y-4 ${
                resultsVisibleOnMobile ? 'block' : 'hidden lg:block'
              }`}
            >
              {resultsVisibleOnMobile && (
                <button
                  type="button"
                  onClick={() => setMobileStep(0)}
                  className="lg:hidden min-h-[44px] px-4 rounded-xl border border-[#1c1a1f]/20 bg-[#fbf7f0] text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Edit my weight or goal
                </button>
              )}

              {/* Primary Dark Results Panel */}
              <div className="bg-[#191a1e] text-[#f0e8e0] rounded-2xl p-5 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono-num text-xs uppercase tracking-[0.14em] text-[#d1ad6c]">
                      Your Daily Protein Target
                    </p>
                    <p
                      aria-live="polite"
                      className="mt-1.5 font-disp text-4xl sm:text-5xl text-[#f0e8e0] font-mono-num"
                    >
                      About {animatedTarget}g
                    </p>
                    <p className="mt-2 text-sm text-[#f0e8e0]/80 font-mono-num">
                      Range: {plan.minGrams}–{plan.maxGrams} g/day · Roughly{' '}
                      {plan.perMealMinGrams}–{plan.perMealMaxGrams} g across 3–4 meals &amp; snacks
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="shrink-0 min-h-[40px] px-3 rounded-xl border border-[#f0e8e0]/25 text-xs font-mono-num text-[#f0e8e0] hover:bg-[#f0e8e0]/10 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    title="Copy shareable link with your current inputs"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#94bdb4]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Share
                      </>
                    )}
                  </button>
                </div>

                {/* Sample Day Stacked Visual & 12g Munchi Bar Callout */}
                <div className="pt-4 border-t border-[#f0e8e0]/12 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#f0e8e0]">
                      How a day adds up
                    </h2>
                    <span className="text-xs font-mono-num text-[#d1ad6c]">
                      1 Munchi bar (12g) covers about {plan.munchiBarPercent}% of your day
                    </span>
                  </div>

                  {/* Proportional Stacked Bar */}
                  <div
                    className="h-4 w-full rounded-full overflow-hidden flex bg-[#f0e8e0]/10"
                    aria-hidden="true"
                  >
                    {plan.sampleDay.map((slot, idx) => (
                      <div
                        key={slot.id}
                        style={{
                          width: `${(slot.grams / plan.targetGrams) * 100}%`,
                          backgroundColor: SLOT_COLORS[idx],
                        }}
                        className="h-full transition-[width] duration-200 border-r border-[#191a1e] last:border-r-0"
                        title={`${slot.label}: ${slot.grams}g`}
                      />
                    ))}
                  </div>

                  {/* Meal Breakdown Rows */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {plan.sampleDay.map((slot, idx) => (
                      <div
                        key={slot.id}
                        className={`rounded-xl p-3 border ${
                          slot.isMunchiBar
                            ? 'bg-[#ab9ac4]/16 border-[#ab9ac4]/55'
                            : 'bg-[#f0e8e0]/5 border-[#f0e8e0]/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#f0e8e0]">
                            <span
                              className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                              style={{ backgroundColor: SLOT_COLORS[idx] }}
                              aria-hidden="true"
                            />
                            {slot.label}
                          </span>
                          <span className="font-mono-num text-sm font-bold text-[#f0e8e0]">
                            {slot.grams}g
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#f0e8e0]/75 leading-snug">
                          {slot.example}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3 Practical Goal & Diet Tips */}
                <div className="pt-4 border-t border-[#f0e8e0]/12 space-y-2.5">
                  <h2 className="text-sm font-bold text-[#f0e8e0] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#94bdb4]" aria-hidden="true" />
                    3 practical ways to hit {plan.targetGrams}g
                  </h2>
                  <ol className="space-y-2 text-xs sm:text-[13px] text-[#f0e8e0]/85 list-decimal pl-4 leading-relaxed">
                    {plan.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ol>
                </div>

                {/* 3-Pack CTA linking into existing builder */}
                <div className="pt-4 border-t border-[#f0e8e0]/12 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="text-xs text-[#f0e8e0]/75">
                    Suggested mix:{' '}
                    <span className="text-[#f0e8e0] font-semibold">
                      {plan.suggestedPack.map((f) => f.name).join(' · ')}
                    </span>
                  </div>
                  <a
                    href={packUrl}
                    className="min-h-[46px] px-5 rounded-full bg-[#f0e8e0] text-[#1c1a1f] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Build your 3-pack ($7.48)
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Always-visible Health Note */}
              <p className="text-xs leading-relaxed text-[#4a4347] bg-[#fbf7f0] border border-[#1c1a1f]/10 rounded-xl px-4 py-3">
                <strong className="text-[#1c1a1f]">Health note:</strong>{' '}
                {MUNCHI_CONFIG.healthNote}
              </p>
            </div>
          </div>
        </section>

        {/* Lead Capture Section: Email my plan + 10% off */}
        <section
          id="email-plan"
          className="max-w-4xl mx-auto px-4 sm:px-6 pb-14"
        >
          <div className="bg-[#fbf7f0] border border-[#1c1a1f]/12 rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
              <div>
                <p className="font-mono-num text-xs uppercase tracking-[0.14em] text-[#6c428c] mb-1">
                  Save Your Numbers + 10% Off
                </p>
                <h2 className="font-disp text-2xl sm:text-3xl text-[#1c1a1f] [text-wrap:balance]">
                  Email me my protein plan + 10% off my first order
                </h2>
              </div>
              <div className="text-xs font-mono-num text-[#5c5358] shrink-0">
                Placeholder · {MUNCHI_CONFIG.discountCode} · {MUNCHI_CONFIG.fromEmail}
              </div>
            </div>

            {submitState.status === 'success' ? (
              <div
                role="status"
                className="rounded-xl bg-[#94bdb4]/25 border border-[#1c1a1f]/15 p-5 space-y-2"
              >
                <div className="flex items-center gap-2 text-base font-bold text-[#1c1a1f]">
                  <Check className="w-5 h-5 text-[#134031]" />
                  {submitState.message}
                </div>
                <p className="text-sm text-[#1c1a1f]/85">
                  Discount code placeholder:{' '}
                  <strong className="font-mono-num px-2 py-0.5 bg-white rounded border border-[#1c1a1f]/15">
                    {MUNCHI_CONFIG.discountCode}
                  </strong>{' '}
                  · Sender placeholder:{' '}
                  <span className="font-mono-num">{MUNCHI_CONFIG.fromEmail}</span>
                </p>
                <div>
                  <a
                    href={packUrl}
                    className="inline-flex items-center gap-1.5 text-sm font-bold underline underline-offset-4 text-[#1c1a1f] mt-1"
                  >
                    Head to the 3-pack builder
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitEmail} noValidate className="space-y-4">
                {/* Hidden honeypot field */}
                <div
                  aria-hidden="true"
                  className="absolute -left-[9999px] w-px h-px overflow-hidden"
                >
                  <label htmlFor="munchi-website">Website</label>
                  <input
                    id="munchi-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="lead-email"
                      className="block text-xs font-semibold text-[#1c1a1f] mb-1.5"
                    >
                      Email address <span className="text-[#741328]">*</span>
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-12 px-3.5 rounded-xl bg-white border border-[#1c1a1f]/20 text-sm text-[#1c1a1f] focus:border-[#1c1a1f] outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-first-name"
                      className="block text-xs font-semibold text-[#1c1a1f] mb-1.5"
                    >
                      First name <span className="text-[#6d6368] font-normal">(optional)</span>
                    </label>
                    <input
                      id="lead-first-name"
                      type="text"
                      placeholder="Alex"
                      maxLength={80}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full h-12 px-3.5 rounded-xl bg-white border border-[#1c1a1f]/20 text-sm text-[#1c1a1f] focus:border-[#1c1a1f] outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-3 cursor-pointer text-sm text-[#3a3338]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#1c1a1f] shrink-0"
                  />
                  <span>
                    Send me my plan and occasional offers from Munchi. Unsubscribe anytime.
                  </span>
                </label>

                {submitState.status === 'error' && (
                  <div
                    role="alert"
                    className="rounded-xl bg-[#d396a7]/25 border border-[#741328]/30 px-4 py-3 text-sm font-medium text-[#741328]"
                  >
                    {submitState.message}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitState.status === 'submitting'}
                  className="min-h-[48px] px-6 rounded-full bg-[#1c1a1f] text-[#f0e8e0] text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#312d36] disabled:opacity-60 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  {submitState.status === 'submitting'
                    ? 'Sending your plan...'
                    : 'Send my protein plan + 10% off'}
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Protein FAQ Section (paired with FAQPage schema) */}
        <section className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
          <h2 className="font-disp text-2xl sm:text-3xl text-[#1c1a1f] mb-6">
            Common protein questions
          </h2>
          <div className="space-y-3">
            {CALCULATOR_FAQS.map((item) => (
              <details
                key={item.question}
                className="group bg-[#fbf7f0] border border-[#1c1a1f]/10 rounded-xl px-5 py-4"
              >
                <summary className="cursor-pointer font-bold text-sm sm:text-base text-[#1c1a1f] list-none flex items-center justify-between gap-4">
                  <span>{item.question}</span>
                  <span className="font-mono-num text-xs text-[#6d6368] shrink-0 group-open:hidden">
                    +
                  </span>
                  <span className="font-mono-num text-xs text-[#6d6368] shrink-0 hidden group-open:inline">
                    −
                  </span>
                </summary>
                <p className="mt-2.5 text-sm text-[#4a4347] leading-relaxed">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Signature Munchi Footer */}
      <footer className="bg-gradient-to-b from-[#3b1c12] to-[#24110b] text-[#f0e8e0] py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-bold text-base text-white">Munchi Foods</div>
            <div className="text-xs font-mono-num text-[#f3d2b0]/80 mt-1">
              Pressed daily, never baked · 12g plant protein ·{' '}
              <a
                href={`mailto:${MUNCHI_CONFIG.supportEmail}`}
                className="underline hover:text-white"
              >
                {MUNCHI_CONFIG.supportEmail}
              </a>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#f3d2b0]">
            <a href="/" className="hover:text-white">
              Home
            </a>
            <a href="/#range" className="hover:text-white">
              Build 3-Pack
            </a>
            <a href="/about" className="hover:text-white">
              About
            </a>
            <a href="/contact" className="hover:text-white">
              Contact
            </a>
            <a href="/terms" className="hover:text-white">
              Terms
            </a>
            <a href="/privacy" className="hover:text-white">
              Privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
