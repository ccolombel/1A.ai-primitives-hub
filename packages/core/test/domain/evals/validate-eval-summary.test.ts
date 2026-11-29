/**
 * Coverage tests for domain/evals/validate-eval-summary.ts.
 *
 * Tests EvalSummary validation and parsing.
 */
import {
  describe,
  expect,
  it,
} from 'vitest';
import type {
  EvalSummary,
} from '../../../src/domain/evals/types';
import {
  isSafeSuitePath,
  parseEvalSummary,
  validateEvalSummary,
} from '../../../src/domain/evals/validate-eval-summary';
import {
  RegistryError,
} from '../../../src/domain/registry-error';

describe('validateEvalSummary', () => {
  it('accepts a complete summary', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'green-code-skill': {
          kind: 'skill',
          framework: { name: 'evals-framework', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc123def456' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test-harness',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: 0.8, previous: 0.9 },
            blindComparison: {
              mode: 'baseline',
              skillWins: 8,
              otherWins: 1,
              ties: 1
            },
            usage: { totalTokens: 50_000, durationSeconds: 120 },
            reportUrl: 'https://example.com/report'
          },
          history: [
            {
              iteration: 1,
              date: '2026-11-27T10:00:00Z',
              skillVersion: '1.0.0',
              evalsRun: 10,
              passRateWithSkill: 0.95,
              passRateWithoutSkill: 0.8,
              totalTokens: 50_000
            }
          ]
        }
      }
    };

    const result = validateEvalSummary(input);
    expect(result).toEqual(input);
  });

  it('rejects pass rates outside [0,1]', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 1.2, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('latest.passRate.withSkill');
    }
  });

  it('accepts null for unknown numbers', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = validateEvalSummary(input);
    expect(result).toEqual(input);
    expect(result.items['test-skill'].latest.passRate.withoutSkill).toBeNull();
    expect(result.items['test-skill'].latest.passRate.previous).toBeNull();
    expect(result.items['test-skill'].latest.usage.totalTokens).toBeNull();
    expect(result.items['test-skill'].latest.usage.durationSeconds).toBeNull();
  });

  it('rejects 0 items', () => {
    const input = {
      schemaVersion: 1,
      items: {}
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
    }
  });

  it('rejects schemaVersion 2', () => {
    const input = {
      schemaVersion: 2,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
    }
  });

  it('rejects unknown kind widget', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'widget',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
    }
  });

  it('accepts a summary with activation', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null,
            activation: {
              shouldTrigger: { total: 7, triggered: 6 },
              shouldNotTrigger: { total: 4, triggered: 1 }
            }
          },
          history: []
        }
      }
    };

    const result = validateEvalSummary(input);
    expect(result).toEqual(input);
    expect(result.items['test-skill'].latest.activation).toEqual({
      shouldTrigger: { total: 7, triggered: 6 },
      shouldNotTrigger: { total: 4, triggered: 1 }
    });
  });

  it('rejects triggered greater than total', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null,
            activation: {
              shouldTrigger: { total: 7, triggered: 8 },
              shouldNotTrigger: { total: 4, triggered: 1 }
            }
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('activation.shouldTrigger.triggered');
    }
  });
});

describe('parseEvalSummary', () => {
  it('returns undefined instead of throwing', () => {
    const result = parseEvalSummary({});
    expect(result).toBeUndefined();
  });

  it('returns valid summary on success', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = parseEvalSummary(input);
    expect(result).toEqual(input);
  });

  it('accepts trials', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.87, withoutSkill: 0.71, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null,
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

    const result = validateEvalSummary(input);
    expect(result).toEqual(input);
  });

  it('rejects min > max', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.87, withoutSkill: 0.71, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null,
            trials: {
              count: 3,
              passRateWithSkill: { min: 0.94, max: 0.79 }, // Invalid: min > max
              passRateWithoutSkill: { min: 0.6, max: 0.83 }
            }
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('min');
    }
  });

  it('accepts suite.path when valid', () => {
    const input: EvalSummary = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc', path: 'evals/test-skill.json' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    const result = validateEvalSummary(input);
    expect(result).toEqual(input);
    expect(result.items['test-skill'].suite.path).toBe('evals/test-skill.json');
  });

  it('rejects an unsafe suite.path with parent directory reference', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc', path: '../../../etc/passwd' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('suite.path');
    }
  });

  it('rejects an unsafe suite.path with absolute path', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc', path: '/etc/passwd' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('suite.path');
    }
  });

  it('rejects an unsafe suite.path with backslash', () => {
    const input = {
      schemaVersion: 1,
      items: {
        'test-skill': {
          kind: 'skill',
          framework: { name: 'test', version: '1.0.0' },
          suite: { evalCount: 10, sha256: 'abc', path: 'evals\\test-skill.json' },
          latest: {
            iteration: 1,
            date: '2026-11-27T10:00:00Z',
            evalsRun: 10,
            harness: 'test',
            models: ['claude-sonnet-4'],
            passRate: { withSkill: 0.95, withoutSkill: null, previous: null },
            blindComparison: null,
            usage: { totalTokens: null, durationSeconds: null },
            reportUrl: null
          },
          history: []
        }
      }
    };

    expect(() => validateEvalSummary(input)).toThrow(RegistryError);
    try {
      validateEvalSummary(input);
    } catch (err) {
      expect(err).toBeInstanceOf(RegistryError);
      expect((err as RegistryError).code).toBe('EVALS.INVALID_SUMMARY');
      expect((err as RegistryError).message).toContain('suite.path');
    }
  });
});

describe('isSafeSuitePath', () => {
  it('accepts a safe relative path', () => {
    expect(isSafeSuitePath('evals/skill-eval.json')).toBe(true);
    expect(isSafeSuitePath('path/to/evals.json')).toBe(true);
    expect(isSafeSuitePath('evals.json')).toBe(true);
  });

  it('rejects paths with leading slash', () => {
    expect(isSafeSuitePath('/evals/skill-eval.json')).toBe(false);
    expect(isSafeSuitePath('/absolute/path.json')).toBe(false);
  });

  it('rejects paths with backslash', () => {
    expect(isSafeSuitePath('evals\\skill-eval.json')).toBe(false);
    expect(isSafeSuitePath('path\\to\\file.json')).toBe(false);
  });

  it('rejects paths with parent directory references', () => {
    expect(isSafeSuitePath('../evals/skill-eval.json')).toBe(false);
    expect(isSafeSuitePath('evals/../../../etc/passwd')).toBe(false);
    expect(isSafeSuitePath('./evals/../file.json')).toBe(false);
  });

  it('rejects Windows drive paths', () => {
    expect(isSafeSuitePath('C:/evals/skill-eval.json')).toBe(false);
    expect(isSafeSuitePath('D:\\evals\\skill-eval.json')).toBe(false);
  });

  it('rejects empty string', () => {
    expect(isSafeSuitePath('')).toBe(false);
  });
});
