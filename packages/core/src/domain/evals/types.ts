/**
 * Domain layer — Eval summary types.
 *
 * EvalSummary captures LLM evaluation results for a skill or other primitive,
 * including pass rates (with/without the skill, historical), blind comparison
 * wins, and usage metrics. Later tasks embed these summaries in deployment
 * manifests and show them in the VS Code extension.
 * @module domain/evals/types
 */

import type {
  PrimitiveKind,
} from '../primitive/types';

export interface EvalSummary {
  schemaVersion: 1;
  items: Record<string, EvalItemSummary>;
}

export interface EvalItemSummary {
  kind: PrimitiveKind;
  framework: { name: string; version: string };
  suite: { evalCount: number; sha256: string; path?: string };
  latest: EvalRunSummary;
  history: EvalHistoryEntry[];
}

export interface EvalRunSummary {
  iteration: number;
  date: string;
  evalsRun: number;
  harness: string;
  models: string[];
  passRate: {
    withSkill: number;
    withoutSkill: number | null;
    previous: number | null;
  };
  blindComparison: {
    mode: 'baseline' | 'regression';
    skillWins: number;
    otherWins: number;
    ties: number;
  } | null;
  usage: {
    totalTokens: number | null;
    durationSeconds: number | null;
  };
  reportUrl: string | null;
  activation?: {
    shouldTrigger: { total: number; triggered: number };
    shouldNotTrigger: { total: number; triggered: number };
  } | null;
  trials?: {
    count: number;
    passRateWithSkill: { min: number; max: number };
    passRateWithoutSkill: { min: number; max: number } | null;
  };
}

export interface EvalHistoryEntry {
  iteration: number;
  date: string;
  skillVersion: string | null;
  evalsRun: number;
  passRateWithSkill: number;
  passRateWithoutSkill: number | null;
  totalTokens: number | null;
}
