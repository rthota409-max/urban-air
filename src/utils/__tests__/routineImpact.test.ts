import { describe, expect, it } from 'vitest';
import {
  buildSmartVentilationGuidance,
  calculateCommunityImpact,
  calculatePersonalImpact,
  type RoutineSwapsState,
} from '../routineImpact';

const NO_SWAPS: RoutineSwapsState = {
  commute: false,
  cleaning: false,
  cooking: false,
  exercise: false,
  ventilation: false,
};

describe('calculatePersonalImpact', () => {
  it('returns zero savings when no swaps and no purifier are active', () => {
    const res = calculatePersonalImpact(40, NO_SWAPS, false);
    expect(res.beforeUgPerDay).toBe(res.afterUgPerDay);
    expect(res.savedUgPerDay).toBe(0);
    expect(res.reductionPercent).toBe(0);
    expect(res.cigarettesAvoided90d).toBe(0);
  });

  it('reduces inhaled PM2.5 and calculates 90-day cigarette-equivalents when swaps are active', () => {
    const active: RoutineSwapsState = {
      commute: true,
      cleaning: true,
      cooking: true,
      exercise: true,
      ventilation: false,
    };
    const lowAqi = calculatePersonalImpact(12, active, false);
    const highAqi = calculatePersonalImpact(180, active, false);

    expect(lowAqi.afterUgPerDay).toBeLessThan(lowAqi.beforeUgPerDay);
    expect(lowAqi.reductionPercent).toBeGreaterThan(30);
    expect(lowAqi.cigarettesAvoided90d).toBeGreaterThan(0);

    // High-smog cities yield proportionally higher absolute savings
    expect(highAqi.savedUgPerDay).toBeGreaterThan(lowAqi.savedUgPerDay);
    expect(highAqi.cigarettesAvoided90d).toBeGreaterThan(
      lowAqi.cigarettesAvoided90d
    );
  });

  it('applies additional indoor reduction when air purifier is owned', () => {
    const withoutPurifier = calculatePersonalImpact(60, NO_SWAPS, false);
    const withPurifier = calculatePersonalImpact(60, NO_SWAPS, true);

    expect(withPurifier.afterUgPerDay).toBeLessThan(
      withoutPurifier.afterUgPerDay
    );
    expect(withPurifier.savedUgPerDay).toBeGreaterThan(0);
  });
});

describe('calculateCommunityImpact', () => {
  it('returns zero community impact when 0 emission-reducing swaps are active', () => {
    const personalOnly: RoutineSwapsState = {
      ...NO_SWAPS,
      exercise: true,
      ventilation: true,
    };
    const res = calculateCommunityImpact(120, personalOnly);
    expect(res.hasEmissionSwaps).toBe(false);
    expect(res.co2AvoidedKg).toBe(0);
    expect(res.pm25PreventedKg).toBe(0);
    expect(res.carsRemoved).toBe(0);
  });

  it('does not inflate community emissions when toggling Exercise Timing or Ventilation', () => {
    const base = calculateCommunityImpact(120, {
      ...NO_SWAPS,
      commute: true,
      cooking: true,
    });
    const withPersonal = calculateCommunityImpact(120, {
      commute: true,
      cooking: true,
      cleaning: false,
      exercise: true,
      ventilation: true,
    });

    expect(withPersonal.co2AvoidedKg).toBe(base.co2AvoidedKg);
    expect(withPersonal.pm25PreventedKg).toBe(base.pm25PreventedKg);
    expect(withPersonal.carsRemoved).toBe(base.carsRemoved);
  });

  it('scales realistically across 10 to 500 families for Commute + Cooking', () => {
    const swaps: RoutineSwapsState = {
      ...NO_SWAPS,
      commute: true,
      cooking: true,
    };
    const rwa120 = calculateCommunityImpact(120, swaps);
    expect(rwa120.hasEmissionSwaps).toBe(true);
    expect(rwa120.co2AvoidedKg).toBeGreaterThanOrEqual(18000);
    expect(rwa120.co2AvoidedKg).toBeLessThanOrEqual(28000);
    expect(rwa120.pm25PreventedKg).toBeGreaterThanOrEqual(2.0);
    expect(rwa120.pm25PreventedKg).toBeLessThanOrEqual(3.5);
    expect(Number.isInteger(rwa120.carsRemoved)).toBe(true);
    expect(rwa120.carsRemoved).toBeGreaterThan(0);

    const rwa500 = calculateCommunityImpact(500, swaps);
    const rwa10 = calculateCommunityImpact(10, swaps);
    expect(rwa500.co2AvoidedKg).toBeGreaterThan(rwa120.co2AvoidedKg);
    expect(rwa10.co2AvoidedKg).toBeLessThan(rwa120.co2AvoidedKg);
  });
});

describe('buildSmartVentilationGuidance', () => {
  it('avoids nested parentheses in clean-window detail copy', () => {
    const guide = buildSmartVentilationGuidance({
      startLabel: '1 PM',
      endLabel: '4 PM',
      avgAqi: 38,
      isHighPollution: false,
      summaryText: 'Best air right now (next lowest window: 1 PM – 4 PM)',
    });
    expect(guide.isHighPollution).toBe(false);
    expect(guide.detail).not.toContain('((');
    expect(guide.detail).toContain('1 PM to 4 PM');
  });
});
