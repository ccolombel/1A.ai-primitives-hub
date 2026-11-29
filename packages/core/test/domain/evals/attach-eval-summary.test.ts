/**
 * Tests for attachEvalSummary.
 * @module test/domain/evals/attach-eval-summary.test.ts
 */
import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  attachEvalSummary,
} from '../../../src/domain/evals/attach-eval-summary';
import type {
  EvalSummary,
} from '../../../src/domain/evals/types';

describe('attachEvalSummary', () => {
  const minimalSummary: EvalSummary = {
    schemaVersion: 1,
    items: {
      'test-skill': {
        kind: 'skill',
        framework: { name: 'test-framework', version: '1.0.0' },
        suite: { evalCount: 10, sha256: 'abc123' },
        latest: {
          iteration: 1,
          date: '2026-11-27',
          evalsRun: 10,
          harness: 'test-harness',
          models: ['sonnet-4'],
          passRate: { withSkill: 0.9, withoutSkill: null, previous: null },
          blindComparison: null,
          usage: { totalTokens: null, durationSeconds: null },
          reportUrl: null
        },
        history: []
      }
    }
  };

  it('attaches the summary as manifest.evals', () => {
    const manifest = {
      id: 'test-collection',
      version: '1.0.0',
      items: [
        { id: 'test-skill', path: 'skills/test.skill.md', kind: 'skill' }
      ]
    };

    const result = attachEvalSummary(manifest, minimalSummary);

    expect(result).toEqual({
      ...manifest,
      evals: minimalSummary
    });
  });

  it('rejects a key that matches no manifest item id', () => {
    const manifest = {
      id: 'test-collection',
      version: '1.0.0',
      items: [
        { id: 'other-skill', path: 'skills/other.skill.md', kind: 'skill' }
      ]
    };

    expect(() => attachEvalSummary(manifest, minimalSummary)).toThrow();
    try {
      attachEvalSummary(manifest, minimalSummary);
    } catch (err: any) {
      expect(err.code).toBe('EVALS.UNKNOWN_ITEM');
      expect(err.message).toContain('test-skill');
      expect(err.message).toContain('other-skill');
    }
  });

  it('matches keys against prompts[].id when the manifest has no items', () => {
    const manifest = {
      id: 'test-collection',
      version: '1.0.0',
      prompts: [
        { id: 'test-skill', file: 'skills/test.skill.md', type: 'skill' }
      ]
    };

    const result = attachEvalSummary(manifest, minimalSummary);

    expect(result).toEqual({
      ...manifest,
      evals: minimalSummary
    });
  });

  it('rejects a key that matches no prompts[].id when the manifest has no items', () => {
    const manifest = {
      id: 'test-collection',
      version: '1.0.0',
      prompts: [
        { id: 'other-skill', file: 'skills/other.skill.md', type: 'skill' }
      ]
    };

    expect(() => attachEvalSummary(manifest, minimalSummary)).toThrow();
    try {
      attachEvalSummary(manifest, minimalSummary);
    } catch (err: any) {
      expect(err.code).toBe('EVALS.UNKNOWN_ITEM');
      expect(err.message).toContain('test-skill');
      expect(err.message).toContain('other-skill');
    }
  });
});
