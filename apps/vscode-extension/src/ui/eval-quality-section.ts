/**
 * Renders the eval quality section HTML: three questions a developer asks before installing
 * (does it help, is it used at the right time, is this version better), each answered by a
 * number and a small chart with a text alternative, then how it was measured.
 */

import {
  formatSignedPoints,
} from './eval-quality-view';
import type {
  EvalQualityItemView,
  EvalQualityView,
  PercentRange,
} from './eval-quality-view';

type Escape = (s: string) => string;

/**
 * Render the evaluation quality section for the bundle details panel.
 * Returns an empty string when no eval data is available.
 * @param view
 * @param escapeHtml
 */
export function renderEvalQualitySection(
  view: EvalQualityView | undefined,
  escapeHtml: Escape
): string {
  if (!view) {
    return '';
  }

  const itemsHtml = view.items
    .map((item, index) => {
      const separator = index > 0 ? '<hr class="eval-item-separator">' : '';
      return `
        ${separator}
        <div class="eval-item">
          ${renderHead(item, escapeHtml)}
          <div class="eval-tiles">
            ${renderHelpTile(item)}
            ${renderTriggerTile(item)}
            ${renderVersionTile(item, escapeHtml)}
          </div>
          ${renderHow(item, escapeHtml)}
          <div class="eval-actions">
            ${renderButtons(item, escapeHtml)}
            <span class="eval-caveat">${escapeHtml(item.caveat)}</span>
          </div>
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

function renderHead(item: EvalQualityItemView, escapeHtml: Escape): string {
  const version = item.skillVersion ? `v${escapeHtml(item.skillVersion)} · ` : '';
  return `<div class="eval-head">
    <h3 class="eval-item-heading">${escapeHtml(item.itemId)} <span class="eval-kind">${escapeHtml(item.kind)}</span></h3>
    <span class="eval-when">${version}measured ${escapeHtml(item.date)}</span>
  </div>`;
}

/**
 * Position of a percent value on the axis [axisMin, 100], as a CSS percentage with one decimal.
 * @param value
 * @param axisMin
 */
function position(value: number, axisMin: number): string {
  const clamped = Math.min(100, Math.max(axisMin, value));
  return `${(((clamped - axisMin) / (100 - axisMin)) * 100).toFixed(1)}%`;
}

function span(from: number, to: number, axisMin: number): string {
  return `${(((to - from) / (100 - axisMin)) * 100).toFixed(1)}%`;
}

function track(label: string, cls: string, range: PercentRange, axisMin: number): string {
  const band = range.max > range.min
    ? `<span class="eval-band ${cls}" style="left:${position(range.min, axisMin)};width:${span(range.min, range.max, axisMin)}"></span>`
    : '';
  return `<div class="eval-track">
    <span class="eval-lbl">${label}</span>
    <div class="eval-rail">${band}<span class="eval-pt ${cls}" style="left:${position(range.mean, axisMin)}"></span></div>
    <span class="eval-v">${range.mean}%</span>
  </div>`;
}

function axis(axisMin: number): string {
  const middle = Math.round((axisMin + 100) / 2);
  return `<div class="eval-axis" aria-hidden="true"><span></span><div class="eval-ticks"><span>${axisMin}%</span><span>${middle}%</span><span>100%</span></div><span></span></div>`;
}

function describeRange(range: PercentRange, trialsCount: number | null): string {
  return trialsCount !== null && range.max > range.min
    ? `${range.mean}% (${range.min} to ${range.max}%)`
    : `${range.mean}%`;
}

function renderHelpTile(item: EvalQualityItemView): string {
  const { withSkill, withoutSkill, trialsCount } = item.range;
  const trialsNote = trialsCount === null ? '' : ` across ${trialsCount} trials`;
  const withText = trialsCount !== null && withSkill.max > withSkill.min
    ? `${withSkill.mean}% (${withSkill.min} to ${withSkill.max}%${trialsNote})`
    : `${withSkill.mean}%`;
  const aria = withoutSkill
    ? `With the skill ${withText}; without ${describeRange(withoutSkill, trialsCount)}`
    : `With the skill ${withText}`;

  const gain = item.deltaPoints === null
    ? ''
    : `<div class="eval-gain ${item.deltaPoints >= 0 ? 'good' : 'bad'}">${formatSignedPoints(item.deltaPoints)} pts</div>`;
  const note = trialsCount === null ? 'One trial: no range.' : `Bands: lowest and highest of ${trialsCount} trials.`;
  const blind = item.blindCounts && item.blindCounts.mode === 'baseline'
    ? `<div class="eval-note">Blind judge preferred the skill in ${item.blindCounts.skillWins} of ${blindTotal(item.blindCounts)}</div>`
    : '';

  return `<div class="eval-tile" data-tile="help">
    <div class="eval-q">Does it help?</div>
    <div class="eval-line"><div class="eval-big">${item.withSkillPercent}%<small>checks met with it</small></div>${gain}</div>
    <div class="eval-chart" role="img" aria-label="${aria}">
      ${track('with', 'w', withSkill, item.axisMin)}
      ${withoutSkill ? track('without', 'wo', withoutSkill, item.axisMin) : ''}
      ${axis(item.axisMin)}
    </div>
    <div class="eval-note">${note}</div>
    ${blind}
  </div>`;
}

function dots(triggered: number, total: number, hitClass: string, restClass: string): string {
  return Array.from({ length: total }, (_, i) => `<span class="eval-dot${i < triggered ? hitClass : restClass}"></span>`).join('');
}

function renderTriggerTile(item: EvalQualityItemView): string {
  const counts = item.activationCounts;
  if (!counts) {
    return '';
  }
  const wrong = counts.shouldNot.triggered;
  return `<div class="eval-tile" data-tile="trigger">
    <div class="eval-q">Is it used at the right time?</div>
    <div class="eval-big">${counts.should.triggered}<small>of ${counts.should.total} picked when it should</small></div>
    <div class="eval-dots" role="img" aria-label="Picked ${counts.should.triggered} of ${counts.should.total} times when it should">
      ${dots(counts.should.triggered, counts.should.total, ' on', ' miss')}
    </div>
    <div class="eval-line2"><span class="${wrong === 0 ? 'good' : 'bad'}">${wrong}</span> of ${counts.shouldNot.total} picked when it shouldn’t</div>
    <div class="eval-dots" role="img" aria-label="Picked ${wrong} of ${counts.shouldNot.total} times when it should not">${dots(wrong, counts.shouldNot.total, ' bad', '')}</div>
    <div class="eval-note">Read from the agent’s session log: no judge model.</div>
  </div>`;
}

function renderVersionTile(item: EvalQualityItemView, escapeHtml: Escape): string {
  if (!item.previous || item.previousDeltaPoints === null) {
    return '';
  }
  const currentLabel = item.skillVersion ? `v${item.skillVersion}` : 'this version';
  const rows: { label: string; percent: number }[] = item.history.length >= 2
    ? item.history.map((h) => ({ label: h.skillVersion ? `v${h.skillVersion}` : `iteration ${h.iteration}`, percent: h.withSkillPercent }))
    : [{ label: item.previous.label, percent: item.previous.percent }, { label: currentLabel, percent: item.withSkillPercent }];
  const aria = rows.map((r) => `${r.label} ${r.percent}%`).join(', ');
  const rowsHtml = rows
    .map((r, i) => track(escapeHtml(r.label), i === rows.length - 1 ? 'w' : 'prev', { mean: r.percent, min: r.percent, max: r.percent }, item.axisMin))
    .join('');

  const blind = item.blindCounts && item.blindCounts.mode === 'regression' ? item.blindCounts : null;
  const blindHtml = blind
    ? `<div class="eval-line2">Blind judge preferred ${escapeHtml(currentLabel)} in ${blind.skillWins} of ${blindTotal(blind)}</div>
      <div class="eval-split" role="img" aria-label="${blind.skillWins} wins, ${blind.otherWins} losses, ${blind.ties} ties">
        <span class="eval-split-w" style="width:${share(blind.skillWins, blind)}"></span>
        <span class="eval-split-t" style="width:${share(blind.ties, blind)}"></span>
        <span class="eval-split-o" style="width:${share(blind.otherWins, blind)}"></span>
      </div>
      <div class="eval-note">The judge saw both answers without knowing which was which.</div>`
    : '';

  return `<div class="eval-tile" data-tile="version">
    <div class="eval-q">Is this version better?</div>
    <div class="eval-big">${formatSignedPoints(item.previousDeltaPoints)}<small>pts vs ${escapeHtml(item.previous.label)}</small></div>
    <div class="eval-chart" role="img" aria-label="${escapeHtml(aria)}">
      ${rowsHtml}
      ${axis(item.axisMin)}
    </div>
    ${blindHtml}
  </div>`;
}

function blindTotal(blind: { skillWins: number; otherWins: number; ties: number }): number {
  return blind.skillWins + blind.otherWins + blind.ties;
}

function share(n: number, blind: { skillWins: number; otherWins: number; ties: number }): string {
  const total = blindTotal(blind);
  return total === 0 ? '0%' : `${((n / total) * 100).toFixed(1)}%`;
}

function renderHow(item: EvalQualityItemView, escapeHtml: Escape): string {
  const trials = item.range.trialsCount === null ? '' : ` × ${item.range.trialsCount} trials`;
  const triggering = item.activationCounts ? '<span>triggering read from session logs, no judge</span>' : '';
  return `<div class="eval-how">
    <span class="eval-how-h">How it was measured</span>
    <span>${escapeHtml(item.evalsRun)}${trials}</span>
    <span>graded by an LLM (${escapeHtml(item.models)})</span>
    ${triggering}
    <span>${escapeHtml(item.harness)}</span>
    <span>${escapeHtml(item.framework)}</span>
    <span>${escapeHtml(item.tokens)} · ${escapeHtml(item.apiTime)}</span>
  </div>`;
}

function renderButtons(item: EvalQualityItemView, escapeHtml: Escape): string {
  const report = item.reportUrl && isHttpsUrl(item.reportUrl)
    ? `<button type="button" class="primary-button" data-action="openEvalReport" data-url="${escapeHtml(item.reportUrl)}">Open full report</button>`
    : '';
  const cases = item.evalCasesPath
    ? `<button type="button" class="primary-button secondary" data-action="openEvalCases" data-path="${escapeHtml(item.evalCasesPath)}"
        data-url="${escapeHtml(item.evalCasesUrl ?? '')}">Open eval cases</button>`
    : '';
  return report + cases;
}

function isHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
