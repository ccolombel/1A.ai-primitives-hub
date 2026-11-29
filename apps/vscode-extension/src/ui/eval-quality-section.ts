/**
 * Renders the eval quality section HTML.
 */

import {
  formatSignedPoints,
} from './eval-quality-view';
import type {
  EvalQualityView,
} from './eval-quality-view';

/**
 * Render the evaluation quality section for the bundle details panel.
 * Returns an empty string when no eval data is available.
 * @param view
 * @param escapeHtml
 */
export function renderEvalQualitySection(
  view: EvalQualityView | undefined,
  escapeHtml: (s: string) => string
): string {
  if (!view) {
    return '';
  }

  const itemsHtml = view.items
    .map((item, index) => {
      const subheading = `<h3 class="eval-item-heading">${escapeHtml(item.itemId)} (${escapeHtml(item.kind)})</h3>`;
      const separator = index > 0 ? '<hr class="eval-item-separator">' : '';

      const passRateHtml = item.withoutSkillPercent === null
        ? `<div class="eval-pass-rate">${item.withSkillPercent}% pass with skill</div>`
        : `<div class="eval-pass-rate">${item.withSkillPercent}% pass with skill · ${item.withoutSkillPercent}% without</div>`;

      const deltaHtml = item.deltaPoints === null
        ? ''
        : `<div class="eval-delta">${formatSignedPoints(item.deltaPoints)} points</div>`;

      const previousDeltaHtml = item.previousDeltaPoints === null
        ? ''
        : `<div class="eval-previous-delta">${formatSignedPoints(item.previousDeltaPoints)} pts vs previous version</div>`;

      const blindHtml = item.blind
        ? `<div class="eval-blind">${escapeHtml(item.blind)}</div>`
        : '';

      const activationHtml = item.activation
        ? `<div class="eval-activation">${escapeHtml(item.activation)}</div>`
        : '';

      const trialsRangeHtml = item.trialsRange
        ? `<div class="eval-trials-range">${escapeHtml(item.trialsRange)}</div>`
        : '';

      const reportButtonHtml = item.reportUrl && isHttpsUrl(item.reportUrl)
        ? `<button type="button" class="primary-button" data-action="openEvalReport" data-url="${escapeHtml(item.reportUrl)}">Open full report</button>`
        : '';

      const evalCasesButtonHtml = item.evalCasesPath
        ? `<button type="button" class="primary-button" data-action="openEvalCases" data-path="${escapeHtml(item.evalCasesPath)}" data-url="${escapeHtml(item.evalCasesUrl ?? '')}">Open eval cases</button>`
        : '';

      const historyRowsHtml = item.history.length > 0
        ? item.history
          .map((h) => {
            const versionCell = h.skillVersion === null
              ? '<td>—</td>'
              : `<td>v${escapeHtml(h.skillVersion)}</td>`;
            const withoutCell = h.withoutSkillPercent === null
              ? '<td>—</td>'
              : `<td>${h.withoutSkillPercent}%</td>`;
            return `<tr><td>${escapeHtml(h.date)}</td>${versionCell}<td>${h.withSkillPercent}%</td>${withoutCell}</tr>`;
          })
          .join('')
        : '';

      const historyTableHtml = historyRowsHtml
        ? `<div class="eval-history">
              <table class="eval-history-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Skill version</th>
                    <th>With skill</th>
                    <th>Without</th>
                  </tr>
                </thead>
                <tbody>
                  ${historyRowsHtml}
                </tbody>
              </table>
            </div>`
        : '';

      return `
        ${separator}
        <div class="eval-item">
          ${subheading}
          ${passRateHtml}
          ${deltaHtml}
          ${previousDeltaHtml}
          ${blindHtml}
          ${activationHtml}
          ${trialsRangeHtml}
          <div class="eval-meta">
            <div>${item.skillVersion ? `v${escapeHtml(item.skillVersion)} · ` : ''}${escapeHtml(item.evalsRun)} · ${escapeHtml(item.models)} · ${escapeHtml(item.harness)} · ${escapeHtml(item.date)}</div>
            <div>${escapeHtml(item.tokens)} · ${escapeHtml(item.apiTime)}</div>
          </div>
          ${historyTableHtml}
          <div class="eval-caveat">${escapeHtml(item.caveat)}</div>
          ${reportButtonHtml}
          ${evalCasesButtonHtml}
        </div>
      `;
    })
    .join('');

  return `
    <div class="section">
      <h2><i class="fa-icon fa-circle-check"></i> Quality</h2>
      ${itemsHtml}
    </div>
  `;
}

function isHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
