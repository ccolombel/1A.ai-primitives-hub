/**
 * Tests for eval quality section HTML rendering.
 */

import * as assert from 'node:assert';
import {
  suite,
  test,
} from 'mocha';
import {
  renderEvalQualitySection,
} from '../../src/ui/eval-quality-section';
import type {
  EvalQualityView,
} from '../../src/ui/eval-quality-view';

const escapeHtml = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

suite('renderEvalQualitySection', () => {
  test('returns an empty string without evals', () => {
    const result = renderEvalQualitySection(undefined, escapeHtml);

    assert.strictEqual(result, '');
  });

  test('renders pass rates, delta, blind result, history rows and the caveat', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [
            { iteration: 1, date: '2026-12-01', skillVersion: null, withSkillPercent: 86, withoutSkillPercent: 52 }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('86% pass with skill'));
    assert.ok(html.includes('52% without'));
    assert.ok(html.includes('+34 points'));
    assert.ok(html.includes('Blind comparison vs no skill: 6 wins, 1 loss, 1 tie'));
    assert.ok(html.includes('2026-12-01'));
    assert.ok(html.includes('Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.'));
  });

  test('renders caveat with activation when it is present', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: "Picked when it should: 7/7 · when it shouldn't: 0/4",
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Check for the activation line (the apostrophe will be HTML-escaped)
    assert.ok(html.includes('Picked when it should: 7/7'));
    assert.ok(html.includes('when it shouldn&#039;t: 0/4'));
    assert.ok(html.includes('Single trial, one model, LLM-graded. Prototype.'));
    assert.ok(!html.includes('Skill triggering is not measured.'));
  });

  test('renders caveat without activation when it is not present', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.'));
  });

  test('escapes untrusted model and harness strings', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: '<img src=x onerror=1>',
          harness: '<script>alert("xss")</script>',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('&lt;img src=x onerror=1&gt;'));
    assert.ok(!html.includes('<img src=x onerror=1>'));
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(!html.includes('<script>alert("xss")</script>'));
  });

  test('omits the report button for http: URLs', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'http://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(!html.includes('Open full report'));
    assert.ok(!html.includes('data-action="openEvalReport"'));
  });

  test('omits the report button for javascript: URLs', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'javascript:alert(1)',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(!html.includes('Open full report'));
    assert.ok(!html.includes('data-action="openEvalReport"'));
  });

  test('renders the report button for https: URLs', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('Open full report'));
    assert.ok(html.includes('data-action="openEvalReport"'));
    assert.ok(html.includes('data-url="https://example.com/report"'));
  });

  test('renders previousDeltaPoints when present', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: 13,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('+13 pts vs previous version'));
  });

  test('renders negative previousDeltaPoints with U+2212', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: -5,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('−5 pts vs previous version'));
  });

  test('renders multiple items with subheadings and separators', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · 2 primitives', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        },
        {
          itemId: 'skill-2',
          kind: 'skill',
          withSkillPercent: 75,
          withoutSkillPercent: 60,
          deltaPoints: 15,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 3 wins, 1 loss, 1 tie',
          tokens: '500K tokens',
          apiTime: 'model API time 5m 00s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '5 cases',
          reportUrl: 'https://example.com/report2',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Both item IDs should be rendered
    assert.ok(html.includes('skill-1'));
    assert.ok(html.includes('skill-2'));
    // Separator should be present (second item has it)
    assert.ok(html.includes('<hr class="eval-item-separator">'));
    // Check that numbers stay with their items
    assert.ok(html.includes('86% pass with skill'));
    assert.ok(html.includes('75% pass with skill'));
  });

  test('renders history with actual dates and null withoutSkill value', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [
            { iteration: 1, date: '2026-11-15', skillVersion: null, withSkillPercent: 80, withoutSkillPercent: 50 },
            { iteration: 2, date: '2026-11-20', skillVersion: null, withSkillPercent: 83, withoutSkillPercent: null }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Verify history table headers
    assert.ok(html.includes('<th>Date</th>'));
    assert.ok(html.includes('<th>With skill</th>'));
    assert.ok(html.includes('<th>Without</th>'));
    // Verify first history row (both with and without values)
    assert.ok(html.includes('<td>2026-11-15</td>'));
    assert.ok(html.includes('<td>80%</td>'));
    assert.ok(html.includes('<td>50%</td>'));
    // Verify second history row (with null withoutSkill rendered as em dash)
    assert.ok(html.includes('<td>2026-11-20</td>'));
    assert.ok(html.includes('<td>83%</td>'));
    assert.ok(html.includes('<td>—</td>'));
  });

  test('renders the across-trials range line', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +16 pts with skill', tooltip: 'skill-eval · claude-sonnet-4.5 · 2026-11-27 · 10 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 87,
          withoutSkillPercent: 71,
          deltaPoints: 16,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'claude-sonnet-4.5',
          harness: 'claude-code',
          date: '2026-11-27',
          evalsRun: '10 cases',
          reportUrl: null,
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: '3 trials, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: 'Across 3 trials: with skill 79–94%, without 60–83%',
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('Across 3 trials: with skill 79–94%, without 60–83%'));
  });

  test('no trials field renders exactly as before', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: 'Blind comparison vs no skill: 6 wins, 1 loss, 1 tie',
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Should not include the trials line
    assert.ok(!html.includes('Across'));
    assert.ok(!html.includes('trials'));
  });

  test('history table shows a Skill version column', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: null,
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [
            { iteration: 1, date: '2026-11-15', skillVersion: '0.1.0', withSkillPercent: 80, withoutSkillPercent: 50 },
            { iteration: 2, date: '2026-11-20', skillVersion: '0.2.0', withSkillPercent: 83, withoutSkillPercent: 51 }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Check header
    assert.ok(html.includes('<th>Skill version</th>'));
    // Check first row
    assert.ok(html.includes('<td>v0.1.0</td>'));
    // Check second row
    assert.ok(html.includes('<td>v0.2.0</td>'));
  });

  test('null skill version renders the placeholder', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: null,
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [
            { iteration: 1, date: '2026-11-15', skillVersion: null, withSkillPercent: 80, withoutSkillPercent: 50 }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Check that null renders as em dash (U+2014)
    const match = html.match(/<tr><td>2026-11-15<\/td><td>([^<]+)<\/td><td>80%<\/td><td>50%<\/td><\/tr>/);
    assert.ok(match, 'History row not found');
    assert.strictEqual(match[1], '—');
  });

  test('escapes a hostile skill version', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: null,
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [
            { iteration: 1, date: '2026-11-15', skillVersion: '<script>alert("xss")</script>', withSkillPercent: 80, withoutSkillPercent: 50 }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Check that the hostile version is escaped
    assert.ok(html.includes('v&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(!html.includes('<script>alert("xss")</script>'));
  });

  test('meta line starts with the latest skill version', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: null,
          activation: null,
          framework: 'skill-eval',
          skillVersion: '0.2.0',
          history: [
            { iteration: 1, date: '2026-11-15', skillVersion: '0.1.0', withSkillPercent: 80, withoutSkillPercent: 50 },
            { iteration: 2, date: '2026-11-20', skillVersion: '0.2.0', withSkillPercent: 83, withoutSkillPercent: 51 }
          ],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Meta line should start with v0.2.0
    assert.ok(html.includes('<div>v0.2.0 · 8 cases · gpt-6-luna · gpt-6-luna · 2026-12-01</div>'));
  });

  test('renders Open eval cases button when path is known', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: 'evals/skill-eval.json',
          evalCasesUrl: 'https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json'
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('Open eval cases'));
    assert.ok(html.includes('data-action="openEvalCases"'));
    assert.ok(html.includes('data-path="evals/skill-eval.json"'));
    assert.ok(html.includes('data-url="https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json"'));
  });

  test('omits Open eval cases button when path is null', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: null,
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(!html.includes('Open eval cases'));
    assert.ok(!html.includes('data-action="openEvalCases"'));
  });

  test('escapes path and URL attributes in Open eval cases button', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: 'evals/test"onclick="alert(1)',
          evalCasesUrl: 'https://evil.com/"onclick="alert(1)'
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    // Check that the path and URL are escaped
    assert.ok(html.includes('evals/test&quot;onclick=&quot;alert(1)'));
    assert.ok(html.includes('https://evil.com/&quot;onclick=&quot;alert(1)'));
    assert.ok(!html.includes('onclick="alert(1)'));
  });

  test('renders Open eval cases button with empty URL when URL is null', () => {
    const view: EvalQualityView = {
      badge: { label: 'Evaluated · +34 pts with skill', tooltip: 'skill-eval · gpt-6-luna · 2026-12-01 · 8 cases' },
      items: [
        {
          itemId: 'skill-1',
          kind: 'skill',
          withSkillPercent: 86,
          withoutSkillPercent: 52,
          deltaPoints: 34,
          previousDeltaPoints: null,
          blind: null,
          tokens: '1.2M tokens',
          apiTime: 'model API time 14m 05s',
          models: 'gpt-6-luna',
          harness: 'gpt-6-luna',
          date: '2026-12-01',
          evalsRun: '8 cases',
          reportUrl: 'https://example.com/report',
          activation: null,
          framework: 'skill-eval',
          skillVersion: null,
          history: [],
          caveat: 'Single trial, one model, LLM-graded. Skill triggering is not measured. Prototype.',
          trialsRange: null,
          evalCasesPath: 'evals/skill-eval.json',
          evalCasesUrl: null
        }
      ]
    };

    const html = renderEvalQualitySection(view, escapeHtml);

    assert.ok(html.includes('Open eval cases'));
    assert.ok(html.includes('data-action="openEvalCases"'));
    assert.ok(html.includes('data-path="evals/skill-eval.json"'));
    assert.ok(html.includes('data-url=""'));
  });
});
