/**
 * Core mapping — convert skill-eval workspace data into EvalItemSummary.
 *
 * Maps benchmark.json, usage_summary.json, and iteration_config.json per the
 * task brief's mapping rules. Unknown numbers become null, never 0. This is
 * the pure core logic; the app layer reads files and feeds this function.
 * @module domain/evals/summarize-skill-eval
 */
import type {
  PrimitiveKind,
} from '../primitive/types';
import {
  RegistryError,
} from '../registry-error';
import type {
  EvalHistoryEntry,
  EvalItemSummary,
  EvalRunSummary,
} from './types';
import {
  validateActivationData,
} from './validate-eval-summary';

export interface SkillEvalIterationInput {
  iteration: number;
  benchmark: unknown;
  config?: unknown;
  usage?: unknown;
}

export interface SummarizeSkillEvalInput {
  kind: PrimitiveKind;
  framework: { name: string; version: string };
  harness: string;
  suite: { evalCount: number; sha256: string };
  reportUrl: string | null;
  iterations: SkillEvalIterationInput[];
  upToIteration?: number;
  activation?: unknown;
}

interface BenchmarkData {
  metadata: {
    skill_name?: string;
    skill_version?: string;
    timestamp: string;
    evals_run: number[];
  };
  runs?: {
    configuration: string;
    result: { pass_rate: number };
  }[];
  run_summary: {
    current_skill: {
      pass_rate: { mean: number };
    };
    without_skill?: {
      pass_rate: { mean: number };
    };
    previous_skill?: {
      pass_rate: { mean: number };
    };
    models: string[];
  };
  comparisons: {
    current_skill_wins?: number;
    without_skill_wins?: number;
    ties?: number;
    current_wins?: number;
    previous_wins?: number;
    regression_ties?: number;
  };
}

interface IterationConfig {
  baseline_iteration?: number;
}

interface UsageData {
  session: {
    models?: string[];
    total_tokens?: number;
    total_api_duration_ms?: number;
  };
}

/**
 *
 * @param input
 */
export function summarizeSkillEval(input: SummarizeSkillEvalInput): EvalItemSummary {
  // Filter iterations by upToIteration
  const filteredIterations = input.iterations.filter(
    (iter) => input.upToIteration === undefined || iter.iteration <= input.upToIteration
  );

  // Sort iterations ascending
  const sortedIterations = [...filteredIterations].sort((a, b) => a.iteration - b.iteration);

  if (sortedIterations.length === 0) {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: 'No iterations found'
    });
  }

  // Build history entries
  const history: EvalHistoryEntry[] = sortedIterations.map((iter) =>
    buildHistoryEntry(iter, sortedIterations)
  );

  // Latest is the highest iteration
  const latestIteration = sortedIterations.at(-1);
  if (!latestIteration) {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: 'No iterations found after filtering'
    });
  }
  const latest = buildRunSummary(latestIteration, sortedIterations, input.harness, input.reportUrl, input.activation);

  return {
    kind: input.kind,
    framework: input.framework,
    suite: input.suite,
    latest,
    history
  };
}

/**
 * Check if benchmark has ≥1 run with the given configuration.
 * @param benchmark
 * @param configuration
 */
function hasRunsForConfiguration(benchmark: BenchmarkData, configuration: string): boolean {
  if (!Array.isArray(benchmark.runs)) {
    return false;
  }
  return benchmark.runs.some((run) => run.configuration === configuration);
}

/**
 * Extract pass rates for an iteration, handling baseline fallback.
 * A configuration's pass-rate mean counts as present only if benchmark.runs
 * has ≥1 run with that configuration; otherwise fall through.
 * @param iter
 * @param allIterations
 */
function passRatesFor(
  iter: SkillEvalIterationInput,
  allIterations: SkillEvalIterationInput[]
): { withSkill: number; withoutSkill: number | null; previous: number | null } {
  const benchmark = iter.benchmark as BenchmarkData;
  const config = iter.config as IterationConfig | undefined;

  // Validate current_skill pass rate (required)
  const withSkill = benchmark.run_summary?.current_skill?.pass_rate?.mean;
  if (typeof withSkill !== 'number') {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: `Iteration ${iter.iteration}: missing run_summary.current_skill.pass_rate.mean`
    });
  }

  // Verify current_skill has actual runs
  if (!hasRunsForConfiguration(benchmark, 'current_skill')) {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: `iteration ${iter.iteration}: no current_skill runs in benchmark`
    });
  }

  // withoutSkill: try without_skill if it has runs, then baseline iteration, then null
  let withoutSkill: number | null = null;
  if (typeof benchmark.run_summary?.without_skill?.pass_rate?.mean === 'number'
    && hasRunsForConfiguration(benchmark, 'without_skill')) {
    withoutSkill = benchmark.run_summary.without_skill.pass_rate.mean;
  } else if (config?.baseline_iteration !== undefined) {
    const baselineIter = allIterations.find((i) => i.iteration === config.baseline_iteration);
    if (baselineIter) {
      const baselineBenchmark = baselineIter.benchmark as BenchmarkData;
      const baselineWithoutSkill = baselineBenchmark.run_summary?.without_skill?.pass_rate?.mean;
      if (typeof baselineWithoutSkill === 'number'
        && hasRunsForConfiguration(baselineBenchmark, 'without_skill')) {
        withoutSkill = baselineWithoutSkill;
      }
    }
  }

  // previous: try previous_skill pass rate if it has runs, otherwise null
  const previous = (typeof benchmark.run_summary?.previous_skill?.pass_rate?.mean === 'number'
    && hasRunsForConfiguration(benchmark, 'previous_skill'))
    ? benchmark.run_summary.previous_skill.pass_rate.mean
    : null;

  return { withSkill, withoutSkill, previous };
}

/**
 * Extract total tokens from usage data, returning null when unavailable.
 * @param usage
 */
function totalTokensOf(usage: UsageData | undefined): number | null {
  return typeof usage?.session?.total_tokens === 'number'
    ? usage.session.total_tokens
    : null;
}

function buildRunSummary(
  iter: SkillEvalIterationInput,
  allIterations: SkillEvalIterationInput[],
  harness: string,
  reportUrl: string | null,
  activationData?: unknown
): EvalRunSummary {
  const benchmark = iter.benchmark as BenchmarkData;
  const usage = iter.usage as UsageData | undefined;

  const { withSkill, withoutSkill, previous } = passRatesFor(iter, allIterations);

  // blindComparison: check for regression mode first (current_wins), then baseline mode
  // Only build when ALL required counts are present (never use 0 for missing)
  // Return null when the chosen mode's counts sum to 0
  let blindComparison: EvalRunSummary['blindComparison'] = null;
  const comparisons = benchmark.comparisons;
  if (typeof comparisons?.current_wins === 'number'
    && typeof comparisons?.previous_wins === 'number'
    && typeof comparisons?.regression_ties === 'number') {
    // Regression mode
    const sum = comparisons.current_wins + comparisons.previous_wins + comparisons.regression_ties;
    if (sum > 0) {
      blindComparison = {
        mode: 'regression',
        skillWins: comparisons.current_wins,
        otherWins: comparisons.previous_wins,
        ties: comparisons.regression_ties
      };
    }
  } else if (typeof comparisons?.current_skill_wins === 'number'
    && typeof comparisons?.without_skill_wins === 'number'
    && typeof comparisons?.ties === 'number') {
    // Baseline mode
    const sum = comparisons.current_skill_wins + comparisons.without_skill_wins + comparisons.ties;
    if (sum > 0) {
      blindComparison = {
        mode: 'baseline',
        skillWins: comparisons.current_skill_wins,
        otherWins: comparisons.without_skill_wins,
        ties: comparisons.ties
      };
    }
  }

  // models: run_summary.models if non-empty, otherwise usage.session.models, otherwise []
  let models: string[] = [];
  if (Array.isArray(benchmark.run_summary?.models) && benchmark.run_summary.models.length > 0) {
    models = benchmark.run_summary.models;
  } else if (Array.isArray(usage?.session?.models) && usage.session.models.length > 0) {
    models = usage.session.models;
  }

  // usage tokens and duration
  const totalTokens = totalTokensOf(usage);
  const durationSeconds = typeof usage?.session?.total_api_duration_ms === 'number'
    ? usage.session.total_api_duration_ms / 1000
    : null;

  // activation: validate and copy only shouldTrigger and shouldNotTrigger
  let activation: EvalRunSummary['activation'];
  if (activationData !== undefined) {
    // When activation is provided (not undefined), validate it strictly
    activation = validateActivationData(activationData);
  }

  const result: EvalRunSummary = {
    iteration: iter.iteration,
    date: benchmark.metadata.timestamp,
    evalsRun: benchmark.metadata.evals_run.length,
    harness,
    models,
    passRate: {
      withSkill,
      withoutSkill,
      previous
    },
    blindComparison,
    usage: {
      totalTokens,
      durationSeconds
    },
    reportUrl
  };

  if (activation !== undefined) {
    result.activation = activation;
  }

  return result;
}

function buildHistoryEntry(
  iter: SkillEvalIterationInput,
  allIterations: SkillEvalIterationInput[]
): EvalHistoryEntry {
  const benchmark = iter.benchmark as BenchmarkData;
  const usage = iter.usage as UsageData | undefined;

  const { withSkill, withoutSkill } = passRatesFor(iter, allIterations);
  const totalTokens = totalTokensOf(usage);

  const skillVersion = typeof benchmark.metadata?.skill_version === 'string'
    ? benchmark.metadata.skill_version
    : null;

  return {
    iteration: iter.iteration,
    date: benchmark.metadata.timestamp,
    skillVersion,
    evalsRun: benchmark.metadata.evals_run.length,
    passRateWithSkill: withSkill,
    passRateWithoutSkill: withoutSkill,
    totalTokens
  };
}
