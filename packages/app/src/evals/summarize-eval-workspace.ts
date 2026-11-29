/**
 * App layer - summarize a skill-eval workspace.
 *
 * Reads iteration data from benchmark.json, iteration_config.json, and
 * usage_summary.json through the FileSystem port, computes the sha256 of
 * evals.json, and delegates to core summarizeSkillEval function.
 * @module evals/summarize-eval-workspace
 */
import {
  createHash,
} from 'node:crypto';
import * as path from 'node:path';
import {
  aggregateTrials,
  isSafeSuitePath,
  RegistryError,
  summarizeSkillEval,
  validateEvalSummary,
} from '@ai-primitives-hub/core';
import type {
  EvalSummary,
  FileSystem,
  PrimitiveKind,
  SkillEvalIterationInput,
} from '@ai-primitives-hub/core';

export interface SummarizeEvalWorkspaceOptions {
  fs: FileSystem;
  workspaceDir?: string;
  workspaceDirs?: string[];
  evalsFile: string;
  originalEvalsFile?: string;
  itemId: string;
  kind?: PrimitiveKind;
  harness: string;
  frameworkVersion: string;
  reportUrl?: string;
  upToIteration?: number;
  activationFile?: string;
}

export interface SummarizeEvalWorkspaceResult {
  summary: EvalSummary;
  warning: string | null;
}

/**
 *
 * @param opts
 */
export async function summarizeEvalWorkspace(opts: SummarizeEvalWorkspaceOptions): Promise<SummarizeEvalWorkspaceResult> {
  const {
    fs,
    workspaceDir,
    workspaceDirs,
    evalsFile,
    originalEvalsFile,
    itemId,
    kind = 'skill',
    harness,
    frameworkVersion,
    reportUrl,
    upToIteration,
    activationFile
  } = opts;

  // Determine workspace directories
  const dirs = workspaceDirs ?? (workspaceDir ? [workspaceDir] : []);
  if (dirs.length === 0) {
    throw new RegistryError({
      code: 'EVALS.INVALID_WORKSPACE',
      message: 'No workspace directory provided'
    });
  }

  // Read and compute sha256 of evals.json
  const evalsBytes = await fs.readFileBytes(evalsFile);
  const sha256 = createHash('sha256').update(evalsBytes).digest('hex');

  // Parse evals.json to get eval count
  const evalsData = JSON.parse(new TextDecoder().decode(evalsBytes)) as {
    evals: unknown[];
  };
  const evalCount = evalsData.evals.length;

  // Read activation file if provided
  let activation: unknown | undefined;
  if (activationFile) {
    activation = await fs.readJson(activationFile);
  }

  // Summarize each workspace directory as a trial
  const trials = await Promise.all(dirs.map(async (dir) => {
    // Discover iterations by listing directories
    const entries = await fs.readDirEntries(dir);
    const discoveredIterations = entries
      .filter((entry) => entry.isDirectory && entry.name.startsWith('iteration-'))
      .map((entry) => {
        const match = /^iteration-(\d+)$/.exec(entry.name);
        return match ? Number.parseInt(match[1], 10) : null;
      })
      .filter((n): n is number => n !== null)
      .sort((a, b) => a - b);

    // If upToIteration is specified, check that it exists
    if (upToIteration !== undefined && !discoveredIterations.includes(upToIteration)) {
      throw new RegistryError({
        code: 'EVALS.INVALID_WORKSPACE',
        message: `iteration-${upToIteration} not found in ${dir}`
      });
    }

    // Filter iterations by upToIteration BEFORE reading files
    const iterationDirs = upToIteration === undefined
      ? discoveredIterations
      : discoveredIterations.filter((n) => n <= upToIteration);

    // Read each iteration's data
    const iterations: SkillEvalIterationInput[] = [];
    for (const iteration of iterationDirs) {
      const iterDir = path.join(dir, `iteration-${iteration}`);
      const benchmarkPath = path.join(iterDir, 'benchmark.json');

      // benchmark.json is required for kept iterations
      if (!await fs.exists(benchmarkPath)) {
        throw new RegistryError({
          code: 'EVALS.INVALID_WORKSPACE',
          message: `iteration-${iteration} has no benchmark.json in ${dir}`
        });
      }
      const benchmark = await fs.readJson(benchmarkPath);

      // iteration_config.json is optional
      let config: unknown | undefined;
      const configPath = path.join(iterDir, 'iteration_config.json');
      if (await fs.exists(configPath)) {
        config = await fs.readJson(configPath);
      }

      // usage_summary.json is optional
      let usage: unknown | undefined;
      const usagePath = path.join(iterDir, 'usage_summary.json');
      if (await fs.exists(usagePath)) {
        usage = await fs.readJson(usagePath);
      }

      iterations.push({
        iteration,
        benchmark,
        config,
        usage
      });
    }

    // Call core summarization for this trial
    return summarizeSkillEval({
      kind,
      framework: { name: 'skill-eval', version: frameworkVersion },
      harness,
      suite: { evalCount, sha256 },
      reportUrl: reportUrl ?? null,
      iterations,
      upToIteration,
      activation
    });
  }));

  // Aggregate trials
  const item = aggregateTrials(trials);

  const summary: EvalSummary = {
    schemaVersion: 1,
    items: {
      [itemId]: item
    }
  };

  // Set suite.path from originalEvalsFile when it's a safe relative path
  let warning: string | null = null;
  const pathToCheck = originalEvalsFile ?? evalsFile;
  if (!path.isAbsolute(pathToCheck)) {
    // Normalize to POSIX separators and normalize path
    let normalizedPath = pathToCheck.replace(/\\/g, '/');
    normalizedPath = path.posix.normalize(normalizedPath);

    if (isSafeSuitePath(normalizedPath)) {
      summary.items[itemId].suite.path = normalizedPath;
    } else {
      warning = 'suite.path omitted: --evals-file is not a safe repo-relative path';
    }
  } else {
    warning = 'suite.path omitted: --evals-file is not a safe repo-relative path';
  }

  // Validate before returning
  const validatedSummary = validateEvalSummary(summary);

  return { summary: validatedSummary, warning };
}
