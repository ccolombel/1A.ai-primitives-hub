/**
 * Behavioral tests for the Bundle Details webview.
 *
 * These tests execute the real webview JavaScript against a DOM instead of
 * only checking that source strings are present.
 */

import * as assert from 'node:assert';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  JSDOM,
} from 'jsdom';
import {
  suite,
  test,
} from 'mocha';

const BUNDLE_DETAILS_DIR = path.join(
  process.cwd(),
  'src',
  'ui',
  'webview',
  'bundle-details'
);

interface PostedMessage {
  type: string;
  [key: string]: unknown;
}

interface WebviewHarness {
  dom: JSDOM;
  messages: PostedMessage[];
}

const createHarness = (htmlContent: string): WebviewHarness => {
  const scriptPath = path.join(BUNDLE_DETAILS_DIR, 'bundle-details.js');
  const script = fs.readFileSync(scriptPath, 'utf8');
  const messages: PostedMessage[] = [];
  const documentHtml = htmlContent.replace(
    /<script[^>]*src="\{\{scriptUri\}\}"[^>]*><\/script>/,
    '<script>' + script + '</script>'
  );

  const dom = new JSDOM(documentHtml, {
    runScripts: 'dangerously',
    beforeParse: (window) => {
      (window as unknown as { acquireVsCodeApi: () => unknown }).acquireVsCodeApi = () => ({
        postMessage: (message: PostedMessage) => {
          messages.push(message);
        }
      });
    }
  });

  return { dom, messages };
};

suite('Bundle Details Webview Behavior', () => {
  test('openEvalCases button posts correct message', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <body>
          <button type="button" data-action="openEvalCases" data-path="evals/skill-eval.json" data-url="https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json">Open eval cases</button>
          <script src="{{scriptUri}}"></script>
        </body>
      </html>
    `;

    const harness = createHarness(html);
    const button = harness.dom.window.document.querySelector('[data-action="openEvalCases"]') as HTMLButtonElement;

    assert.ok(button, 'Button should exist');

    button.click();

    assert.strictEqual(harness.messages.length, 1, 'Should post exactly one message');
    assert.strictEqual(harness.messages[0].type, 'openEvalCases');
    assert.strictEqual(harness.messages[0].path, 'evals/skill-eval.json');
    assert.strictEqual(harness.messages[0].url, 'https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json');
  });

  test('openEvalCases button with empty URL posts empty string', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <body>
          <button type="button" data-action="openEvalCases" data-path="evals/skill-eval.json" data-url="">Open eval cases</button>
          <script src="{{scriptUri}}"></script>
        </body>
      </html>
    `;

    const harness = createHarness(html);
    const button = harness.dom.window.document.querySelector('[data-action="openEvalCases"]') as HTMLButtonElement;

    button.click();

    assert.strictEqual(harness.messages.length, 1);
    assert.strictEqual(harness.messages[0].type, 'openEvalCases');
    assert.strictEqual(harness.messages[0].path, 'evals/skill-eval.json');
    assert.strictEqual(harness.messages[0].url, '');
  });

  test('openEvalCases button without path does not post', () => {
    const html = `
      <!DOCTYPE html>
      <html>
        <body>
          <button type="button" data-action="openEvalCases" data-url="https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json">Open eval cases</button>
          <script src="{{scriptUri}}"></script>
        </body>
      </html>
    `;

    const harness = createHarness(html);
    const button = harness.dom.window.document.querySelector('[data-action="openEvalCases"]') as HTMLButtonElement;

    button.click();

    assert.strictEqual(harness.messages.length, 0, 'Should not post message without path');
  });
});
