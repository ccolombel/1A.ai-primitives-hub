/**
 * Attach eval summary to deployment manifest.
 * @module domain/evals/attach-eval-summary
 */
import {
  RegistryError,
} from '../registry-error';
import type {
  EvalSummary,
} from './types';

/**
 * Attach an eval summary to a deployment manifest.
 * @param manifest - The deployment manifest (modified with evals property).
 * @param summary - The eval summary to attach.
 * @returns The manifest with the evals property added.
 * @throws {RegistryError} With code EVALS.UNKNOWN_ITEM if any summary item key
 * does not match a manifest item id.
 */
export const attachEvalSummary = (
  manifest: Record<string, unknown>,
  summary: EvalSummary
): Record<string, unknown> => {
  // Determine which field to validate against: items[].id or prompts[].id
  const items = manifest.items;
  const prompts = manifest.prompts;

  let validIds: string[];
  if (Array.isArray(items) && items.length > 0) {
    // Governed path: check against items[].id
    validIds = items
      .filter((item): item is { id: string } =>
        typeof item === 'object' && item !== null && typeof (item).id === 'string'
      )
      .map((item) => item.id);
  } else if (Array.isArray(prompts) && prompts.length > 0) {
    // Legacy path: check against prompts[].id
    validIds = prompts
      .filter((prompt): prompt is { id: string } =>
        typeof prompt === 'object' && prompt !== null && typeof (prompt).id === 'string'
      )
      .map((prompt) => prompt.id);
  } else {
    // No items or prompts to validate against
    validIds = [];
  }

  // Find unknown keys in the summary
  const summaryKeys = Object.keys(summary.items);
  const unknownKeys = summaryKeys.filter((key) => !validIds.includes(key));

  if (unknownKeys.length > 0) {
    const message = `Unknown eval summary items: ${unknownKeys.join(', ')}. Valid ids: ${validIds.join(', ')}`;
    throw new RegistryError({
      code: 'EVALS.UNKNOWN_ITEM',
      message
    });
  }

  return {
    ...manifest,
    evals: summary
  };
};
