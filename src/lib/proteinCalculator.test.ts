import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateProteinPlan,
  lbToKg,
  parseCalculatorParams,
  roundToNearest5,
  serializeCalculatorParams,
} from './proteinCalculator.ts';

test('rounds midpoint targets cleanly to nearest 5 grams', () => {
  assert.equal(roundToNearest5(62.4), 60);
  assert.equal(roundToNearest5(62.5), 65);
  assert.equal(roundToNearest5(118), 120);
  assert.equal(roundToNearest5(2), 5);
});

test('Stay healthy + mostly sitting uses 0.8–1.0 g/kg band', () => {
  const res = calculateProteinPlan({
    units: 'kg',
    weight: 70,
    activity: 'sitting',
    goal: 'stay_healthy',
    diet: 'omnivore',
  });

  assert.equal(res.minGPerKg, 0.8);
  assert.equal(res.maxGPerKg, 1.0);
  assert.equal(res.minGrams, 56);
  assert.equal(res.maxGrams, 70);
  // Midpoint = 0.9 * 70 = 63g -> rounds to nearest 5 = 65g
  assert.equal(res.targetGrams, 65);
});

test('Stay healthy + active uses 1.0–1.4 g/kg band', () => {
  const res = calculateProteinPlan({
    units: 'kg',
    weight: 75,
    activity: 'active',
    goal: 'stay_healthy',
    diet: 'vegetarian',
  });

  assert.equal(res.minGPerKg, 1.0);
  assert.equal(res.maxGPerKg, 1.4);
  assert.equal(res.minGrams, 75);
  assert.equal(res.maxGrams, 105);
  // Midpoint = 1.2 * 75 = 90g
  assert.equal(res.targetGrams, 90);
});

test('Endurance training uses 1.2–1.6 g/kg band', () => {
  const res = calculateProteinPlan({
    units: 'kg',
    weight: 65,
    activity: 'active',
    goal: 'endurance',
    diet: 'vegan',
  });

  assert.equal(res.minGPerKg, 1.2);
  assert.equal(res.maxGPerKg, 1.6);
  assert.equal(res.minGrams, 78);
  assert.equal(res.maxGrams, 104);
  // Midpoint = 1.4 * 65 = 91g -> rounds to 90g
  assert.equal(res.targetGrams, 90);
});

test('Build muscle and lean out use 1.6–2.2 g/kg band and convert lb accurately', () => {
  const weightLb = 165;
  const expectedKg = lbToKg(weightLb); // ~74.84 kg
  const muscle = calculateProteinPlan({
    units: 'lb',
    weight: weightLb,
    activity: 'active',
    goal: 'build_muscle',
    diet: 'omnivore',
  });
  const leanOut = calculateProteinPlan({
    units: 'lb',
    weight: weightLb,
    activity: 'active',
    goal: 'lean_out',
    diet: 'omnivore',
  });

  assert.equal(muscle.minGPerKg, 1.6);
  assert.equal(muscle.maxGPerKg, 2.2);
  // Midpoint = 1.9 * 74.8427 = 142.2g -> rounds to 140g
  assert.equal(muscle.targetGrams, roundToNearest5(1.9 * expectedKg));
  assert.equal(leanOut.targetGrams, muscle.targetGrams);
});

test('Diet preference tailors tips only and never alters protein maths', () => {
  const base = {
    units: 'lb' as const,
    weight: 160,
    activity: 'active' as const,
    goal: 'build_muscle' as const,
  };

  const omni = calculateProteinPlan({ ...base, diet: 'omnivore' });
  const veg = calculateProteinPlan({ ...base, diet: 'vegetarian' });
  const vegan = calculateProteinPlan({ ...base, diet: 'vegan' });

  assert.equal(omni.targetGrams, veg.targetGrams);
  assert.equal(omni.targetGrams, vegan.targetGrams);
  assert.equal(omni.minGrams, vegan.minGrams);
  assert.equal(omni.maxGrams, vegan.maxGrams);
  assert.notEqual(omni.tips[1], vegan.tips[1]);
});

test('Sample day meals sum to daily target and include 12g Munchi bar percentage', () => {
  const res = calculateProteinPlan({
    units: 'lb',
    weight: 160,
    activity: 'active',
    goal: 'stay_healthy',
    diet: 'omnivore',
  });

  const totalSample = res.sampleDay.reduce((sum, s) => sum + s.grams, 0);
  const munchiSlot = res.sampleDay.find((s) => s.isMunchiBar);

  assert.equal(totalSample, res.targetGrams);
  assert.ok(munchiSlot);
  assert.equal(munchiSlot.grams, 12);
  assert.equal(res.munchiBarPercent, Math.round((12 / res.targetGrams) * 100));
  assert.equal(res.perMealMinGrams, Math.round(res.targetGrams / 4));
  assert.equal(res.perMealMaxGrams, Math.round(res.targetGrams / 3));
});

test('URL parameters serialize and parse round-trip while preserving UTMs', () => {
  const qs = serializeCalculatorParams(
    {
      units: 'kg',
      weight: 68.5,
      activity: 'very_active',
      goal: 'endurance',
      diet: 'vegan',
    },
    {
      utm_source: 'instagram',
      utm_medium: 'story',
      utm_campaign: 'spring_fuel',
    }
  );

  const parsed = parseCalculatorParams(`?${qs}`);
  assert.equal(parsed.hasExplicitParams, true);
  assert.deepEqual(parsed.input, {
    units: 'kg',
    weight: 68.5,
    activity: 'very_active',
    goal: 'endurance',
    diet: 'vegan',
  });
  assert.deepEqual(parsed.utms, {
    utm_source: 'instagram',
    utm_medium: 'story',
    utm_campaign: 'spring_fuel',
  });
});
