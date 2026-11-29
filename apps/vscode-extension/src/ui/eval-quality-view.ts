/**
 * Eval quality view model (presentation layer).
 */

import type {
  EvalItemSummary,
  EvalSummary,
} from '@ai-primitives-hub/core';

export interface EvalQualityItemView {
  itemId: string;
  kind: string;
  withSkillPercent: number;
  withoutSkillPercent: number | null;
  deltaPoints: number | null;
  previousDeltaPoints: number | null;
  blind: string | null;
  tokens: string;
  apiTime: string;
  models: string;
  harness: string;
  date: string;
  evalsRun: string;
  reportUrl: string | null;
  activation: string | null;
  framework: string;
  skillVersion: string | null;
  history: { iteration: number; date: string; skillVersion: string | null; withSkillPercent: number; withoutSkillPercent: number | null }[];
  caveat: string;
  trialsRange: string | null;
  evalCasesPath: string | null;
  evalCasesUrl: string | null;
}

export interface EvalQualityView {
  badge: { label: string; tooltip: string };
  items: EvalQualityItemView[];
}

/**
 * Transform an EvalSummary into a presentation-ready view model.
 * @param summary
 * @param context Optional context with repository URL and ref for building eval cases URLs
 */
/**
 * Format a signed number of points with + or − (U+2212).
 * @param points
 */
export function formatSignedPoints(points: number): string {
  if (points >= 0) {
    return `+${points}`;
  }

  return `−${Math.abs(points)}`; // U+2212 minus sign
}

/**
 *
 * @param summary
 * @param context Optional context with repository URL and ref for building eval cases URLs
 * @param context.repository
 * @param context.ref
 */
export function describeEvalQuality(
  summary: EvalSummary,
  context?: { repository?: string; ref?: string }
): EvalQualityView {
  const items = Object.entries(summary.items).map(([itemId, item]) => describeItem(itemId, item, context));

  const badge = describeBadge(items);

  return { badge, items };
}

function describeBadge(items: EvalQualityItemView[]): { label: string; tooltip: string } {
  if (items.length === 0) {
    return { label: 'Evaluated', tooltip: '' };
  }

  const first = items[0];
  let label: string;

  if (items.length === 1) {
    label = first.deltaPoints === null ? `Evaluated · ${first.withSkillPercent}% pass` : `Evaluated · ${formatSignedPoints(first.deltaPoints)} pts with skill`;
  } else {
    label = `Evaluated · ${items.length} primitives`;
  }

  // Tooltip: `skill-eval · gpt-6-luna · 2026-12-01 · 8 cases`
  const tooltip = `${first.framework} · ${first.models} · ${first.date} · ${first.evalsRun}`;

  return { label, tooltip };
}

function describeItem(
  itemId: string,
  item: EvalItemSummary,
  context?: { repository?: string; ref?: string }
): EvalQualityItemView {
  const { latest, history } = item;
  const withSkillPercent = Math.round(latest.passRate.withSkill * 100);
  const withoutSkillPercent =
    latest.passRate.withoutSkill === null ? null : Math.round(latest.passRate.withoutSkill * 100);
  const deltaPoints =
    withoutSkillPercent === null ? null : withSkillPercent - withoutSkillPercent;
  const previousDeltaPoints =
    latest.passRate.previous === null ? null : withSkillPercent - Math.round(latest.passRate.previous * 100);

  const blind = describeBlind(latest.blindComparison);
  const tokens = formatTokens(latest.usage.totalTokens);
  const apiTime = formatApiTime(latest.usage.durationSeconds);
  const models = latest.models.join(', ');
  const harness = latest.harness;
  const date = latest.date.split('T')[0]; // YYYY-MM-DD
  const evalsRun = `${latest.evalsRun} ${latest.evalsRun === 1 ? 'case' : 'cases'}`;
  const reportUrl = latest.reportUrl;
  const activation = describeActivation(latest.activation);

  const historyView = history.map((h) => ({
    iteration: h.iteration,
    date: h.date.split('T')[0],
    skillVersion: h.skillVersion,
    withSkillPercent: Math.round(h.passRateWithSkill * 100),
    withoutSkillPercent: h.passRateWithoutSkill === null ? null : Math.round(h.passRateWithoutSkill * 100)
  }));

  // Get the latest skill version from history (highest iteration)
  const latestHistoryEntry = history.length > 0
    ? history.reduce((latest, entry) => entry.iteration > latest.iteration ? entry : latest, history[0])
    : null;
  const skillVersion = latestHistoryEntry?.skillVersion ?? null;

  // Build caveat line
  const trialsPrefix = latest.trials ? `${latest.trials.count} trials` : 'Single trial';
  const activationPart = latest.activation ? '' : ' Skill triggering is not measured.';
  const caveat = `${trialsPrefix}, one model, LLM-graded.${activationPart} Prototype.`;

  // Build trials range line (if present)
  const trialsRange = describeTrialsRange(latest.trials);

  // Build eval cases path and URL
  const evalCasesPath = item.suite.path ?? null;
  let evalCasesUrl: string | null = null;
  if (evalCasesPath && context?.repository && context?.ref) {
    try {
      const repoUrl = new URL(context.repository);
      // Strip trailing .git or /
      const cleanRepo = context.repository.replace(/\.git\/?$/, '').replace(/\/$/, '');
      if (repoUrl.protocol === 'https:' && repoUrl.hostname === 'github.com') {
        evalCasesUrl = `${cleanRepo}/blob/${encodeURIComponent(context.ref)}/${evalCasesPath}`;
      }
    } catch {
      // Invalid URL, leave evalCasesUrl as null
    }
  }

  return {
    itemId,
    kind: item.kind,
    withSkillPercent,
    withoutSkillPercent,
    deltaPoints,
    previousDeltaPoints,
    blind,
    tokens,
    apiTime,
    models,
    harness,
    date,
    evalsRun,
    reportUrl,
    activation,
    framework: item.framework.name,
    skillVersion,
    history: historyView,
    caveat,
    trialsRange,
    evalCasesPath,
    evalCasesUrl
  };
}

function describeBlind(
  blind: { mode: 'baseline' | 'regression'; skillWins: number; otherWins: number; ties: number } | null
): string | null {
  if (!blind) {
    return null;
  }

  const mode = blind.mode === 'baseline' ? 'vs no skill' : 'vs previous version';
  const wins = blind.skillWins === 1 ? '1 win' : `${blind.skillWins} wins`;
  const losses = blind.otherWins === 1 ? '1 loss' : `${blind.otherWins} losses`;
  const ties = blind.ties === 1 ? '1 tie' : `${blind.ties} ties`;

  return `Blind comparison ${mode}: ${wins}, ${losses}, ${ties}`;
}

function formatTokens(total: number | null): string {
  if (total === null) {
    return 'n/a';
  }

  if (total >= 1_000_000) {
    return `${Math.round(total / 100_000) / 10}M tokens`;
  }

  if (total >= 1000) {
    return `${Math.round(total / 1000)}K tokens`;
  }

  return `${total} tokens`;
}

function formatApiTime(seconds: number | null): string {
  if (seconds === null) {
    return 'n/a';
  }

  const roundedSeconds = Math.round(seconds);
  const minutes = Math.floor(roundedSeconds / 60);
  const secs = roundedSeconds % 60;

  return `model API time ${minutes}m ${secs.toString().padStart(2, '0')}s`;
}

function describeActivation(
  activation: { shouldTrigger: { total: number; triggered: number }; shouldNotTrigger: { total: number; triggered: number } } | null | undefined
): string | null {
  if (!activation) {
    return null;
  }

  return (
    `Picked when it should: ${activation.shouldTrigger.triggered}/${activation.shouldTrigger.total} · `
    + `when it shouldn't: ${activation.shouldNotTrigger.triggered}/${activation.shouldNotTrigger.total}`
  );
}

function describeTrialsRange(
  trials: { count: number; passRateWithSkill: { min: number; max: number }; passRateWithoutSkill: { min: number; max: number } | null } | undefined
): string | null {
  if (!trials) {
    return null;
  }

  const withSkillMin = Math.round(trials.passRateWithSkill.min * 100);
  const withSkillMax = Math.round(trials.passRateWithSkill.max * 100);

  if (trials.passRateWithoutSkill === null) {
    // No without-skill data
    return `Across ${trials.count} trials: with skill ${withSkillMin}–${withSkillMax}%`;
  }

  const withoutSkillMin = Math.round(trials.passRateWithoutSkill.min * 100);
  const withoutSkillMax = Math.round(trials.passRateWithoutSkill.max * 100);

  return `Across ${trials.count} trials: with skill ${withSkillMin}–${withSkillMax}%, without ${withoutSkillMin}–${withoutSkillMax}%`;
}
