import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  NodeFileSystem,
} from '@ai-primitives-hub/infra';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  EvalSummarizeCommand,
} from '../../src/commands/eval-summarize';
import {
  runCommand,
} from '../../src/framework';

describe('eval summarize command', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'aph-eval-summarize-'));
    await mkdir(path.join(directory, 'iteration-1'));

    // Create evals.json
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
    await writeFile(path.join(directory, 'evals.json'), JSON.stringify(evalsData));

    // Create benchmark.json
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
    await writeFile(path.join(directory, 'iteration-1', 'benchmark.json'), JSON.stringify(benchmarkData));

    // Create usage_summary.json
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
    await writeFile(path.join(directory, 'iteration-1', 'usage_summary.json'), JSON.stringify(usageData));
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  const summarize = async (args: string[]) => runCommand(['eval', 'summarize', ...args], {
    commandClasses: [EvalSummarizeCommand],
    context: { cwd: directory, fs: new NodeFileSystem(), env: {} }
  });

  it('writes the summary file and prints the with/without pass rates', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('85%');
    expect(result.stdout).toContain('35%');

    // Check file was written
    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    expect(summary.schemaVersion).toBe(1);
    expect(summary.items['green-code-skill']).toBeDefined();
    expect(written.endsWith('\n')).toBe(true); // Trailing newline
  });

  it('refuses to overwrite without --overwrite', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    await writeFile(outFile, '{}');

    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).not.toBe(0);
    expect(result.stderr).toContain('already exists');

    // Should succeed with --overwrite
    const withOverwrite = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile,
      '--overwrite'
    ]);
    expect(withOverwrite.exitCode).toBe(0);
  });

  it('rejects a non-https --report-url', async () => {
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', path.join(directory, 'out.json'),
      '--report-url', 'http://example.com/report'
    ]);

    expect(result.exitCode).toBe(64); // EXIT_USAGE
    expect(result.stderr).toContain('https');
  });

  it('--activation embeds the counts', async () => {
    const triggersFile = path.join(directory, 'triggers-v0.1.0.json');
    const triggersData = {
      label: 'v0.1.0',
      skillRevision: 'abc123',
      model: 'gpt-6-luna',
      effort: 'medium',
      copilotVersion: '1.0.106',
      shouldTrigger: { total: 7, triggered: 6 },
      shouldNotTrigger: { total: 4, triggered: 1 },
      cases: [
        { prompt: 'test prompt 1', triggered: true, shouldTrigger: true },
        { prompt: 'test prompt 2', triggered: false, shouldTrigger: true }
      ]
    };
    await writeFile(triggersFile, JSON.stringify(triggersData));

    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile,
      '--activation', triggersFile
    ]);

    expect(result.exitCode).toBe(0);

    // Check activation was embedded in the summary
    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    expect(summary.items['green-code-skill'].latest.activation).toEqual({
      shouldTrigger: { total: 7, triggered: 6 },
      shouldNotTrigger: { total: 4, triggered: 1 }
    });
  });

  it('--activation with a malformed file fails with an actionable error', async () => {
    const malformedFile = path.join(directory, 'malformed-triggers.json');
    const malformedData = {
      shouldTrigger: { total: 5, triggered: 3 }
      // Missing shouldNotTrigger
    };
    await writeFile(malformedFile, JSON.stringify(malformedData));

    const outFile = path.join(directory, 'eval-summary-fail.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile,
      '--activation', malformedFile
    ]);

    expect(result.exitCode).not.toBe(0);
    const errorOutput = result.stderr + result.stdout;
    expect(errorOutput).toContain('activation');
  });

  it('outputs JSON with formatOutput envelope when -o json', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile,
      '-o', 'json'
    ]);

    expect(result.exitCode).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.command).toBe('eval.summarize');
    expect(output.status).toBe('ok');
    expect(output.data).toBeDefined();
    expect(output.data.summary).toBeDefined();
  });

  it('EVALS.INVALID_WORKSPACE error exits with 65', async () => {
    const outFile = path.join(directory, 'eval-summary-fail.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile,
      '--up-to-iteration', '99'
    ]);

    expect(result.exitCode).toBe(65); // EXIT_BAD_INPUT for validation errors
    expect(result.stderr).toContain('iteration-99');
  });

  it('accepts any primitive kind using isPrimitiveKind', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'test-hook',
      '--kind', 'hook',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(0);

    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    expect(summary.items['test-hook'].kind).toBe('hook');
  });

  it('rejects an invalid kind with exit 64', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'test-item',
      '--kind', 'invalid-kind',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(64); // EXIT_USAGE for bad command line args
    expect(result.stderr).toContain('kind');
  });

  it('--workspace repeated aggregates trials', async () => {
    // Create three trial directories
    const trial2Dir = path.join(directory, 'trial2');
    const trial3Dir = path.join(directory, 'trial3');
    await mkdir(trial2Dir);
    await mkdir(trial3Dir);
    await mkdir(path.join(trial2Dir, 'iteration-1'));
    await mkdir(path.join(trial3Dir, 'iteration-1'));

    // Copy evals.json to all trials
    const evalsContent = await readFile(path.join(directory, 'evals.json'), 'utf8');
    await writeFile(path.join(trial2Dir, 'evals.json'), evalsContent);
    await writeFile(path.join(trial3Dir, 'evals.json'), evalsContent);

    // Create benchmarks with different pass rates
    const createBenchmark = (withSkill: number, withoutSkill: number, timestamp: string) => ({
      metadata: {
        skill_name: 'green-code-skill',
        skill_version: '1.0.0',
        timestamp,
        evals_run: [1, 2, 3, 4, 5, 6, 7, 8]
      },
      runs: [
        { configuration: 'current_skill', result: { pass_rate: withSkill } },
        { configuration: 'without_skill', result: { pass_rate: withoutSkill } }
      ],
      run_summary: {
        current_skill: { pass_rate: { mean: withSkill } },
        without_skill: { pass_rate: { mean: withoutSkill } },
        models: ['gpt-5.5']
      },
      comparisons: {
        current_skill_wins: 5,
        without_skill_wins: 1,
        ties: 2
      }
    });

    // Update trial1 (directory) benchmark
    await writeFile(
      path.join(directory, 'iteration-1', 'benchmark.json'),
      JSON.stringify(createBenchmark(0.88, 0.6, '2026-11-27T10:00:00Z'))
    );
    // Write trial2 benchmark
    await writeFile(
      path.join(trial2Dir, 'iteration-1', 'benchmark.json'),
      JSON.stringify(createBenchmark(0.94, 0.83, '2026-11-27T11:00:00Z'))
    );
    // Write trial3 benchmark
    await writeFile(
      path.join(trial3Dir, 'iteration-1', 'benchmark.json'),
      JSON.stringify(createBenchmark(0.79, 0.71, '2026-11-27T12:00:00Z'))
    );

    const outFile = path.join(directory, 'aggregated-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--workspace', trial2Dir,
      '--workspace', trial3Dir,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(0);

    // Check aggregated output
    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    const item = summary.items['green-code-skill'];

    expect(item.latest.passRate.withSkill).toBeCloseTo(0.87, 4);
    expect(item.latest.passRate.withoutSkill).toBeCloseTo(0.7133, 4);
    expect(item.latest.trials).toEqual({
      count: 3,
      passRateWithSkill: { min: 0.79, max: 0.94 },
      passRateWithoutSkill: { min: 0.6, max: 0.83 }
    });

    // Output should mention aggregation
    expect(result.stdout).toContain('3 trials');
  });

  it('sets suite.path from a relative evals file', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', 'evals.json',
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(0);

    // Check suite.path was set
    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    expect(summary.items['green-code-skill'].suite.path).toBe('evals.json');
  });

  it('omits suite.path with a warning when evals file is absolute', async () => {
    const outFile = path.join(directory, 'eval-summary.json');
    const result = await summarize([
      '--workspace', directory,
      '--evals-file', path.join(directory, 'evals.json'),
      '--item-id', 'green-code-skill',
      '--harness', 'claude-code',
      '--framework-version', '1.0.0',
      '--out-file', outFile
    ]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain('suite.path omitted');

    // Check suite.path was NOT set
    const written = await readFile(outFile, 'utf8');
    const summary = JSON.parse(written);
    expect(summary.items['green-code-skill'].suite.path).toBeUndefined();
  });
});
