import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  summarizeEvalWorkspace,
} from '../../src/evals/summarize-eval-workspace';
import {
  InMemoryFileSystem,
} from '../helpers/in-memory-filesystem';

describe('summarizeEvalWorkspace', () => {
  it('summarizes a workspace on disk', async () => {
    const fs = new InMemoryFileSystem();

    // Seed an evals.json file with 8 evals
    const evalsData = {
      schema_version: '1.0.0',
      skill_name: 'green-code-skill',
      skill_version: '1.0.0',
      description: 'Test evals',
      evals: Array.from({ length: 8 }, (_, i) => ({
        id: i + 1,
        name: `eval-${i + 1}`,
        prompt: 'test prompt',
        expected_output: 'test output',
        expectations: ['test expectation']
      }))
    };
    fs.seed('/workspace/evals.json', JSON.stringify(evalsData));

    // Seed iteration-1/benchmark.json
    const benchmarkData = {
      metadata: {
        skill_name: 'green-code-skill',
        skill_version: '1.0.0',
        timestamp: '2026-04-16T10:45:30Z',
        evals_run: [1, 2, 3, 4, 5, 6, 7, 8]
      },
      runs: [
        { configuration: 'current_skill', result: { pass_rate: 0.85 } },
        { configuration: 'without_skill', result: { pass_rate: 0.35 } }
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
    };
    fs.seed('/workspace/iteration-1/benchmark.json', JSON.stringify(benchmarkData));

    // Seed iteration-1/usage_summary.json
    const usageData = {
      schema_version: 1,
      source: 'copilot-cli',
      eval_count: 8,
      session: {
        models: ['gpt-5.5'],
        total_tokens: 1200,
        total_api_duration_ms: 5000
      }
    };
    fs.seed('/workspace/iteration-1/usage_summary.json', JSON.stringify(usageData));

    const { summary } = await summarizeEvalWorkspace({
      fs,
      workspaceDir: '/workspace',
      evalsFile: '/workspace/evals.json',
      itemId: 'green-code-skill',
      kind: 'skill',
      harness: 'claude-code',
      frameworkVersion: '1.0.0'
    });

    expect(summary.schemaVersion).toBe(1);
    expect(summary.items['green-code-skill']).toBeDefined();
    expect(summary.items['green-code-skill'].suite.evalCount).toBe(8);
    expect(summary.items['green-code-skill'].suite.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('filters iterations by upToIteration before reading files', async () => {
    const fs = new InMemoryFileSystem();

    // Seed evals.json
    const evalsData = {
      evals: [{ id: 1, name: 'test-eval' }]
    };
    fs.seed('/workspace/evals.json', JSON.stringify(evalsData));

    // Seed iteration-1 and iteration-2 with benchmark.json
    const benchmark1 = {
      metadata: { timestamp: '2026-04-16T10:00:00Z', evals_run: [1] },
      runs: [{ configuration: 'current_skill', result: { pass_rate: 0.8 } }],
      run_summary: {
        current_skill: { pass_rate: { mean: 0.8 } },
        models: []
      },
      comparisons: {}
    };
    const benchmark2 = {
      metadata: { timestamp: '2026-04-16T11:00:00Z', evals_run: [1] },
      runs: [{ configuration: 'current_skill', result: { pass_rate: 0.9 } }],
      run_summary: {
        current_skill: { pass_rate: { mean: 0.9 } },
        models: []
      },
      comparisons: {}
    };
    fs.seed('/workspace/iteration-1/benchmark.json', JSON.stringify(benchmark1));
    fs.seed('/workspace/iteration-2/benchmark.json', JSON.stringify(benchmark2));

    const { summary } = await summarizeEvalWorkspace({
      fs,
      workspaceDir: '/workspace',
      evalsFile: '/workspace/evals.json',
      itemId: 'test-skill',
      harness: 'claude-code',
      frameworkVersion: '1.0.0',
      upToIteration: 1
    });

    // Should only include iteration 1
    expect(summary.items['test-skill'].latest.iteration).toBe(1);
    expect(summary.items['test-skill'].history).toHaveLength(1);
  });

  it('throws EVALS.INVALID_WORKSPACE when a kept iteration has no benchmark.json', async () => {
    const fs = new InMemoryFileSystem();

    // Seed evals.json
    const evalsData = {
      evals: [{ id: 1, name: 'test-eval' }]
    };
    fs.seed('/workspace/evals.json', JSON.stringify(evalsData));

    // Create iteration-1 directory but no benchmark.json
    fs.seed('/workspace/iteration-1/dummy.txt', 'test');

    await expect(summarizeEvalWorkspace({
      fs,
      workspaceDir: '/workspace',
      evalsFile: '/workspace/evals.json',
      itemId: 'test-skill',
      harness: 'claude-code',
      frameworkVersion: '1.0.0'
    })).rejects.toThrow();

    try {
      await summarizeEvalWorkspace({
        fs,
        workspaceDir: '/workspace',
        evalsFile: '/workspace/evals.json',
        itemId: 'test-skill',
        harness: 'claude-code',
        frameworkVersion: '1.0.0'
      });
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_WORKSPACE');
      expect(error.message).toContain('iteration-1');
    }
  });

  it('throws EVALS.INVALID_WORKSPACE when upToIteration is given but that iteration is absent', async () => {
    const fs = new InMemoryFileSystem();

    // Seed evals.json
    const evalsData = {
      evals: [{ id: 1, name: 'test-eval' }]
    };
    fs.seed('/workspace/evals.json', JSON.stringify(evalsData));

    // Seed only iteration-1
    const benchmark1 = {
      metadata: { timestamp: '2026-04-16T10:00:00Z', evals_run: [1] },
      runs: [{ configuration: 'current_skill', result: { pass_rate: 0.8 } }],
      run_summary: {
        current_skill: { pass_rate: { mean: 0.8 } },
        models: []
      },
      comparisons: {}
    };
    fs.seed('/workspace/iteration-1/benchmark.json', JSON.stringify(benchmark1));

    await expect(summarizeEvalWorkspace({
      fs,
      workspaceDir: '/workspace',
      evalsFile: '/workspace/evals.json',
      itemId: 'test-skill',
      harness: 'claude-code',
      frameworkVersion: '1.0.0',
      upToIteration: 3
    })).rejects.toThrow();

    try {
      await summarizeEvalWorkspace({
        fs,
        workspaceDir: '/workspace',
        evalsFile: '/workspace/evals.json',
        itemId: 'test-skill',
        harness: 'claude-code',
        frameworkVersion: '1.0.0',
        upToIteration: 3
      });
    } catch (error: any) {
      expect(error.code).toBe('EVALS.INVALID_WORKSPACE');
      expect(error.message).toContain('iteration-3');
    }
  });

  it('summarizes several workspaces into one aggregated item', async () => {
    const fs = new InMemoryFileSystem();

    // Seed evals.json (same for all trials)
    const evalsData = {
      evals: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, name: `eval-${i + 1}` }))
    };
    fs.seed('/trial1/evals.json', JSON.stringify(evalsData));
    fs.seed('/trial2/evals.json', JSON.stringify(evalsData));
    fs.seed('/trial3/evals.json', JSON.stringify(evalsData));

    // Create three trials with different pass rates
    const createBenchmark = (passWithSkill: number, passWithout: number, timestamp: string) => ({
      metadata: { timestamp, evals_run: Array.from({ length: 10 }, (_, i) => i + 1) },
      runs: [
        { configuration: 'current_skill', result: { pass_rate: passWithSkill } },
        { configuration: 'without_skill', result: { pass_rate: passWithout } }
      ],
      run_summary: {
        current_skill: { pass_rate: { mean: passWithSkill } },
        without_skill: { pass_rate: { mean: passWithout } },
        models: ['claude-sonnet-4.5']
      },
      comparisons: {
        current_skill_wins: 5,
        without_skill_wins: 2,
        ties: 3
      }
    });

    fs.seed('/trial1/iteration-1/benchmark.json', JSON.stringify(createBenchmark(0.88, 0.6, '2026-11-27T10:00:00Z')));
    fs.seed('/trial2/iteration-1/benchmark.json', JSON.stringify(createBenchmark(0.94, 0.83, '2026-11-27T11:00:00Z')));
    fs.seed('/trial3/iteration-1/benchmark.json', JSON.stringify(createBenchmark(0.79, 0.71, '2026-11-27T12:00:00Z')));

    const workspaceDirs = ['/trial1', '/trial2', '/trial3'];
    const { summary } = await summarizeEvalWorkspace({
      fs,
      workspaceDirs,
      evalsFile: '/trial1/evals.json',
      itemId: 'test-skill',
      kind: 'skill',
      harness: 'claude-code',
      frameworkVersion: '1.0.0'
    });

    expect(summary.schemaVersion).toBe(1);
    const item = summary.items['test-skill'];
    expect(item).toBeDefined();

    // Check aggregated pass rates
    expect(item.latest.passRate.withSkill).toBeCloseTo(0.87, 4);
    expect(item.latest.passRate.withoutSkill).toBeCloseTo(0.7133, 4);

    // Check trials field
    expect(item.latest.trials).toEqual({
      count: 3,
      passRateWithSkill: { min: 0.79, max: 0.94 },
      passRateWithoutSkill: { min: 0.6, max: 0.83 }
    });
  });
});
