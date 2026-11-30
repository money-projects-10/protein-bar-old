import {
  ACTIVITY_OPTIONS,
  DIET_OPTIONS,
  GOAL_OPTIONS,
  MUNCHI_CONFIG,
  MUNCHI_FLAVOURS,
  PROTEIN_RANGES,
  getGoalAndDietTips,
  type ActivityLevel,
  type DietPreference,
  type MunchiFlavour,
  type ProteinGoal,
  type UnitSystem,
} from '../config/proteinConfig.ts';

export interface ProteinCalculatorInput {
  units: UnitSystem;
  weight: number;
  activity: ActivityLevel;
  goal: ProteinGoal;
  diet: DietPreference;
}

export interface SampleDaySlot {
  id: 'breakfast' | 'lunch' | 'snack' | 'dinner';
  label: string;
  grams: number;
  sharePercent: number;
  isMunchiBar: boolean;
  example: string;
}

export interface UtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export interface ProteinPlanResult {
  input: ProteinCalculatorInput;
  weightKg: number;
  weightLb: number;
  minGPerKg: number;
  maxGPerKg: number;
  minGrams: number;
  maxGrams: number;
  rawMidpointGrams: number;
  /** Daily suggested target = midpoint of min..max rounded to nearest 5g */
  targetGrams: number;
  /** Suggested range per meal across 3 main meals + 1 snack, or 3–4 eating occasions */
  perMealMinGrams: number;
  perMealMaxGrams: number;
  munchiBarGrams: number;
  /** Percentage of the daily target covered by one 12g Munchi bar */
  munchiBarPercent: number;
  rationale: string;
  sampleDay: SampleDaySlot[];
  tips: [string, string, string];
  suggestedPack: [MunchiFlavour, MunchiFlavour, MunchiFlavour];
}

const KG_PER_LB = 0.45359237;

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function roundToNearest5(grams: number): number {
  const step = MUNCHI_CONFIG.roundingIncrementGrams;
  return Math.max(step, Math.round(grams / step) * step);
}

export function clampWeight(weight: number, units: UnitSystem): number {
  const bounds = MUNCHI_CONFIG.weightBounds[units];
  if (!Number.isFinite(weight)) return bounds.defaultValue;
  const clamped = Math.min(bounds.max, Math.max(bounds.min, weight));
  return units === 'kg' ? Math.round(clamped * 2) / 2 : Math.round(clamped);
}

export function normalizeInput(
  raw: Partial<ProteinCalculatorInput>
): ProteinCalculatorInput {
  const units: UnitSystem = raw.units === 'kg' ? 'kg' : 'lb';
  const weight = clampWeight(Number(raw.weight), units);

  const activity: ActivityLevel = ACTIVITY_OPTIONS.some(
    (o) => o.id === raw.activity
  )
    ? (raw.activity as ActivityLevel)
    : MUNCHI_CONFIG.defaultInputs.activity;

  const goal: ProteinGoal = GOAL_OPTIONS.some((o) => o.id === raw.goal)
    ? (raw.goal as ProteinGoal)
    : MUNCHI_CONFIG.defaultInputs.goal;

  const diet: DietPreference = DIET_OPTIONS.some((o) => o.id === raw.diet)
    ? (raw.diet as DietPreference)
    : MUNCHI_CONFIG.defaultInputs.diet;

  return { units, weight, activity, goal, diet };
}

function getMealExample(
  slot: 'breakfast' | 'lunch' | 'dinner',
  diet: DietPreference
): string {
  if (diet === 'vegan') {
    if (slot === 'breakfast') return 'Overnight oats with soy milk, chia & pumpkin seeds';
    if (slot === 'lunch') return 'Roasted tempeh & quinoa bowl with edamame';
    return 'Red lentil & chickpea curry over brown rice';
  }
  if (diet === 'vegetarian') {
    if (slot === 'breakfast') return 'Greek yogurt parfait with oats, walnuts & berries';
    if (slot === 'lunch') return 'Herbed cottage-cheese & chickpea grain salad';
    return 'Crispy tofu stir-fry with cashews and buckwheat noodles';
  }
  if (slot === 'breakfast') return '3-egg veggie scramble with whole-grain toast';
  if (slot === 'lunch') return 'Grilled chicken or salmon grain bowl with greens';
  return 'Baked salmon, roasted sweet potato & broccoli';
}

/**
 * Computes daily protein target, gram range, per-meal split across 3–4 occasions,
 * sample day anchored by one 12g Munchi bar, and goal/diet-tailored tips.
 *
 * Note: Diet NEVER alters the protein target calculation; it only tailors food examples & tips.
 */
export function calculateProteinPlan(
  rawInput: Partial<ProteinCalculatorInput>
): ProteinPlanResult {
  const input = normalizeInput(rawInput);

  const weightKg =
    input.units === 'kg' ? input.weight : lbToKg(input.weight);
  const weightLb =
    input.units === 'lb' ? input.weight : kgToLb(input.weight);

  const rule = PROTEIN_RANGES[input.goal][input.activity];

  const minGrams = Math.round(weightKg * rule.minGPerKg);
  const maxGrams = Math.round(weightKg * rule.maxGPerKg);
  const rawMidpointGrams = ((rule.minGPerKg + rule.maxGPerKg) / 2) * weightKg;
  const targetGrams = roundToNearest5(rawMidpointGrams);

  // Per-meal target across 3–4 meals and snacks
  const perMealMinGrams = Math.round(targetGrams / 4);
  const perMealMaxGrams = Math.round(targetGrams / 3);

  const munchiBarGrams = MUNCHI_CONFIG.barProteinGrams;
  const munchiBarPercent = Math.max(
    1,
    Math.round((munchiBarGrams / targetGrams) * 100)
  );

  // Build realistic sample day summing exactly to targetGrams with one 12g Munchi bar snack.
  const snackGrams = Math.min(munchiBarGrams, targetGrams);
  const remainingForMeals = Math.max(0, targetGrams - snackGrams);
  const breakfastGrams = Math.round(remainingForMeals * 0.28);
  const lunchGrams = Math.round(remainingForMeals * 0.34);
  const dinnerGrams = Math.max(0, remainingForMeals - breakfastGrams - lunchGrams);

  const toPct = (g: number) => Math.max(1, Math.round((g / targetGrams) * 100));

  const sampleDay: SampleDaySlot[] = [
    {
      id: 'breakfast',
      label: 'Breakfast',
      grams: breakfastGrams,
      sharePercent: toPct(breakfastGrams),
      isMunchiBar: false,
      example: getMealExample('breakfast', input.diet),
    },
    {
      id: 'lunch',
      label: 'Lunch',
      grams: lunchGrams,
      sharePercent: toPct(lunchGrams),
      isMunchiBar: false,
      example: getMealExample('lunch', input.diet),
    },
    {
      id: 'snack',
      label: 'Munchi Snack',
      grams: snackGrams,
      sharePercent: munchiBarPercent,
      isMunchiBar: true,
      example: '1 cold-pressed Munchi bar (real oats, nuts & fruit)',
    },
    {
      id: 'dinner',
      label: 'Dinner',
      grams: dinnerGrams,
      sharePercent: toPct(dinnerGrams),
      isMunchiBar: false,
      example: getMealExample('dinner', input.diet),
    },
  ];

  const goalCfg =
    GOAL_OPTIONS.find((g) => g.id === input.goal) ?? GOAL_OPTIONS[0];
  const suggestedPack: [MunchiFlavour, MunchiFlavour, MunchiFlavour] = [
    MUNCHI_FLAVOURS[goalCfg.suggestedFlavourIndices[0]],
    MUNCHI_FLAVOURS[goalCfg.suggestedFlavourIndices[1]],
    MUNCHI_FLAVOURS[goalCfg.suggestedFlavourIndices[2]],
  ];

  return {
    input,
    weightKg: Math.round(weightKg * 10) / 10,
    weightLb: Math.round(weightLb * 10) / 10,
    minGPerKg: rule.minGPerKg,
    maxGPerKg: rule.maxGPerKg,
    minGrams,
    maxGrams,
    rawMidpointGrams: Math.round(rawMidpointGrams * 10) / 10,
    targetGrams,
    perMealMinGrams,
    perMealMaxGrams,
    munchiBarGrams,
    munchiBarPercent,
    rationale: rule.rationale,
    sampleDay,
    tips: getGoalAndDietTips(input.goal, input.diet),
    suggestedPack,
  };
}

export function parseCalculatorParams(search: string): {
  input: ProteinCalculatorInput;
  utms: UtmParams;
  hasExplicitParams: boolean;
} {
  const sp = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const hasExplicitParams =
    sp.has('u') || sp.has('w') || sp.has('a') || sp.has('g') || sp.has('d');

  const rawUnits = sp.get('u');
  const units: UnitSystem =
    rawUnits === 'kg' || rawUnits === 'lb'
      ? rawUnits
      : MUNCHI_CONFIG.defaultInputs.units;

  const rawWeight = sp.get('w');
  const parsedWeight =
    rawWeight !== null && rawWeight.trim() !== '' ? Number(rawWeight) : NaN;

  const input = normalizeInput({
    units,
    weight: Number.isFinite(parsedWeight)
      ? parsedWeight
      : MUNCHI_CONFIG.weightBounds[units].defaultValue,
    activity: (sp.get('a') ?? undefined) as ActivityLevel | undefined,
    goal: (sp.get('g') ?? undefined) as ProteinGoal | undefined,
    diet: (sp.get('d') ?? undefined) as DietPreference | undefined,
  });

  const utms: UtmParams = {};
  const src = sp.get('utm_source')?.trim();
  const med = sp.get('utm_medium')?.trim();
  const cam = sp.get('utm_campaign')?.trim();
  if (src) utms.utm_source = src.slice(0, 120);
  if (med) utms.utm_medium = med.slice(0, 120);
  if (cam) utms.utm_campaign = cam.slice(0, 120);

  return { input, utms, hasExplicitParams };
}

export function serializeCalculatorParams(
  input: ProteinCalculatorInput,
  utms: UtmParams = {}
): string {
  const sp = new URLSearchParams();
  sp.set('u', input.units);
  sp.set('w', String(input.weight));
  sp.set('a', input.activity);
  sp.set('g', input.goal);
  sp.set('d', input.diet);
  if (utms.utm_source) sp.set('utm_source', utms.utm_source);
  if (utms.utm_medium) sp.set('utm_medium', utms.utm_medium);
  if (utms.utm_campaign) sp.set('utm_campaign', utms.utm_campaign);
  return sp.toString();
}
