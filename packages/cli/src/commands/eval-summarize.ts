/**
 * `eval summarize` subcommand.
 *
 * Converts a skill-eval workspace (iteration-N directories with benchmark.json)
 * into an EvalSummary JSON file for embedding in bundle manifests.
 * @module commands/eval-summarize
 */
import * as path from 'node:path';
import {
  summarizeEvalWorkspace,
} from '@ai-primitives-hub/app';
import type {
  EvalSummary,
} from '@ai-primitives-hub/core';
import {
  isPrimitiveKind,
  RegistryError,
} from '@ai-primitives-hub/core';
import {
  Command,
  type Context,
  formatOutput,
  Option,
  type OutputFormat,
} from '../framework';

const EXIT_USAGE = 64;
const EXIT_BAD_INPUT = 65;
const EXIT_IO = 74;

/**
 * Eval summarize command class.
 */
export class EvalSummarizeCommand extends Command {
  public static readonly paths = [['eval', 'summarize']];

  public static readonly usage = Command.Usage({
    description: 'Convert a skill-eval workspace into an eval summary file.',
    category: 'Build & Author',
    details: `
      Usage: ai-primitives-hub eval summarize --workspace <dir> --evals-file <file> --item-id <id> --harness <text> --framework-version <text> [options]

      Reads iteration-*/benchmark.json, optional iteration_config.json and usage_summary.json
      from a skill-eval workspace, computes the sha256 of the evals file, and produces an
      EvalSummary JSON file for embedding in bundle manifests with bundle build --eval-summary.

      Options:
        --workspace <dir>              Workspace directory containing iteration-* subdirectories (repeatable for multiple trials)
        --evals-file <file>            Path to evals.json (for evalCount and sha256)
        --item-id <id>                 Item id for the summary (e.g., skill name)
        --harness <text>               Harness identifier (e.g., claude-code)
        --framework-version <text>     Framework version (e.g., 1.0.0)
        --kind <skill>                 Primitive kind (default: skill)
        --report-url <https-url>       HTTPS URL to the evaluation report
        --up-to-iteration <N>          Include only iterations up to N
        --activation <file>            Path to triggers JSON file (optional)
        --out-file <file>              Output file path
        --overwrite                    Replace existing output file
        -o, --output <format>          Output format (text, json)
    `
  });

  public workspace = Option.Array('--workspace', { required: true });
  public evalsFile = Option.String('--evals-file', { required: true });
  public itemId = Option.String('--item-id', { required: true });
  public harness = Option.String('--harness', { required: true });
  public frameworkVersion = Option.String('--framework-version', { required: true });
  public kind = Option.String('--kind', 'skill');
  public reportUrl = Option.String('--report-url');
  public upToIteration = Option.String('--up-to-iteration');
  public activation = Option.String('--activation');
  public outFile = Option.String('--out-file', { required: true });
  public overwrite = Option.Boolean('--overwrite', false);
  public output = Option.String('-o,--output', 'text');
  public commandContext!: { ctx: Context };

  public async execute(): Promise<number> {
    const { ctx } = this.commandContext;

    // Validate output format
    const requested = this.output ?? 'text';
    const validFormats: readonly string[] = ['text', 'json', 'yaml', 'ndjson'];
    if (!validFormats.includes(requested)) {
      ctx.stderr.write(`Invalid --output value: ${String(this.output)}\n`);
      return EXIT_USAGE;
    }
    const fmt = requested as OutputFormat;

    // Validate report URL if provided
    if (this.reportUrl !== undefined && !this.reportUrl.startsWith('https://')) {
      ctx.stderr.write('--report-url must be an https URL\n');
      return EXIT_USAGE;
    }

    // Validate kind using isPrimitiveKind
    if (!isPrimitiveKind(this.kind)) {
      ctx.stderr.write(`--kind must be a valid primitive kind (skill, instruction, prompt, plugin, hook, agent)\n`);
      return EXIT_USAGE;
    }

    // Parse upToIteration
    let upToIteration: number | undefined;
    if (this.upToIteration !== undefined) {
      upToIteration = Number.parseInt(this.upToIteration, 10);
      if (!Number.isSafeInteger(upToIteration) || upToIteration < 1) {
        ctx.stderr.write('--up-to-iteration must be a positive integer\n');
        return EXIT_USAGE;
      }
    }

    const workspaceDirs = this.workspace.map((dir) => path.resolve(ctx.cwd(), dir));
    const evalsFile = path.resolve(ctx.cwd(), this.evalsFile);
    const outFile = path.resolve(ctx.cwd(), this.outFile);
    const activationFile = this.activation ? path.resolve(ctx.cwd(), this.activation) : undefined;

    // Check if output file exists
    if (!this.overwrite && await ctx.fs.exists(outFile)) {
      ctx.stderr.write(`${this.outFile} already exists; pass --overwrite to replace it\n`);
      return EXIT_IO;
    }

    try {
      // Call the app layer
      const { summary, warning } = await summarizeEvalWorkspace({
        fs: ctx.fs,
        workspaceDirs,
        evalsFile,
        originalEvalsFile: this.evalsFile,
        itemId: this.itemId,
        kind: this.kind,
        harness: this.harness,
        frameworkVersion: this.frameworkVersion,
        reportUrl: this.reportUrl,
        upToIteration,
        activationFile
      });

      // Write the output file with trailing newline
      await ctx.fs.mkdir(path.dirname(outFile), { recursive: true });
      await ctx.fs.writeFile(outFile, `${JSON.stringify(summary, null, 2)}\n`);

      // Format output using standard envelope
      const item = summary.items[this.itemId];
      const withSkill = item ? Math.round(item.latest.passRate.withSkill * 100) : 0;
      const withoutSkill = item && item.latest.passRate.withoutSkill !== null
        ? Math.round(item.latest.passRate.withoutSkill * 100)
        : null;

      formatOutput({
        ctx,
        command: 'eval.summarize',
        output: fmt,
        status: 'ok',
        data: { summary },
        warnings: warning ? [warning] : undefined,
        textRenderer: () => {
          const lines = [`Eval summary written to ${this.outFile}`];
          if (warning) {
            lines.push(warning);
          }
          if (item) {
            const withoutSkillStr = withoutSkill === null ? 'n/a' : `${withoutSkill}%`;
            const trialsInfo = item.latest.trials ? ` (aggregated from ${item.latest.trials.count} trials)` : '';
            lines.push(`Pass rate: ${withSkill}% with skill, ${withoutSkillStr} without${trialsInfo}`, `Iteration ${item.latest.iteration}, ${item.latest.evalsRun} eval(s) run`);
          }
          return `${lines.join('\n')}\n`;
        }
      });

      return 0;
    } catch (error) {
      // Surface RegistryError codes; exit 65 for EVALS.* validation errors
      if (error instanceof RegistryError && error.code.startsWith('EVALS.')) {
        ctx.stderr.write(`${error.message}\n`);
        return EXIT_BAD_INPUT;
      }
      // Bad JSON or parse errors
      if (error instanceof Error && (error.message.includes('JSON') || error.message.includes('parse'))) {
        ctx.stderr.write(`Failed to summarize eval workspace: ${error.message}\n`);
        return EXIT_BAD_INPUT;
      }
      // Real I/O failures
      ctx.stderr.write(`Failed to summarize eval workspace: ${error instanceof Error ? error.message : String(error)}\n`);
      return EXIT_IO;
    }
  }
}
