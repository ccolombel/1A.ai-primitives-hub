/**
 * Tests for eval quality view model (presentation layer).
 */

import * as assert from 'node:assert';
import type {
  EvalSummary,
} from '@ai-primitives-hub/core';
import {
  suite,
  test,
} from 'mocha';
import {
  describeEvalQuality,
} from '../../src/ui/eval-quality-view';

suite('describeEvalQuality', () => {
  test('badge label: one item with known delta', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.label, 'Evaluated · +34 pts with skill');
  });

  test('badge label: one item with unknown delta', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.label, 'Evaluated · 86% pass');
  });

  test('badge label: negative delta uses U+2212 minus sign', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.47, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 2, otherWins: 5, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.label, 'Evaluated · −5 pts with skill');
  });

  test('badge label: several items', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        },
        'skill-2': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 5, sha256: 'def456' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 5,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.75, withoutSkill: 0.6, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 3, otherWins: 1, ties: 1 },
            usage: { totalTokens: 500_000, durationSeconds: 300 },
            reportUrl: 'https://example.com/report2'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.label, 'Evaluated · 2 primitives');
  });

  test('tooltip format', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.tooltip, 'Eval results: share of checks met, 8 cases · gpt-6-luna, LLM-graded · 2026-12-01');
  });

  test('tooltip with multiple models', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna', 'claude-sonnet-4.5'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.badge.tooltip, 'Eval results: share of checks met, 8 cases · gpt-6-luna, claude-sonnet-4.5, LLM-graded · 2026-12-01');
  });

  test('tokens formatting: 1.2M', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].tokens, '1.2M tokens');
  });

  test('tokens formatting: 850K', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 850_000, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].tokens, '850K tokens');
  });

  test('tokens formatting: null becomes n/a', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].tokens, 'n/a');
  });

  test('apiTime formatting', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].apiTime, 'model API time 14m 05s');
  });

  test('apiTime formatting: null becomes n/a', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: null },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].apiTime, 'n/a');
  });

  test('apiTime formatting: rounds fractional seconds', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845.123 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].apiTime, 'model API time 14m 05s');
  });

  test('apiTime formatting: rounds up fractional seconds', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 59.6 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].apiTime, 'model API time 1m 00s');
  });

  test('blind comparison: baseline mode', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].blind, 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie');
  });

  test('blind comparison: regression mode', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: 0.8 },
            blindComparison: { mode: 'regression', skillWins: 5, otherWins: 2, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].blind, 'Blind comparison vs previous version: 5 wins, 2 losses, 1 tie');
  });

  test('blind comparison: pluralization with single values', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 1, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].blind, 'Blind comparison vs no skill: 1 win, 1 loss, 1 tie');
  });

  test('blind comparison: null when not provided', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].blind, null);
  });

  test('activation line format when present', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report',
            activation: {
              shouldTrigger: { total: 7, triggered: 7 },
              shouldNotTrigger: { total: 4, triggered: 0 }
            }
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].activation, "Picked when it should: 7/7 · when it shouldn't: 0/4");
  });

  test('activation line is null when not present', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].activation, null);
  });

  test('caveat mentions the trial count', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.87, withoutSkill: 0.71, previous: null },
            blindComparison: { mode: 'baseline', skillWins: 15, otherWins: 6, ties: 9 },
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report',
            trials: {
              count: 3,
              passRateWithSkill: { min: 0.79, max: 0.94 },
              passRateWithoutSkill: { min: 0.6, max: 0.83 }
            }
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.ok(result.items[0].caveat.startsWith('3 trials'));
  });

  test('history rows carry the skill version', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 2,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
            blindComparison: null,
            usage: { totalTokens: 1_234_567, durationSeconds: 845 },
            reportUrl: 'https://example.com/report'
          },
          history: [
            {
              iteration: 1,
              date: '2026-11-15T10:00:00Z',
              skillVersion: '0.1.0',
              evalsRun: 8,
              passRateWithSkill: 0.8,
              passRateWithoutSkill: 0.5,
              totalTokens: 1_000_000
            },
            {
              iteration: 2,
              date: '2026-11-20T15:00:00Z',
              skillVersion: '0.2.0',
              evalsRun: 8,
              passRateWithSkill: 0.83,
              passRateWithoutSkill: null,
              totalTokens: 1_100_000
            }
          ]
        }
      }
    };

    const result = describeEvalQuality(summary);

    assert.strictEqual(result.items[0].history.length, 2);
    assert.strictEqual(result.items[0].history[0].skillVersion, '0.1.0');
    assert.strictEqual(result.items[0].history[1].skillVersion, '0.2.0');
  });

  test('builds a GitHub blob URL at the release tag when path, repository, and ref are present', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123', path: 'evals/skill-eval.json' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary, {
      repository: 'https://github.com/owner/repo',
      ref: 'v1.0.0'
    });

    assert.strictEqual(result.items[0].evalCasesPath, 'evals/skill-eval.json');
    assert.strictEqual(result.items[0].evalCasesUrl, 'https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json');
  });

  test('no URL for a non-GitHub repository', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123', path: 'evals/skill-eval.json' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary, {
      repository: 'https://gitlab.com/owner/repo',
      ref: 'v1.0.0'
    });

    assert.strictEqual(result.items[0].evalCasesPath, 'evals/skill-eval.json');
    assert.strictEqual(result.items[0].evalCasesUrl, null);
  });

  test('no URL when ref is missing', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123', path: 'evals/skill-eval.json' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary, {
      repository: 'https://github.com/owner/repo'
    });

    assert.strictEqual(result.items[0].evalCasesPath, 'evals/skill-eval.json');
    assert.strictEqual(result.items[0].evalCasesUrl, null);
  });

  test('path is null when suite.path is not present', () => {
    const summary: EvalSummary = {
      schemaVersion: 1,
      items: {
        'skill-1': {
          kind: 'skill',
          framework: { name: 'skill-eval', version: '1.0.0' },
          suite: { evalCount: 8, sha256: 'abc123' },
          latest: {
            iteration: 1,
            date: '2026-12-01T12:00:00Z',
            evalsRun: 8,
            harness: 'gpt-6-luna',
            models: ['gpt-6-luna'],
            passRate: { withSkill: 0.86, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = describeEvalQuality(summary, {
      repository: 'https://github.com/owner/repo',
      ref: 'v1.0.0'
    });

    assert.strictEqual(result.items[0].evalCasesPath, null);
    assert.strictEqual(result.items[0].evalCasesUrl, null);
  });
});

suite('describeEvalQuality: numbers for the charts and the badge', () => {
  type Item = EvalSummary['items'][string];

  const v020 = (): Item => ({
    kind: 'skill',
    framework: { name: 'skill-eval', version: 'skill-eval 2b78340' },
    suite: { evalCount: 8, sha256: 'abc', path: 'evals/skills/green-code-skill/evals.json' },
    latest: {
      iteration: 2,
      date: '2026-11-27T20:06:26Z',
      evalsRun: 8,
      harness: 'copilot-cli 1.0.106',
      models: ['gpt-6-luna'],
      passRate: { withSkill: 0.9542, withoutSkill: 0.7146, previous: 0.8708 },
      blindComparison: { mode: 'regression', skillWins: 15, otherWins: 9, ties: 0 },
      usage: { totalTokens: 13_221_857, durationSeconds: 2345.953 },
      reportUrl: 'https://example.com/report/',
      trials: { count: 3, passRateWithSkill: { min: 0.9437, max: 0.9688 }, passRateWithoutSkill: { min: 0.6, max: 0.8313 } },
      activation: { shouldTrigger: { total: 18, triggered: 15 }, shouldNotTrigger: { total: 18, triggered: 0 } }
    },
    history: [
      { iteration: 1, date: '2026-11-27T19:22:25Z', skillVersion: '0.1.0', evalsRun: 8, passRateWithSkill: 0.8708, passRateWithoutSkill: 0.7146, totalTokens: 16_655_906 },
      { iteration: 2, date: '2026-11-27T20:06:26Z', skillVersion: '0.2.0', evalsRun: 8, passRateWithSkill: 0.9542, passRateWithoutSkill: 0.7146, totalTokens: 13_221_857 }
    ]
  });

  const view = (item: Item, extra: Record<string, Item> = {}) =>
    describeEvalQuality({ schemaVersion: 1, items: { 'green-code-skill': item, ...extra } });

  test('range carries the mean and the lowest and highest trial, in percent', () => {
    const item = view(v020()).items[0];
    assert.deepStrictEqual(item.range, {
      withSkill: { mean: 95, min: 94, max: 97 },
      withoutSkill: { mean: 71, min: 60, max: 83 },
      trialsCount: 3
    });
  });

  test('range without trials uses the mean as lowest and highest', () => {
    const base = v020();
    const { trials: _trials, ...latest } = base.latest;
    const item = view({ ...base, latest }).items[0];
    assert.deepStrictEqual(item.range, {
      withSkill: { mean: 95, min: 95, max: 95 },
      withoutSkill: { mean: 71, min: 71, max: 71 },
      trialsCount: null
    });
  });

  test('range has no without-skill row when there is no without-skill score', () => {
    const base = v020();
    const item = view({ ...base, latest: { ...base.latest, passRate: { ...base.latest.passRate, withoutSkill: null } } }).items[0];
    assert.strictEqual(item.range.withoutSkill, null);
  });

  test('activation and blind comparison counts are passed through', () => {
    const item = view(v020()).items[0];
    assert.deepStrictEqual(item.activationCounts, { should: { triggered: 15, total: 18 }, shouldNot: { triggered: 0, total: 18 } });
    assert.deepStrictEqual(item.blindCounts, { mode: 'regression', skillWins: 15, otherWins: 9, ties: 0 });
  });

  test('activation counts are null when triggering was not measured', () => {
    const base = v020();
    const item = view({ ...base, latest: { ...base.latest, activation: null } }).items[0];
    assert.strictEqual(item.activationCounts, null);
  });

  test('previous carries its percent and the previous skill version', () => {
    assert.deepStrictEqual(view(v020()).items[0].previous, { percent: 87, label: 'v0.1.0' });
  });

  test('previous is labelled "previous version" when that entry has no skill version', () => {
    const base = v020();
    const history = [{ ...base.history[0], skillVersion: null }, base.history[1]];
    assert.deepStrictEqual(view({ ...base, history }).items[0].previous, { percent: 87, label: 'previous version' });
  });

  test('previous is null without a previous score', () => {
    const base = v020();
    const item = view({ ...base, latest: { ...base.latest, passRate: { ...base.latest.passRate, previous: null } } }).items[0];
    assert.strictEqual(item.previous, null);
  });

  test('history is oldest first', () => {
    const base = v020();
    const item = view({ ...base, history: [base.history[1], base.history[0]] }).items[0];
    assert.deepStrictEqual(item.history.map((h) => h.skillVersion), ['0.1.0', '0.2.0']);
  });

  test('axis starts at 50% when every value is at least 50%', () => {
    assert.strictEqual(view(v020()).items[0].axisMin, 50);
  });

  test('axis starts at the nearest lower ten below the smallest value', () => {
    const base = v020();
    const latest = {
      ...base.latest,
      passRate: { ...base.latest.passRate, withoutSkill: 0.35 },
      trials: { count: 3, passRateWithSkill: { min: 0.9437, max: 0.9688 }, passRateWithoutSkill: { min: 0.31, max: 0.4 } }
    };
    assert.strictEqual(view({ ...base, latest }).items[0].axisMin, 30);
  });

  test('badge carries both percents, an aria label and a tooltip that names evals', () => {
    const badge = view(v020()).badge;
    assert.strictEqual(badge.withSkillPercent, 95);
    assert.strictEqual(badge.withoutSkillPercent, 71);
    assert.strictEqual(badge.ariaLabel, 'Evaluated: 71% of checks met without the skill, 95% with it');
    assert.strictEqual(badge.tooltip, 'Eval results: share of checks met, 8 cases × 3 trials · gpt-6-luna, LLM-graded · 2026-11-27');
  });

  test('badge without a without-skill score has only the with-skill percent', () => {
    const base = v020();
    const badge = view({ ...base, latest: { ...base.latest, passRate: { ...base.latest.passRate, withoutSkill: null } } }).badge;
    assert.strictEqual(badge.withSkillPercent, 95);
    assert.strictEqual(badge.withoutSkillPercent, null);
    assert.strictEqual(badge.ariaLabel, 'Evaluated: 95% of checks met with the skill');
  });

  test('badge for several items has no percents', () => {
    const badge = view(v020(), { other: v020() }).badge;
    assert.strictEqual(badge.withSkillPercent, null);
    assert.strictEqual(badge.withoutSkillPercent, null);
    assert.strictEqual(badge.ariaLabel, 'Evaluated · 2 primitives');
  });
});
