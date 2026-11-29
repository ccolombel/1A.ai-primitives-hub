import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  summarizeSkillEval,
  type SummarizeSkillEvalInput,
} from '../../../src/domain/evals/summarize-skill-eval';

describe('summarizeSkillEval', () => {
  const baseIterationInput = (iteration: number) => ({
    iteration,
    benchmark: {
      metadata: {
        skill_name: 'test-skill',
        skill_version: '1.0.0',
        timestamp: '2026-04-16T10:45:30Z',
        evals_run: [1, 2, 3, 4, 5, 6, 7, 8]
      },
      runs: [
        { configuration: 'current_skill', result: { pass_rate: 0.85 } },
        { configuration: 'current_skill', result: { pass_rate: 0.83 } },
        { configuration: 'without_skill', result: { pass_rate: 0.35 } },
        { configuration: 'without_skill', result: { pass_rate: 0.33 } }
      ],
      run_summary: {
        current_skill: {
          pass_rate: { mean: 0.85, stddev: 0.05, min: 0.8, max: 0.9 }
        },
        without_skill: {
          pass_rate: { mean: 0.35, stddev: 0.08, min: 0.28, max: 0.45 }
        },
        models: ['gpt-5.5']
      },
      comparisons: {
        current_skill_wins: 5,
        without_skill_wins: 1,
        ties: 2
      }
    },
    usage: {
      schema_version: 1,
      source: 'copilot-cli',
      eval_count: 8,
      session: {
        models: ['gpt-5.5'],
        total_tokens: 1200,
        total_api_duration_ms: 5000
      }
    }
  });

  it('baseline iteration maps pass rates, baseline wins and tokens', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'a'.repeat(64) },
      reportUrl: null,
      iterations: [baseIterationInput(1)]
    };

    const result = summarizeSkillEval(input);

    expect(result.kind).toBe('skill');
    expect(result.framework).toEqual({ name: 'skill-eval', version: '1.0.0' });
    expect(result.suite).toEqual({ evalCount: 8, sha256: 'a'.repeat(64) });

    // Latest run
    expect(result.latest.iteration).toBe(1);
    expect(result.latest.passRate.withSkill).toBe(0.85);
    expect(result.latest.passRate.withoutSkill).toBe(0.35);
    expect(result.latest.passRate.previous).toBe(null);
    expect(result.latest.blindComparison).toEqual({
      mode: 'baseline',
      skillWins: 5,
      otherWins: 1,
      ties: 2
    });
    expect(result.latest.usage.totalTokens).toBe(1200);
    expect(result.latest.usage.durationSeconds).toBe(5);
    expect(result.latest.evalsRun).toBe(8);
    expect(result.latest.date).toBe('2026-04-16T10:45:30Z');

    // History
    expect(result.history).toHaveLength(1);
    expect(result.history[0].iteration).toBe(1);
    expect(result.history[0].passRateWithSkill).toBe(0.85);
    expect(result.history[0].passRateWithoutSkill).toBe(0.35);
    expect(result.history[0].totalTokens).toBe(1200);
    expect(result.history[0].skillVersion).toBe('1.0.0');
  });

  it('regression iteration takes withoutSkill from the baseline iteration and regression wins', () => {
    const iteration1 = baseIterationInput(1);
    const iteration2 = {
      iteration: 2,
      benchmark: {
        metadata: {
          skill_name: 'test-skill',
          skill_version: '1.1.0',
          timestamp: '2026-04-17T10:45:30Z',
          evals_run: [1, 2, 3, 4, 5, 6, 7, 8]
        },
        runs: [
          { configuration: 'current_skill', result: { pass_rate: 0.9 } },
          { configuration: 'current_skill', result: { pass_rate: 0.88 } },
          { configuration: 'previous_skill', result: { pass_rate: 0.85 } },
          { configuration: 'previous_skill', result: { pass_rate: 0.83 } }
        ],
        run_summary: {
          current_skill: {
            pass_rate: { mean: 0.9, stddev: 0.03, min: 0.85, max: 0.95 }
          },
          previous_skill: {
            pass_rate: { mean: 0.85, stddev: 0.05, min: 0.8, max: 0.9 }
          },
          models: ['gpt-5.5']
        },
        comparisons: {
          current_wins: 6,
          previous_wins: 1,
          regression_ties: 1
        }
      },
      config: {
        iteration: 2,
        mode: 'regression',
        baseline_iteration: 1
      },
      usage: {
        schema_version: 1,
        source: 'copilot-cli',
        eval_count: 8,
        session: {
          models: ['gpt-5.5'],
          total_tokens: 1500,
          total_api_duration_ms: 6000
        }
      }
    };

    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'b'.repeat(64) },
      reportUrl: null,
      iterations: [iteration1, iteration2]
    };

    const result = summarizeSkillEval(input);

    // Latest run should use baseline iteration for withoutSkill
    expect(result.latest.iteration).toBe(2);
    expect(result.latest.passRate.withSkill).toBe(0.9);
    expect(result.latest.passRate.withoutSkill).toBe(0.35); // From iteration 1
    expect(result.latest.passRate.previous).toBe(0.85);
    expect(result.latest.blindComparison).toEqual({
      mode: 'regression',
      skillWins: 6,
      otherWins: 1,
      ties: 1
    });
  });

  it('missing usage gives null tokens and duration, never 0', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'c'.repeat(64) },
      reportUrl: null,
      iterations: [{
        iteration: 1,
        benchmark: {
          metadata: {
            skill_name: 'test-skill',
            timestamp: '2026-04-16T10:45:30Z',
            evals_run: [1, 2, 3]
          },
          runs: [
            { configuration: 'current_skill', result: { pass_rate: 0.85 } },
            { configuration: 'current_skill', result: { pass_rate: 0.83 } },
            { configuration: 'without_skill', result: { pass_rate: 0.35 } }
          ],
          run_summary: {
            current_skill: {
              pass_rate: { mean: 0.85, stddev: 0.05, min: 0.8, max: 0.9 }
            },
            without_skill: {
              pass_rate: { mean: 0.35, stddev: 0.08, min: 0.28, max: 0.45 }
            },
            models: []
          },
          comparisons: {
            current_skill_wins: 2,
            without_skill_wins: 0,
            ties: 1
          }
        }
        // No usage object
      }]
    };

    const result = summarizeSkillEval(input);

    expect(result.latest.usage.totalTokens).toBe(null);
    expect(result.latest.usage.durationSeconds).toBe(null);
    expect(result.latest.models).toEqual([]);
    expect(result.history[0].totalTokens).toBe(null);
  });

  it('upToIteration 1 drops iteration 2 from latest and history', () => {
    const iteration1 = baseIterationInput(1);
    const iteration2 = {
      ...baseIterationInput(2),
      benchmark: {
        ...baseIterationInput(2).benchmark,
        metadata: {
          ...baseIterationInput(2).benchmark.metadata,
          timestamp: '2026-04-17T10:45:30Z'
        }
      }
    };

    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'd'.repeat(64) },
      reportUrl: null,
      iterations: [iteration1, iteration2],
      upToIteration: 1
    };

    const result = summarizeSkillEval(input);

    expect(result.latest.iteration).toBe(1);
    expect(result.history).toHaveLength(1);
    expect(result.history[0].iteration).toBe(1);
  });

  it('missing current_skill mean throws EVALS.INVALID_WORKSPACE', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'e'.repeat(64) },
      reportUrl: null,
      iterations: [{
        iteration: 1,
        benchmark: {
          metadata: {
            skill_name: 'test-skill',
            timestamp: '2026-04-16T10:45:30Z',
            evals_run: [1, 2, 3]
          },
          runs: [
            { configuration: 'current_skill', result: { pass_rate: 0.85 } }
          ],
          run_summary: {
            current_skill: {
              // Missing pass_rate
            },
            models: []
          },
          comparisons: {}
        }
      }]
    };

    expect(() => summarizeSkillEval(input)).toThrow();
    try {
      summarizeSkillEval(input);
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_WORKSPACE');
    }
  });

  it('missing comparison counts give a null blindComparison, never 0', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'f'.repeat(64) },
      reportUrl: null,
      iterations: [{
        iteration: 1,
        benchmark: {
          metadata: {
            skill_name: 'test-skill',
            timestamp: '2026-04-16T10:45:30Z',
            evals_run: [1, 2, 3]
          },
          runs: [
            { configuration: 'current_skill', result: { pass_rate: 0.85 } },
            { configuration: 'current_skill', result: { pass_rate: 0.83 } },
            { configuration: 'without_skill', result: { pass_rate: 0.35 } }
          ],
          run_summary: {
            current_skill: {
              pass_rate: { mean: 0.85, stddev: 0.05, min: 0.8, max: 0.9 }
            },
            without_skill: {
              pass_rate: { mean: 0.35, stddev: 0.08, min: 0.28, max: 0.45 }
            },
            models: []
          },
          comparisons: {
            current_skill_wins: 5
            // Missing without_skill_wins and ties
          }
        }
      }]
    };

    const result = summarizeSkillEval(input);

    // Should be null when any comparison count is missing
    expect(result.latest.blindComparison).toBe(null);
  });

  it('summarizeSkillEval copies activation counts only', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'g'.repeat(64) },
      reportUrl: null,
      iterations: [baseIterationInput(1)],
      activation: {
        label: 'v0.1.0',
        skillRevision: 'abc123',
        model: 'gpt-6-luna',
        effort: 'medium',
        copilotVersion: '1.0.106',
        shouldTrigger: { total: 7, triggered: 6 },
        shouldNotTrigger: { total: 4, triggered: 1 },
        cases: [
          { prompt: 'test prompt 1', triggered: true },
          { prompt: 'test prompt 2', triggered: false }
        ]
      }
    };

    const result = summarizeSkillEval(input);

    // Only shouldTrigger and shouldNotTrigger are copied
    expect(result.latest.activation).toEqual({
      shouldTrigger: { total: 7, triggered: 6 },
      shouldNotTrigger: { total: 4, triggered: 1 }
    });
  });

  it('malformed activation input throws EVALS.INVALID_ACTIVATION', () => {
    // Missing shouldNotTrigger
    const inputMissingShouldNotTrigger: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'h'.repeat(64) },
      reportUrl: null,
      iterations: [baseIterationInput(1)],
      activation: {
        shouldTrigger: { total: 7, triggered: 6 }
        // Missing shouldNotTrigger
      }
    };

    expect(() => summarizeSkillEval(inputMissingShouldNotTrigger)).toThrow();
    try {
      summarizeSkillEval(inputMissingShouldNotTrigger);
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_ACTIVATION');
      expect(error.message).toContain('activation file');
      expect(error.message).toContain('shouldNotTrigger');
    }

    // triggered > total
    const inputTriggeredGreaterThanTotal: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'i'.repeat(64) },
      reportUrl: null,
      iterations: [baseIterationInput(1)],
      activation: {
        shouldTrigger: { total: 7, triggered: 8 },
        shouldNotTrigger: { total: 4, triggered: 1 }
      }
    };

    expect(() => summarizeSkillEval(inputTriggeredGreaterThanTotal)).toThrow();
    try {
      summarizeSkillEval(inputTriggeredGreaterThanTotal);
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_ACTIVATION');
      expect(error.message).toContain('activation file');
      expect(error.message).toContain('triggered');
    }
  });

  it('without_skill mean 0.0 with no runs falls through to baseline iteration', () => {
    // Iteration 1 has without_skill runs
    const iteration1 = baseIterationInput(1);

    // Iteration 2 regression has without_skill mean 0.0 but no runs
    const iteration2 = {
      iteration: 2,
      benchmark: {
        metadata: {
          skill_name: 'test-skill',
          skill_version: '1.1.0',
          timestamp: '2026-04-17T10:45:30Z',
          evals_run: [1, 2, 3, 4, 5, 6, 7, 8]
        },
        runs: [
          { configuration: 'current_skill', result: { pass_rate: 0.9 } },
          { configuration: 'current_skill', result: { pass_rate: 0.88 } }
          // No without_skill runs
        ],
        run_summary: {
          current_skill: {
            pass_rate: { mean: 0.9, stddev: 0.01, min: 0.88, max: 0.9 }
          },
          without_skill: {
            // aggregate_benchmark.py emits 0.0 when no runs exist
            pass_rate: { mean: 0, stddev: 0, min: 0, max: 0 }
          },
          models: ['gpt-5.5']
        },
        comparisons: {
          current_wins: 6,
          previous_wins: 1,
          regression_ties: 1
        }
      },
      config: {
        iteration: 2,
        mode: 'regression',
        baseline_iteration: 1
      }
    };

    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 8, sha256: 'j'.repeat(64) },
      reportUrl: null,
      iterations: [iteration1, iteration2]
    };

    const result = summarizeSkillEval(input);

    // Should use baseline iteration's withoutSkill, not the bogus 0.0
    expect(result.latest.passRate.withoutSkill).toBe(0.35);
  });

  it('without_skill mean 0.0 with no runs and no baseline gives null', () => {
    const iteration1 = {
      iteration: 1,
      benchmark: {
        metadata: {
          skill_name: 'test-skill',
          timestamp: '2026-04-16T10:45:30Z',
          evals_run: [1, 2]
        },
        runs: [
          { configuration: 'current_skill', result: { pass_rate: 0.85 } },
          { configuration: 'current_skill', result: { pass_rate: 0.83 } }
          // No without_skill runs
        ],
        run_summary: {
          current_skill: {
            pass_rate: { mean: 0.85, stddev: 0.01, min: 0.83, max: 0.85 }
          },
          without_skill: {
            // aggregate_benchmark.py emits 0.0 when no runs exist
            pass_rate: { mean: 0, stddev: 0, min: 0, max: 0 }
          },
          models: []
        },
        comparisons: {}
      }
    };

    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 2, sha256: 'k'.repeat(64) },
      reportUrl: null,
      iterations: [iteration1]
    };

    const result = summarizeSkillEval(input);

    // No runs and no baseline → null
    expect(result.latest.passRate.withoutSkill).toBe(null);
  });

  it('zero blind comparison counts give null blindComparison', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 2, sha256: 'l'.repeat(64) },
      reportUrl: null,
      iterations: [{
        iteration: 1,
        benchmark: {
          metadata: {
            skill_name: 'test-skill',
            timestamp: '2026-04-16T10:45:30Z',
            evals_run: [1, 2]
          },
          runs: [
            { configuration: 'current_skill', result: { pass_rate: 0.85 } },
            { configuration: 'current_skill', result: { pass_rate: 0.85 } },
            { configuration: 'without_skill', result: { pass_rate: 0.35 } }
          ],
          run_summary: {
            current_skill: {
              pass_rate: { mean: 0.85, stddev: 0, min: 0.85, max: 0.85 }
            },
            without_skill: {
              pass_rate: { mean: 0.35, stddev: 0, min: 0.35, max: 0.35 }
            },
            models: []
          },
          comparisons: {
            current_skill_wins: 0,
            without_skill_wins: 0,
            ties: 0
          }
        }
      }]
    };

    const result = summarizeSkillEval(input);

    // All counts are 0 → null
    expect(result.latest.blindComparison).toBe(null);
  });

  it('no current_skill runs throws EVALS.INVALID_WORKSPACE', () => {
    const input: SummarizeSkillEvalInput = {
      kind: 'skill',
      framework: { name: 'skill-eval', version: '1.0.0' },
      harness: 'claude-code',
      suite: { evalCount: 2, sha256: 'm'.repeat(64) },
      reportUrl: null,
      iterations: [{
        iteration: 1,
        benchmark: {
          metadata: {
            skill_name: 'test-skill',
            timestamp: '2026-04-16T10:45:30Z',
            evals_run: [1, 2]
          },
          runs: [
            // No current_skill runs
          ],
          run_summary: {
            current_skill: {
              pass_rate: { mean: 0, stddev: 0, min: 0, max: 0 }
            },
            models: []
          },
          comparisons: {}
        }
      }]
    };

    expect(() => summarizeSkillEval(input)).toThrow();
    try {
      summarizeSkillEval(input);
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_WORKSPACE');
      expect(error.message).toContain('iteration 1');
    }
  });
});
