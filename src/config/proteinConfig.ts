/**
 * Central configuration for Munchi's Protein Calculator, flavours, tips,
 * temporary promotional settings, and FAQ metadata.
 *
 * Keep secrets (RESEND_API_KEY, LEADS_ADMIN_PASSWORD) out of this file;
 * configure those on the server via environment variables (.env / AI Studio Secrets).
 */

export type UnitSystem = 'lb' | 'kg';

export type ActivityLevel =
  | 'sitting'
  | 'lightly_active'
  | 'active'
  | 'very_active';

export type ProteinGoal =
  | 'stay_healthy'
  | 'build_muscle'
  | 'lean_out'
  | 'endurance';

export type DietPreference = 'omnivore' | 'vegetarian' | 'vegan';

export interface MunchiFlavour {
  index: number;
  slug: string;
  name: string;
  ingredients: string;
  proteinGrams: number;
  singlePriceUsd: number;
  accentHex: string;
  recommendedFor: string;
}

export interface ProteinRangeRule {
  minGPerKg: number;
  maxGPerKg: number;
  rationale: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const MUNCHI_CONFIG = {
  brandName: 'Munchi',
  legalName: 'Munchi Foods',
  siteUrl: 'https://little-darkcyan-boar-13.hostingersite.com',
  supportEmail: 'hello@munchibars.com',
  supportPhone: '+1-555-019-2834',

  // Placeholders (no live email or checkout promo code wired yet)
  discountCode: '[DISCOUNT_CODE]',
  discountPercent: 10,
  fromEmail: '[FROM_EMAIL]',

  // Product & bundle economics (USD)
  barProteinGrams: 12,
  singlePriceUsd: 2.99,
  threePackPriceUsd: 7.48,
  threePackSavingsUsd: 1.49,

  // Weight & rounding constraints
  roundingIncrementGrams: 5,
  weightBounds: {
    lb: { min: 66, max: 550, step: 1, defaultValue: 160 },
    kg: { min: 30, max: 250, step: 0.5, defaultValue: 72 },
  },

  defaultInputs: {
    units: 'lb' as UnitSystem,
    weight: 160,
    activity: 'active' as ActivityLevel,
    goal: 'stay_healthy' as ProteinGoal,
    diet: 'omnivore' as DietPreference,
  },

  healthNote:
    "This is a general estimate, not medical advice. If you're pregnant, have a kidney condition or another health condition, check with a doctor or registered dietitian first.",
} as const;

export const MUNCHI_FLAVOURS: readonly MunchiFlavour[] = [
  {
    index: 0,
    slug: 'peanut-cocoa',
    name: 'Peanut Cocoa',
    ingredients: 'Peanuts, oats, dates, cocoa, pea protein, sea salt.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
    accentHex: '#b79474',
    recommendedFor: 'Post-strength training or an afternoon nutty boost',
  },
  {
    index: 1,
    slug: 'berry-oat',
    name: 'Berry Oat',
    ingredients: 'Oats, blueberries, raspberries, dates, pea protein, almonds.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
    accentHex: '#ab9ac4',
    recommendedFor: 'Morning commute or balanced mid-day snack',
  },
  {
    index: 2,
    slug: 'salted-caramel',
    name: 'Salted Caramel',
    ingredients: 'Dates, cashews, oats, pea protein, sea salt, vanilla.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
    accentHex: '#d1ad6c',
    recommendedFor: 'Pre-run carbs paired with steady plant protein',
  },
  {
    index: 3,
    slug: 'mint-chip',
    name: 'Mint Chip',
    ingredients: 'Oats, dark chocolate, almonds, pea protein, peppermint oil.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
    accentHex: '#94bdb4',
    recommendedFor: 'Refreshing afternoon pick-me-up without a sugar crash',
  },
  {
    index: 4,
    slug: 'strawberry',
    name: 'Strawberry',
    ingredients: 'Oats, strawberries, dates, cashews, pea protein, lemon.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
    accentHex: '#d396a7',
    recommendedFor: 'Light pre-workout bite or post-cardio snack',
  },
];

export const ACTIVITY_OPTIONS: ReadonlyArray<{
  id: ActivityLevel;
  label: string;
  detail: string;
}> = [
  {
    id: 'sitting',
    label: 'Mostly sitting',
    detail: 'Desk work and light daily movement',
  },
  {
    id: 'lightly_active',
    label: 'Lightly active',
    detail: 'Daily walks or 1–2 casual sessions a week',
  },
  {
    id: 'active',
    label: 'Active',
    detail: '3–5 workouts or runs a week',
  },
  {
    id: 'very_active',
    label: 'Very active or athlete',
    detail: '6+ workouts a week or demanding physical work',
  },
];

export const GOAL_OPTIONS: ReadonlyArray<{
  id: ProteinGoal;
  label: string;
  detail: string;
  suggestedFlavourIndices: [number, number, number];
}> = [
  {
    id: 'stay_healthy',
    label: 'Stay healthy',
    detail: 'Steady daily energy, recovery, and overall wellbeing',
    suggestedFlavourIndices: [1, 0, 3],
  },
  {
    id: 'build_muscle',
    label: 'Build muscle',
    detail: 'Support strength training and lean tissue repair',
    suggestedFlavourIndices: [0, 2, 1],
  },
  {
    id: 'lean_out',
    label: 'Lean out while keeping muscle',
    detail: 'Stay full and preserve strength while staying active',
    suggestedFlavourIndices: [3, 0, 4],
  },
  {
    id: 'endurance',
    label: 'Endurance training',
    detail: 'Fuel long runs, rides, swims, and consistent training blocks',
    suggestedFlavourIndices: [2, 4, 1],
  },
];

export const DIET_OPTIONS: ReadonlyArray<{
  id: DietPreference;
  label: string;
}> = [
  { id: 'omnivore', label: 'Omnivore' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
];

/**
 * Grams of protein per kilogram of body weight.
 * Stay healthy distinguishes activity level directly; performance goals use
 * evidence-aligned target bands regardless of diet choice.
 */
export const PROTEIN_RANGES: Record<
  ProteinGoal,
  Record<ActivityLevel, ProteinRangeRule>
> = {
  stay_healthy: {
    sitting: {
      minGPerKg: 0.8,
      maxGPerKg: 1.0,
      rationale: 'Baseline daily maintenance for mostly seated routines (0.8–1.0 g/kg).',
    },
    lightly_active: {
      minGPerKg: 0.9,
      maxGPerKg: 1.2,
      rationale: 'Steady daily foundation for light movement and walks (0.9–1.2 g/kg).',
    },
    active: {
      minGPerKg: 1.0,
      maxGPerKg: 1.4,
      rationale: 'Support regular 3–5×/week workouts and recovery (1.0–1.4 g/kg).',
    },
    very_active: {
      minGPerKg: 1.0,
      maxGPerKg: 1.4,
      rationale: 'Keep daily protein consistent around frequent movement (1.0–1.4 g/kg).',
    },
  },
  endurance: {
    sitting: {
      minGPerKg: 1.2,
      maxGPerKg: 1.6,
      rationale: 'Endurance recovery and tissue repair band (1.2–1.6 g/kg).',
    },
    lightly_active: {
      minGPerKg: 1.2,
      maxGPerKg: 1.6,
      rationale: 'Endurance recovery and tissue repair band (1.2–1.6 g/kg).',
    },
    active: {
      minGPerKg: 1.2,
      maxGPerKg: 1.6,
      rationale: 'Endurance recovery and tissue repair band (1.2–1.6 g/kg).',
    },
    very_active: {
      minGPerKg: 1.2,
      maxGPerKg: 1.6,
      rationale: 'Endurance recovery and tissue repair band (1.2–1.6 g/kg).',
    },
  },
  build_muscle: {
    sitting: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Strength-focused protein band to support muscle building (1.6–2.2 g/kg).',
    },
    lightly_active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Strength-focused protein band to support muscle building (1.6–2.2 g/kg).',
    },
    active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Strength-focused protein band to support muscle building (1.6–2.2 g/kg).',
    },
    very_active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Strength-focused protein band to support muscle building (1.6–2.2 g/kg).',
    },
  },
  lean_out: {
    sitting: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Higher protein intake helps preserve muscle and stay satisfied (1.6–2.2 g/kg).',
    },
    lightly_active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Higher protein intake helps preserve muscle and stay satisfied (1.6–2.2 g/kg).',
    },
    active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Higher protein intake helps preserve muscle and stay satisfied (1.6–2.2 g/kg).',
    },
    very_active: {
      minGPerKg: 1.6,
      maxGPerKg: 2.2,
      rationale: 'Higher protein intake helps preserve muscle and stay satisfied (1.6–2.2 g/kg).',
    },
  },
};

const GOAL_CORE_TIP: Record<ProteinGoal, string> = {
  stay_healthy:
    'Spread protein evenly across breakfast, lunch, dinner, and snacks so your energy stays steady instead of saving most of it for dinner.',
  build_muscle:
    'Aim for 25–40 g of protein within a couple of hours before or after strength sessions to give muscles steady amino acids for recovery.',
  lean_out:
    'Start your morning with 25–35 g of protein plus whole-food fibre to stay satisfied between meals while protecting hard-earned strength.',
  endurance:
    'Pair 12–25 g of protein with whole carbs like oats and fruit after long sessions to top up both glycogen and muscle repair.',
};

const DIET_TIPS: Record<DietPreference, [string, string]> = {
  omnivore: [
    'Anchor each main meal with 1–2 palm-sized protein foods (eggs, Greek yogurt, poultry, fish, tofu, or lentils) before adding sides.',
    'Keep a 12g cold-pressed Munchi bar in your bag to turn an afternoon slump or post-commute gap into an effortless protein win.',
  ],
  vegetarian: [
    'Combine dairy or soy staples (Greek yogurt, cottage cheese, eggs, edamame, paneer, or tempeh) with whole grains to hit 20–30 g per meal smoothly.',
    'Pair a 12g Munchi bar with a handful of roasted pumpkin seeds or milk-based latte for an easy 20g mid-afternoon snack.',
  ],
  vegan: [
    'Mix complementary plant proteins daily—think tofu/tempeh + brown rice, lentils + whole-grain toast, or pea-protein oats—to cover all essential amino acids.',
    'Boost snacks effortlessly: a 12g pea-protein Munchi bar plus fortified soy milk or hemp-sprinkled fruit adds 18–20 g with zero baking or chalky powder.',
  ],
};

export function getGoalAndDietTips(
  goal: ProteinGoal,
  diet: DietPreference
): [string, string, string] {
  const [dietTip1, dietTip2] = DIET_TIPS[diet];
  return [GOAL_CORE_TIP[goal], dietTip1, dietTip2];
}

export const CALCULATOR_FAQS: readonly FaqItem[] = [
  {
    question: 'How much daily protein do I actually need?',
    answer:
      'Most healthy adults do well around 0.8–1.4 g of protein per kilogram of body weight depending on activity level. Endurance athletes generally aim for 1.2–1.6 g/kg, while people lifting weights to build or keep muscle commonly target 1.6–2.2 g/kg.',
  },
  {
    question: 'Does eating plant-based or vegan change my protein target?',
    answer:
      'Your daily target stays in the same range, though combining varied plant proteins—like pea protein, oats, nuts, beans, tofu, and seeds—helps you get complete amino acids across the day.',
  },
  {
    question: 'How many Munchi bars fit into a balanced daily protein plan?',
    answer:
      'Each cold-pressed Munchi bar delivers 12g of plant protein from pea protein, oats, and nuts. Most people enjoy one bar as an easy afternoon snack or post-workout bridge alongside three protein-rich whole-food meals.',
  },
  {
    question: 'Why divide daily protein across 3–4 meals and snacks?',
    answer:
      'Spacing protein fairly evenly across breakfast, lunch, an afternoon snack, and dinner makes hitting higher targets much easier and keeps energy steady all day.',
  },
];
