/**
 * Eval summary validator.
 *
 * Hand-written validation for EvalSummary objects, following the style of
 * manifest-validator.ts. Validates schema version, item structure, pass rates
 * in [0,1], and proper null handling for unknown numbers.
 * @module domain/evals/validate-eval-summary
 */
import {
  PRIMITIVE_KINDS,
} from '../primitive/types';
import {
  RegistryError,
} from '../registry-error';
import type {
  EvalSummary,
} from './types';

/**
 * Check if a path is safe for use as suite.path.
 * Rejects: leading /, backslash, .. segments, Windows drive letters, empty strings.
 * @param value - Path to validate
 * @returns true if safe, false otherwise
 */
export const isSafeSuitePath = (value: string): boolean => {
  if (!value || typeof value !== 'string') {
    return false;
  }

  // Reject leading slash
  if (value.startsWith('/')) {
    return false;
  }

  // Reject backslash
  if (value.includes('\\')) {
    return false;
  }

  // Reject Windows drive paths (C:, D:, etc.)
  if (/^[a-zA-Z]:/.test(value)) {
    return false;
  }

  // Reject .. segments
  if (/(?:^|\/)\.\.(?:\/|$)/.test(value)) {
    return false;
  }

  return true;
};

/**
 * Validate an EvalSummary object.
 * @param value - Value to validate.
 * @returns Validated EvalSummary.
 * @throws {RegistryError} With code EVALS.INVALID_SUMMARY listing all issues as JSON paths.
 */
export const validateEvalSummary = (value: unknown): EvalSummary => {
  const errors: string[] = [];

  if (!isRecord(value)) {
    errors.push('must be an object');
    throw invalidSummary(errors);
  }

  // Validate schemaVersion
  if (value.schemaVersion !== 1) {
    errors.push('schemaVersion must be 1');
  }

  // Validate items
  if (isRecord(value.items)) {
    const itemKeys = Object.keys(value.items);
    if (itemKeys.length === 0) {
      errors.push('items must not be empty');
    }

    for (const [itemKey, item] of Object.entries(value.items)) {
      const prefix = `items.${itemKey}`;
      if (!isRecord(item)) {
        errors.push(`${prefix} must be an object`);
        continue;
      }

      // Validate kind
      if (!PRIMITIVE_KINDS.includes(item.kind as any)) {
        errors.push(`${prefix}.kind must be a valid primitive kind`);
      }

      // Validate framework
      if (isRecord(item.framework)) {
        if (typeof item.framework.name !== 'string') {
          errors.push(`${prefix}.framework.name must be a string`);
        }
        if (typeof item.framework.version !== 'string') {
          errors.push(`${prefix}.framework.version must be a string`);
        }
      } else {
        errors.push(`${prefix}.framework must be an object`);
      }

      // Validate suite
      if (isRecord(item.suite)) {
        if (!Number.isSafeInteger(item.suite.evalCount) || (item.suite.evalCount as number) < 0) {
          errors.push(`${prefix}.suite.evalCount must be a non-negative integer`);
        }
        if (typeof item.suite.sha256 !== 'string') {
          errors.push(`${prefix}.suite.sha256 must be a string`);
        }
        // Validate optional path field
        if (item.suite.path !== undefined) {
          if (!isSafeSuitePath(item.suite.path as string)) {
            errors.push(`${prefix}.suite.path must be a safe repo-relative path`);
          }
        }
      } else {
        errors.push(`${prefix}.suite must be an object`);
      }

      // Validate latest
      validateRunSummary(item.latest, `${prefix}.latest`, errors);

      // Validate history
      if (Array.isArray(item.history)) {
        for (let i = 0; i < item.history.length; i++) {
          validateHistoryEntry(item.history[i], `${prefix}.history[${i}]`, errors);
        }
      } else {
        errors.push(`${prefix}.history must be an array`);
      }
    }
  } else {
    errors.push('items must be an object');
  }

  if (errors.length > 0) {
    throw invalidSummary(errors);
  }

  return value as unknown as EvalSummary;
};

/**
 * Parse an EvalSummary object without throwing.
 * @param value - Value to parse.
 * @returns Validated EvalSummary or undefined on error.
 */
export const parseEvalSummary = (value: unknown): EvalSummary | undefined => {
  try {
    return validateEvalSummary(value);
  } catch {
    return undefined;
  }
};

const validateRunSummary = (value: unknown, prefix: string, errors: string[]): void => {
  if (!isRecord(value)) {
    errors.push(`${prefix} must be an object`);
    return;
  }

  if (!Number.isSafeInteger(value.iteration) || (value.iteration as number) < 0) {
    errors.push(`${prefix}.iteration must be a non-negative integer`);
  }
  if (typeof value.date !== 'string') {
    errors.push(`${prefix}.date must be a string`);
  }
  if (!Number.isSafeInteger(value.evalsRun) || (value.evalsRun as number) < 0) {
    errors.push(`${prefix}.evalsRun must be a non-negative integer`);
  }
  if (typeof value.harness !== 'string') {
    errors.push(`${prefix}.harness must be a string`);
  }
  if (!Array.isArray(value.models) || !value.models.every((m: unknown) => typeof m === 'string')) {
    errors.push(`${prefix}.models must be an array of strings`);
  }

  // Validate passRate
  if (isRecord(value.passRate)) {
    validatePassRate(value.passRate.withSkill, `${prefix}.passRate.withSkill`, errors);
    validateOptionalPassRate(value.passRate.withoutSkill, `${prefix}.passRate.withoutSkill`, errors);
    validateOptionalPassRate(value.passRate.previous, `${prefix}.passRate.previous`, errors);
  } else {
    errors.push(`${prefix}.passRate must be an object`);
  }

  // Validate blindComparison
  if (value.blindComparison !== null) {
    if (isRecord(value.blindComparison)) {
      if (value.blindComparison.mode !== 'baseline' && value.blindComparison.mode !== 'regression') {
        errors.push(`${prefix}.blindComparison.mode must be "baseline" or "regression"`);
      }
      if (!Number.isSafeInteger(value.blindComparison.skillWins) || (value.blindComparison.skillWins as number) < 0) {
        errors.push(`${prefix}.blindComparison.skillWins must be a non-negative integer`);
      }
      if (!Number.isSafeInteger(value.blindComparison.otherWins) || (value.blindComparison.otherWins as number) < 0) {
        errors.push(`${prefix}.blindComparison.otherWins must be a non-negative integer`);
      }
      if (!Number.isSafeInteger(value.blindComparison.ties) || (value.blindComparison.ties as number) < 0) {
        errors.push(`${prefix}.blindComparison.ties must be a non-negative integer`);
      }
    } else {
      errors.push(`${prefix}.blindComparison must be an object or null`);
    }
  }

  // Validate usage
  if (isRecord(value.usage)) {
    validateOptionalInteger(value.usage.totalTokens, `${prefix}.usage.totalTokens`, errors);
    validateOptionalNumber(value.usage.durationSeconds, `${prefix}.usage.durationSeconds`, errors);
  } else {
    errors.push(`${prefix}.usage must be an object`);
  }

  if (value.reportUrl !== null && typeof value.reportUrl !== 'string') {
    errors.push(`${prefix}.reportUrl must be a string or null`);
  }

  // Validate activation (optional)
  if (value.activation !== undefined && value.activation !== null) {
    if (isRecord(value.activation)) {
      validateActivationCounts(value.activation.shouldTrigger, `${prefix}.activation.shouldTrigger`, errors);
      validateActivationCounts(value.activation.shouldNotTrigger, `${prefix}.activation.shouldNotTrigger`, errors);
    } else {
      errors.push(`${prefix}.activation must be an object or null`);
    }
  }

  // Validate trials (optional)
  if (value.trials !== undefined) {
    if (isRecord(value.trials)) {
      if (!Number.isSafeInteger(value.trials.count) || (value.trials.count as number) < 2) {
        errors.push(`${prefix}.trials.count must be an integer >= 2`);
      }

      // Validate passRateWithSkill min/max
      if (isRecord(value.trials.passRateWithSkill)) {
        validatePassRate(value.trials.passRateWithSkill.min, `${prefix}.trials.passRateWithSkill.min`, errors);
        validatePassRate(value.trials.passRateWithSkill.max, `${prefix}.trials.passRateWithSkill.max`, errors);

        if (typeof value.trials.passRateWithSkill.min === 'number'
          && typeof value.trials.passRateWithSkill.max === 'number'
          && value.trials.passRateWithSkill.min > value.trials.passRateWithSkill.max) {
          errors.push(`${prefix}.trials.passRateWithSkill.min must not be greater than max`);
        }
      } else {
        errors.push(`${prefix}.trials.passRateWithSkill must be an object`);
      }

      // Validate passRateWithoutSkill min/max (can be null)
      if (value.trials.passRateWithoutSkill !== null) {
        if (isRecord(value.trials.passRateWithoutSkill)) {
          validatePassRate(value.trials.passRateWithoutSkill.min, `${prefix}.trials.passRateWithoutSkill.min`, errors);
          validatePassRate(value.trials.passRateWithoutSkill.max, `${prefix}.trials.passRateWithoutSkill.max`, errors);

          if (typeof value.trials.passRateWithoutSkill.min === 'number'
            && typeof value.trials.passRateWithoutSkill.max === 'number'
            && value.trials.passRateWithoutSkill.min > value.trials.passRateWithoutSkill.max) {
            errors.push(`${prefix}.trials.passRateWithoutSkill.min must not be greater than max`);
          }
        } else {
          errors.push(`${prefix}.trials.passRateWithoutSkill must be an object or null`);
        }
      }
    } else {
      errors.push(`${prefix}.trials must be an object`);
    }
  }
};

const validateHistoryEntry = (value: unknown, prefix: string, errors: string[]): void => {
  if (!isRecord(value)) {
    errors.push(`${prefix} must be an object`);
    return;
  }

  if (!Number.isSafeInteger(value.iteration) || (value.iteration as number) < 0) {
    errors.push(`${prefix}.iteration must be a non-negative integer`);
  }
  if (typeof value.date !== 'string') {
    errors.push(`${prefix}.date must be a string`);
  }
  if (value.skillVersion !== null && typeof value.skillVersion !== 'string') {
    errors.push(`${prefix}.skillVersion must be a string or null`);
  }
  if (!Number.isSafeInteger(value.evalsRun) || (value.evalsRun as number) < 0) {
    errors.push(`${prefix}.evalsRun must be a non-negative integer`);
  }

  validatePassRate(value.passRateWithSkill, `${prefix}.passRateWithSkill`, errors);
  validateOptionalPassRate(value.passRateWithoutSkill, `${prefix}.passRateWithoutSkill`, errors);
  validateOptionalInteger(value.totalTokens, `${prefix}.totalTokens`, errors);
};

const validatePassRate = (value: unknown, field: string, errors: string[]): void => {
  if (typeof value !== 'number' || value < 0 || value > 1) {
    errors.push(`${field} must be a number in [0,1]`);
  }
};

const validateOptionalPassRate = (value: unknown, field: string, errors: string[]): void => {
  if (value !== null && (typeof value !== 'number' || (value) < 0 || (value) > 1)) {
    errors.push(`${field} must be a number in [0,1] or null`);
  }
};

const validateOptionalInteger = (value: unknown, field: string, errors: string[]): void => {
  if (value !== null && (!Number.isSafeInteger(value) || (value as number) < 0)) {
    errors.push(`${field} must be a non-negative integer or null`);
  }
};

const validateOptionalNumber = (value: unknown, field: string, errors: string[]): void => {
  if (value !== null && (typeof value !== 'number' || (value) < 0)) {
    errors.push(`${field} must be a non-negative number or null`);
  }
};

const validateActivationCounts = (value: unknown, field: string, errors: string[]): void => {
  if (!isRecord(value)) {
    errors.push(`${field} must be an object`);
    return;
  }

  if (!Number.isSafeInteger(value.total) || (value.total as number) < 0) {
    errors.push(`${field}.total must be a non-negative integer`);
  }
  if (!Number.isSafeInteger(value.triggered) || (value.triggered as number) < 0) {
    errors.push(`${field}.triggered must be a non-negative integer`);
  }

  // triggered must be <= total
  if (Number.isSafeInteger(value.total) && Number.isSafeInteger(value.triggered) && (value.triggered as number) > (value.total as number)) {
    errors.push(`${field}.triggered must be less than or equal to ${field}.total`);
  }
};

/**
 * Validate and extract activation data from raw input.
 * @param value - Raw activation data
 * @returns Validated activation object with shouldTrigger and shouldNotTrigger
 * @throws {RegistryError} With code EVALS.INVALID_ACTIVATION if malformed
 */
export const validateActivationData = (value: unknown): {
  shouldTrigger: { total: number; triggered: number };
  shouldNotTrigger: { total: number; triggered: number };
} => {
  const errors: string[] = [];

  if (!isRecord(value)) {
    throw new RegistryError({
      code: 'EVALS.INVALID_ACTIVATION',
      message: 'activation file: must be an object'
    });
  }

  // Validate shouldTrigger
  const shouldTrigger = value.shouldTrigger;
  if (isRecord(shouldTrigger)) {
    if (!Number.isSafeInteger(shouldTrigger.total) || (shouldTrigger.total as number) < 0) {
      errors.push('activation file: shouldTrigger.total must be a non-negative integer');
    }
    if (!Number.isSafeInteger(shouldTrigger.triggered) || (shouldTrigger.triggered as number) < 0) {
      errors.push('activation file: shouldTrigger.triggered must be a non-negative integer');
    }
    if (Number.isSafeInteger(shouldTrigger.total) && Number.isSafeInteger(shouldTrigger.triggered)
      && (shouldTrigger.triggered as number) > (shouldTrigger.total as number)) {
      errors.push('activation file: shouldTrigger.triggered must be less than or equal to shouldTrigger.total');
    }
  } else {
    errors.push('activation file: shouldTrigger must be an object');
  }

  // Validate shouldNotTrigger
  const shouldNotTrigger = value.shouldNotTrigger;
  if (isRecord(shouldNotTrigger)) {
    if (!Number.isSafeInteger(shouldNotTrigger.total) || (shouldNotTrigger.total as number) < 0) {
      errors.push('activation file: shouldNotTrigger.total must be a non-negative integer');
    }
    if (!Number.isSafeInteger(shouldNotTrigger.triggered) || (shouldNotTrigger.triggered as number) < 0) {
      errors.push('activation file: shouldNotTrigger.triggered must be a non-negative integer');
    }
    if (Number.isSafeInteger(shouldNotTrigger.total) && Number.isSafeInteger(shouldNotTrigger.triggered)
      && (shouldNotTrigger.triggered as number) > (shouldNotTrigger.total as number)) {
      errors.push('activation file: shouldNotTrigger.triggered must be less than or equal to shouldNotTrigger.total');
    }
  } else {
    errors.push('activation file: shouldNotTrigger must be an object');
  }

  if (errors.length > 0) {
    throw new RegistryError({
      code: 'EVALS.INVALID_ACTIVATION',
      message: errors.join('; ')
    });
  }

  // TypeScript knows shouldTrigger and shouldNotTrigger are Records at this point (validation passed)
  const validatedShouldTrigger = shouldTrigger as Record<string, unknown>;
  const validatedShouldNotTrigger = shouldNotTrigger as Record<string, unknown>;

  return {
    shouldTrigger: {
      total: validatedShouldTrigger.total as number,
      triggered: validatedShouldTrigger.triggered as number
    },
    shouldNotTrigger: {
      total: validatedShouldNotTrigger.total as number,
      triggered: validatedShouldNotTrigger.triggered as number
    }
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const invalidSummary = (errors: string[]): RegistryError =>
  new RegistryError({
    code: 'EVALS.INVALID_SUMMARY',
    message: errors.join('; ')
  });
