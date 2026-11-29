/**
 * Aggregate multiple trial runs into a single EvalItemSummary.
 *
 * With one trial, returns it unchanged. With N ≥ 2, computes means,
 * sums comparisons and usage, and tracks min/max pass rates.
 * @module domain/evals/aggregate-trials
 */

import {
  RegistryError,
} from '../registry-error';
import type {
  EvalHistoryEntry,
  EvalItemSummary,
  EvalRunSummary,
} from './types';

/**
 * Aggregate multiple trials of the same skill eval into one summary.
 *
 * With one trial, returns it unchanged with no trials field.
 * With N ≥ 2 trials, validates consistency and computes:
 * - Mean pass rates
 * - Summed blind comparison counts
 * - Summed usage
 * - Sorted union of models
 * - Latest date
 * - Min/max pass rates in the trials field
 * @param trials - Array of trial summaries to aggregate
 * @throws {RegistryError} EVALS.INVALID_WORKSPACE when trials have mismatched metadata
 */
export function aggregateTrials(trials: EvalItemSummary[]): EvalItemSummary {
  if (trials.length === 0) {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: 'No trials provided'
    });
  }

  // Single trial: return unchanged with no trials field
  if (trials.length === 1) {
    return trials[0];
  }

  // Multiple trials: validate consistency
  const first = trials[0];
  for (let i = 1; i < trials.length; i++) {
    const trial = trials[i];

    if (trial.latest.iteration !== first.latest.iteration) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `Trials have mismatched iteration: ${first.latest.iteration} vs ${trial.latest.iteration}`
      });
    }

    if (trial.latest.evalsRun !== first.latest.evalsRun) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `Trials have mismatched evalsRun: ${first.latest.evalsRun} vs ${trial.latest.evalsRun}`
      });
    }

    if (trial.suite.sha256 !== first.suite.sha256) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `Trials have mismatched suite.sha256: ${first.suite.sha256} vs ${trial.suite.sha256}`
      });
    }

    const firstMode = first.latest.blindComparison?.mode;
    const trialMode = trial.latest.blindComparison?.mode;
    if (firstMode !== trialMode) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `Trials have mismatched blindComparison.mode: ${firstMode} vs ${trialMode}`
      });
    }
  }

  // Aggregate latest run
  const aggregatedLatest = aggregateRunSummaries(trials.map((t) => t.latest));

  // Aggregate history by iteration
  const aggregatedHistory = aggregateHistoryByIteration(trials.map((t) => t.history));

  // Build result
  return {
    kind: first.kind,
    framework: first.framework,
    suite: first.suite,
    latest: aggregatedLatest,
    history: aggregatedHistory
  };
}

/**
 * Aggregate multiple EvalRunSummary objects.
 * @param runs
 */
function aggregateRunSummaries(runs: EvalRunSummary[]): EvalRunSummary {
  const first = runs[0];

  // Compute mean pass rates
  const withSkillSum = runs.reduce((sum, r) => sum + r.passRate.withSkill, 0);
  const withSkillMean = withSkillSum / runs.length;

  // withoutSkill: mean of non-null values, or null if any is null
  let withoutSkillMean: number | null;
  const withoutSkillValues = runs.map((r) => r.passRate.withoutSkill).filter((v): v is number => v !== null);
  withoutSkillMean = withoutSkillValues.length === runs.length ? withoutSkillValues.reduce((sum, v) => sum + v, 0) / runs.length : null;

  // previous: mean of non-null values, or null if any is null
  let previousMean: number | null;
  const previousValues = runs.map((r) => r.passRate.previous).filter((v): v is number => v !== null);
  previousMean = previousValues.length === runs.length ? previousValues.reduce((sum, v) => sum + v, 0) / runs.length : null;

  // blindComparison: summed counts, or null if any trial is null
  let blindComparison: EvalRunSummary['blindComparison'];
  if (runs.every((r) => r.blindComparison !== null)) {
    const mode = first.blindComparison!.mode;
    const summedSkillWins = runs.reduce((sum, r) => sum + r.blindComparison!.skillWins, 0);
    const summedOtherWins = runs.reduce((sum, r) => sum + r.blindComparison!.otherWins, 0);
    const summedTies = runs.reduce((sum, r) => sum + r.blindComparison!.ties, 0);
    blindComparison = {
      mode,
      skillWins: summedSkillWins,
      otherWins: summedOtherWins,
      ties: summedTies
    };
  } else {
    blindComparison = null;
  }

  // usage: summed tokens and duration, or null if any trial is null
  let totalTokens: number | null;
  totalTokens = runs.every((r) => r.usage.totalTokens !== null) ? runs.reduce((sum, r) => sum + r.usage.totalTokens!, 0) : null;

  let durationSeconds: number | null;
  durationSeconds = runs.every((r) => r.usage.durationSeconds !== null) ? runs.reduce((sum, r) => sum + r.usage.durationSeconds!, 0) : null;

  // models: sorted union
  const modelsSet = new Set<string>();
  runs.forEach((r) => r.models.forEach((m) => modelsSet.add(m)));
  const models = Array.from(modelsSet).sort();

  // date: latest
  const dates = runs.map((r) => r.date);
  const latestDate = dates.sort().reverse()[0];

  // activation: from first trial (if present)
  const activation = first.activation;

  // Compute trials min/max
  const withSkillRates = runs.map((r) => r.passRate.withSkill);
  const withSkillMin = Math.min(...withSkillRates);
  const withSkillMax = Math.max(...withSkillRates);

  let withoutSkillMinMax: { min: number; max: number } | null;
  if (withoutSkillMean === null) {
    withoutSkillMinMax = null;
  } else {
    const withoutSkillRates = runs.map((r) => r.passRate.withoutSkill).filter((v): v is number => v !== null);
    withoutSkillMinMax = {
      min: Math.min(...withoutSkillRates),
      max: Math.max(...withoutSkillRates)
    };
  }

  const result: EvalRunSummary = {
    iteration: first.iteration,
    date: latestDate,
    evalsRun: first.evalsRun,
    harness: first.harness,
    models,
    passRate: {
      withSkill: withSkillMean,
      withoutSkill: withoutSkillMean,
      previous: previousMean
    },
    blindComparison,
    usage: {
      totalTokens,
      durationSeconds
    },
    reportUrl: first.reportUrl,
    trials: {
      count: runs.length,
      passRateWithSkill: { min: withSkillMin, max: withSkillMax },
      passRateWithoutSkill: withoutSkillMinMax
    }
  };

  if (activation !== undefined) {
    result.activation = activation;
  }

  return result;
}

/**
 * Aggregate history entries by iteration number.
 * @param histories
 */
function aggregateHistoryByIteration(histories: EvalHistoryEntry[][]): EvalHistoryEntry[] {
  if (histories.length === 0) {
    return [];
  }

  // Find all unique iteration numbers across all histories
  const iterationSet = new Set<number>();
  histories.forEach((history) => {
    history.forEach((entry) => iterationSet.add(entry.iteration));
  });
  const iterations = Array.from(iterationSet).sort((a, b) => a - b);

  // Validate: every trial must have entries for the same iterations
  for (const iteration of iterations) {
    const trialsWithIteration = histories.filter((h) => h.some((e) => e.iteration === iteration));
    if (trialsWithIteration.length !== histories.length) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `Not all trials have history entry for iteration ${iteration}`
      });
    }
  }

  // Aggregate each iteration
  return iterations.map((iteration) => {
    const entries = histories.map((h) => h.find((e) => e.iteration === iteration)!);
    return aggregateHistoryEntries(entries);
  });
}

/**
 * Aggregate multiple history entries for the same iteration.
 * @param entries
 */
function aggregateHistoryEntries(entries: EvalHistoryEntry[]): EvalHistoryEntry {
  const first = entries[0];

  // Mean pass rates
  const withSkillSum = entries.reduce((sum, e) => sum + e.passRateWithSkill, 0);
  const withSkillMean = withSkillSum / entries.length;

  // withoutSkill: mean of non-null values, or null if any is null
  let withoutSkillMean: number | null;
  const withoutSkillValues = entries.map((e) => e.passRateWithoutSkill).filter((v): v is number => v !== null);
  withoutSkillMean = withoutSkillValues.length === entries.length ? withoutSkillValues.reduce((sum, v) => sum + v, 0) / entries.length : null;

  // totalTokens: summed, or null if any is null
  let totalTokens: number | null;
  const tokenValues = entries.map((e) => e.totalTokens).filter((v): v is number => v !== null);
  totalTokens = tokenValues.length === entries.length ? tokenValues.reduce((sum, v) => sum + v, 0) : null;

  // date: latest
  const dates = entries.map((e) => e.date);
  const latestDate = dates.sort().reverse()[0];

  return {
    iteration: first.iteration,
    date: latestDate,
    skillVersion: first.skillVersion,
    evalsRun: first.evalsRun,
    passRateWithSkill: withSkillMean,
    passRateWithoutSkill: withoutSkillMean,
    totalTokens
  };
}
