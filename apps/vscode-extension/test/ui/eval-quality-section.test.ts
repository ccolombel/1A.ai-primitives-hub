/**
 * Tests for the eval quality section HTML: three questions, each answered by a number and a chart.
 */

import * as assert from 'node:assert';
import type {
  EvalSummary,
} from '@ai-primitives-hub/core';
import {
  suite,
  test,
} from 'mocha';
import {
  renderEvalQualitySection,
} from '../../src/ui/eval-quality-section';
import {
  describeEvalQuality,
} from '../../src/ui/eval-quality-view';

const escapeHtml = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
};

type Item = EvalSummary['items'][string];

/** The real v0.2.0 numbers of green-code-skill. */
function v020(): Item {
  return {
    kind: 'skill',
    framework: { name: 'skill-eval', version: 'skill-eval 2b78340' },
    suite: { evalCount: 8, sha256: 'abc', path: 'evals/skills/green-code-skill/evals.json' },
    latest: {
      iteration: 2,
      date: '2026-11-27T20:06:26Z',
      evalsRun: 8,
      harness: 'copilot-cli 1.0.106',
      models: ['gpt-6-luna'],
      passRate: { withSkill: 0.9542, withoutSkill: 0.7146, previous: 0.8708 },
      blindComparison: { mode: 'regression', skillWins: 15, otherWins: 9, ties: 0 },
      usage: { totalTokens: 13_221_857, durationSeconds: 2345.953 },
      reportUrl: 'https://example.com/report/',
      trials: { count: 3, passRateWithSkill: { min: 0.9437, max: 0.9688 }, passRateWithoutSkill: { min: 0.6, max: 0.8313 } },
      activation: { shouldTrigger: { total: 18, triggered: 15 }, shouldNotTrigger: { total: 18, triggered: 0 } }
    },
    history: [
      { iteration: 1, date: '2026-11-27T19:22:25Z', skillVersion: '0.1.0', evalsRun: 8, passRateWithSkill: 0.8708, passRateWithoutSkill: 0.7146, totalTokens: 16_655_906 },
      { iteration: 2, date: '2026-11-27T20:06:26Z', skillVersion: '0.2.0', evalsRun: 8, passRateWithSkill: 0.9542, passRateWithoutSkill: 0.7146, totalTokens: 13_221_857 }
    ]
  };
}

/** A first evaluation: one trial, baseline blind comparison, no triggering check, no previous version. */
function firstRun(): Item {
  return {
    kind: 'skill',
    framework: { name: 'skill-eval', version: '1.0.0' },
    suite: { evalCount: 8, sha256: 'abc' },
    latest: {
      iteration: 1,
      date: '2026-12-01T12:00:00Z',
      evalsRun: 8,
      harness: 'copilot-cli 1.0.106',
      models: ['gpt-6-luna'],
      passRate: { withSkill: 0.86, withoutSkill: 0.52, previous: null },
      blindComparison: { mode: 'baseline', skillWins: 6, otherWins: 1, ties: 1 },
      usage: { totalTokens: 1_234_567, durationSeconds: 845 },
      reportUrl: 'https://example.com/report'
    },
    history: [
      { iteration: 1, date: '2026-12-01T12:00:00Z', skillVersion: null, evalsRun: 8, passRateWithSkill: 0.86, passRateWithoutSkill: 0.52, totalTokens: 1_234_567 }
    ]
  };
}

function render(items: Record<string, Item>, context?: { repository?: string; ref?: string }): string {
  return renderEvalQualitySection(describeEvalQuality({ schemaVersion: 1, items }, context), escapeHtml);
}

function tile(html: string, name: string): string {
  const start = html.indexOf(`data-tile="${name}"`);
  if (start === -1) {
    return '';
  }
  const next = html.indexOf('data-tile="', start + 10);
  const end = next === -1 ? html.indexOf('class="eval-how"', start) : next;
  return html.slice(start, end);
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

suite('renderEvalQualitySection', () => {
  test('returns an empty string without evals', () => {
    assert.strictEqual(renderEvalQualitySection(undefined, escapeHtml), '');
  });

  test('header names the item, its version and the measurement date', () => {
    const html = render({ 'green-code-skill': v020() });
    assert.ok(html.includes('green-code-skill'));
    assert.ok(html.includes('v0.2.0 · measured 2026-11-27'));
  });

  test('"Does it help?" answers with the with-skill share and the gain', () => {
    const help = tile(render({ 'green-code-skill': v020() }), 'help');
    assert.ok(help.includes('Does it help?'));
    assert.ok(help.includes('95%'));
    assert.ok(help.includes('checks met with it'));
    assert.ok(help.includes('+24 pts'));
    assert.ok(help.includes('Bands: lowest and highest of 3 trials.'));
  });

  test('range chart positions follow the 50–100% axis', () => {
    const help = tile(render({ 'green-code-skill': v020() }), 'help');
    assert.ok(help.includes('class="eval-band w" style="left:88.0%;width:6.0%"'), help);
    assert.ok(help.includes('class="eval-pt w" style="left:90.0%"'));
    assert.ok(help.includes('class="eval-band wo" style="left:20.0%;width:46.0%"'));
    assert.ok(help.includes('class="eval-pt wo" style="left:42.0%"'));
  });

  test('range chart has a text alternative', () => {
    const help = tile(render({ 'green-code-skill': v020() }), 'help');
    assert.ok(help.includes('role="img" aria-label="With the skill 95% (94 to 97% across 3 trials); without 71% (60 to 83%)"'));
  });

  test('axis starts lower when a score is below 50%', () => {
    const base = v020();
    const latest = { ...base.latest, passRate: { ...base.latest.passRate, withoutSkill: 0.35 }, trials: undefined };
    const help = tile(render({ s: { ...base, latest } }), 'help');
    assert.ok(help.includes('class="eval-pt wo" style="left:7.1%"'), help);
    assert.ok(help.includes('>30%<'));
  });

  test('"Is it used at the right time?" shows 18 dots per row', () => {
    const trigger = tile(render({ 'green-code-skill': v020() }), 'trigger');
    assert.ok(trigger.includes('Is it used at the right time?'));
    assert.ok(trigger.includes('of 18 picked when it should'));
    assert.ok(trigger.includes('of 18 picked when it shouldn’t'));
    assert.strictEqual(count(trigger, 'class="eval-dot on"'), 15);
    assert.strictEqual(count(trigger, 'class="eval-dot miss"'), 3);
    assert.strictEqual(count(trigger, 'class="eval-dot bad"'), 0);
    assert.strictEqual(count(trigger, 'class="eval-dot"'), 18);
    assert.ok(trigger.includes('aria-label="Picked 15 of 18 times when it should"'));
    assert.ok(trigger.includes('aria-label="Picked 0 of 18 times when it should not"'));
    assert.ok(trigger.includes('no judge model'));
  });

  test('without a triggering check there is no trigger tile and the caveat says so', () => {
    const html = render({ s: firstRun() });
    assert.strictEqual(tile(html, 'trigger'), '');
    assert.ok(html.includes('Skill triggering is not measured.'));
  });

  test('"Is this version better?" shows the gain over the previous version and the blind result', () => {
    const version = tile(render({ 'green-code-skill': v020() }), 'version');
    assert.ok(version.includes('Is this version better?'));
    assert.ok(version.includes('+8'));
    assert.ok(version.includes('pts vs v0.1.0'));
    assert.ok(version.includes('Blind judge preferred v0.2.0 in 15 of 24'));
    assert.ok(version.includes('class="eval-pt prev" style="left:74.0%"'), version);
    assert.ok(version.includes('class="eval-pt w" style="left:90.0%"'));
    assert.ok(version.includes('class="eval-split"'));
  });

  test('a negative gain over the previous version uses U+2212', () => {
    const base = v020();
    const latest = { ...base.latest, passRate: { ...base.latest.passRate, previous: 0.98 } };
    const version = tile(render({ s: { ...base, latest } }), 'version');
    assert.ok(version.includes('−3'));
  });

  test('without a previous version there is no version tile', () => {
    assert.strictEqual(tile(render({ s: firstRun() }), 'version'), '');
  });

  test('every version in the history gets a row, oldest first', () => {
    const base = v020();
    const history = [
      ...base.history,
      { iteration: 3, date: '2026-11-29T19:00:00Z', skillVersion: '0.3.0', evalsRun: 8, passRateWithSkill: 0.9, passRateWithoutSkill: 0.7146, totalTokens: 1 }
    ];
    const latest = { ...base.latest, iteration: 3, passRate: { ...base.latest.passRate, withSkill: 0.9, previous: 0.9542 } };
    const version = tile(render({ s: { ...base, latest, history } }), 'version');
    const order = ['v0.1.0', 'v0.2.0', 'v0.3.0'].map((v) => version.indexOf(`>${v}<`));
    assert.ok(order.every((i) => i >= 0), version);
    assert.deepStrictEqual(order.toSorted((a, b) => a - b), order);
  });

  test('a baseline blind comparison is reported in the help tile', () => {
    const help = tile(render({ s: firstRun() }), 'help');
    assert.ok(help.includes('Blind judge preferred the skill in 6 of 8'));
  });

  test('without trials the help tile says it is a single trial', () => {
    const help = tile(render({ s: firstRun() }), 'help');
    assert.ok(help.includes('One trial: no range.'));
    assert.ok(help.includes('aria-label="With the skill 86%; without 52%"'));
  });

  test('without a without-skill score the help tile shows only the skill', () => {
    const base = firstRun();
    const latest = { ...base.latest, passRate: { ...base.latest.passRate, withoutSkill: null }, blindComparison: null };
    const help = tile(render({ s: { ...base, latest } }), 'help');
    assert.ok(!help.includes('pts</'));
    assert.ok(!help.includes('eval-pt wo'));
    assert.ok(!help.includes('NaN'));
  });

  test('"How it was measured" lists cases, trials, judge, harness and cost', () => {
    const html = render({ 'green-code-skill': v020() });
    const how = html.slice(html.indexOf('class="eval-how"'));
    assert.ok(how.includes('How it was measured'));
    assert.ok(how.includes('8 cases × 3 trials'));
    assert.ok(how.includes('graded by an LLM (gpt-6-luna)'));
    assert.ok(how.includes('copilot-cli 1.0.106'));
    assert.ok(how.includes('skill-eval'));
    assert.ok(how.includes('13.2M tokens'));
    assert.ok(how.includes('model API time 39m 06s'));
  });

  test('the caveat stays visible', () => {
    assert.ok(render({ 'green-code-skill': v020() }).includes('3 trials, one model, LLM-graded. Prototype.'));
  });

  test('escapes untrusted item ids, versions and model names everywhere', () => {
    const base = v020();
    const hostile = {
      ...base,
      latest: { ...base.latest, models: ['<script>alert(1)</script>'], harness: '<img src=x>' },
      history: [base.history[0], { ...base.history[1], skillVersion: '<b>2</b>' }]
    };
    const html = render({ '<b>x</b>': hostile });
    assert.ok(!html.includes('<script>'));
    assert.ok(!html.includes('<img src=x>'));
    assert.ok(!html.includes('<b>'));
    assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'));
  });

  test('renders the report button only for https URLs', () => {
    const https = render({ s: v020() });
    assert.ok(https.includes('data-action="openEvalReport" data-url="https://example.com/report/"'));
    for (const url of ['http://example.com/report', 'javascript:alert(1)']) {
      const base = v020();
      const html = render({ s: { ...base, latest: { ...base.latest, reportUrl: url } } });
      assert.ok(!html.includes('openEvalReport'), url);
    }
  });

  test('renders Open eval cases with the path and the GitHub URL at the ref', () => {
    const html = render({ s: v020() }, { repository: 'https://github.com/o/r', ref: 'green-code-v0.2.0' });
    assert.ok(html.includes('data-action="openEvalCases" data-path="evals/skills/green-code-skill/evals.json"'));
    assert.ok(html.includes('data-url="https://github.com/o/r/blob/green-code-v0.2.0/evals/skills/green-code-skill/evals.json"'));
  });

  test('escapes quotes in the eval cases path, its GitHub URL and the report URL', () => {
    const base = v020();
    const hostile = {
      ...base,
      suite: { ...base.suite, path: 'evals/test"onclick="alert(1)' },
      latest: { ...base.latest, reportUrl: 'https://example.com/"onclick="alert(2)' }
    };
    const html = render({ s: hostile }, { repository: 'https://github.com/o/r', ref: 'v1' });
    assert.ok(html.includes('data-path="evals/test&quot;onclick=&quot;alert(1)"'));
    assert.ok(html.includes('data-url="https://github.com/o/r/blob/v1/evals/test&quot;onclick=&quot;alert(1)"'));
    assert.ok(html.includes('data-url="https://example.com/&quot;onclick=&quot;alert(2)"'));
    assert.ok(!html.includes('"onclick="'));
  });

  test('omits Open eval cases when the suite path is unknown', () => {
    assert.ok(!render({ s: firstRun() }).includes('openEvalCases'));
  });

  test('renders one block per item with a separator', () => {
    const html = render({ a: v020(), b: firstRun() });
    assert.strictEqual(count(html, 'class="eval-item"'), 2);
    assert.strictEqual(count(html, 'class="eval-item-separator"'), 1);
  });
});
