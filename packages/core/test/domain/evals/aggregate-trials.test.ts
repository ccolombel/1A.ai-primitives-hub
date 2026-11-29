import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  aggregateTrials,
} from '../../../src/domain/evals/aggregate-trials';
import type {
  EvalItemSummary,
} from '../../../src/domain/evals/types';

describe('aggregateTrials', () => {
  const baseTrial = (passWithSkill: number, passWithoutSkill: number, date: string): EvalItemSummary => ({
    kind: 'skill',
    framework: { name: 'skill-eval', version: '1.0.0' },
    suite: { evalCount: 10, sha256: 'a'.repeat(64) },
    latest: {
      iteration: 3,
      date,
      evalsRun: 10,
      harness: 'claude-code',
      models: ['claude-sonnet-4.5'],
      passRate: {
        withSkill: passWithSkill,
        withoutSkill: passWithoutSkill,
        previous: null
      },
      blindComparison: {
        mode: 'baseline',
        skillWins: 5,
        otherWins: 2,
        ties: 3
      },
      usage: {
        totalTokens: 1000,
        durationSeconds: 10
      },
      reportUrl: 'https://example.com/report'
    },
    history: [
      {
        iteration: 1,
        date: '2026-11-01T10:00:00Z',
        skillVersion: '1.0.0',
        evalsRun: 10,
        passRateWithSkill: 0.8,
        passRateWithoutSkill: 0.6,
        totalTokens: 900
      },
      {
        iteration: 3,
        date,
        skillVersion: '1.0.0',
        evalsRun: 10,
        passRateWithSkill: passWithSkill,
        passRateWithoutSkill: passWithoutSkill,
        totalTokens: 1000
      }
    ]
  });

  it('aggregates three trials into means, summed comparisons and min/max', () => {
    const trial1 = baseTrial(0.88, 0.6, '2026-11-27T10:00:00Z');
    const trial2 = baseTrial(0.94, 0.83, '2026-11-27T11:00:00Z');
    const trial3 = baseTrial(0.79, 0.71, '2026-11-27T12:00:00Z');

    const result = aggregateTrials([trial1, trial2, trial3]);

    // Mean pass rates
    expect(result.latest.passRate.withSkill).toBeCloseTo(0.87, 4);
    expect(result.latest.passRate.withoutSkill).toBeCloseTo(0.7133, 4);
    expect(result.latest.passRate.previous).toBe(null);

    // Summed blind comparison
    expect(result.latest.blindComparison).toEqual({
      mode: 'baseline',
      skillWins: 15,
      otherWins: 6,
      ties: 9
    });

    // Summed usage
    expect(result.latest.usage.totalTokens).toBe(3000);
    expect(result.latest.usage.durationSeconds).toBe(30);

    // Latest date
    expect(result.latest.date).toBe('2026-11-27T12:00:00Z');

    // Trials field with min/max
    expect(result.latest.trials).toEqual({
      count: 3,
      passRateWithSkill: { min: 0.79, max: 0.94 },
      passRateWithoutSkill: { min: 0.6, max: 0.83 }
    });

    // Models is sorted union
    expect(result.latest.models).toEqual(['claude-sonnet-4.5']);

    // Other fields from first trial
    expect(result.latest.iteration).toBe(3);
    expect(result.latest.evalsRun).toBe(10);
    expect(result.latest.harness).toBe('claude-code');
    expect(result.latest.reportUrl).toBe('https://example.com/report');
    expect(result.suite).toEqual({ evalCount: 10, sha256: 'a'.repeat(64) });

    // History should be aggregated too
    expect(result.history).toHaveLength(2);
    expect(result.history[0].iteration).toBe(1);
    expect(result.history[0].passRateWithSkill).toBeCloseTo(0.8, 4);
    expect(result.history[0].passRateWithoutSkill).toBeCloseTo(0.6, 4);
    expect(result.history[0].totalTokens).toBe(2700);

    expect(result.history[1].iteration).toBe(3);
    expect(result.history[1].passRateWithSkill).toBeCloseTo(0.87, 4);
    expect(result.history[1].passRateWithoutSkill).toBeCloseTo(0.7133, 4);
  });

  it('one trial is returned unchanged with no trials field', () => {
    const trial = baseTrial(0.88, 0.6, '2026-11-27T10:00:00Z');

    const result = aggregateTrials([trial]);

    expect(result).toEqual(trial);
    expect(result.latest.trials).toBeUndefined();
  });

  it('mismatched evalsRun throws EVALS.INVALID_WORKSPACE', () => {
    const trial1 = baseTrial(0.88, 0.6, '2026-11-27T10:00:00Z');
    const trial2 = baseTrial(0.94, 0.83, '2026-11-27T11:00:00Z');
    trial2.latest.evalsRun = 12; // Different evalsRun

    expect(() => aggregateTrials([trial1, trial2])).toThrow(/evalsRun/);
  });
});
