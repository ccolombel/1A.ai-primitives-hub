/**
 * Tests for MarketplaceViewProvider Eval Quality UI
 *
 * Tests the Quality section in bundle details and openEvalReport message handling.
 */

import * as assert from 'node:assert';
import * as sinon from 'sinon';
import * as vscode from 'vscode';
import {
  RegistryManager,
} from '../../src/services/registry-manager';
import {
  SetupState,
  SetupStateManager,
} from '../../src/services/setup-state-manager';
import {
  MarketplaceViewProvider,
} from '../../src/ui/marketplace-view-provider';
import {
  BundleBuilder,
} from '../helpers/bundle-test-helpers';
import {
  setupRegistryManagerEventMocks,
} from '../helpers/ui-test-helpers';

const PROJECT_ROOT = process.cwd();

suite('MarketplaceViewProvider - Eval Quality UI', () => {
  let sandbox: sinon.SinonSandbox;
  let mockContext: vscode.ExtensionContext;
  let mockRegistryManager: sinon.SinonStubbedInstance<RegistryManager>;
  let mockSetupStateManager: sinon.SinonStubbedInstance<SetupStateManager>;
  let marketplaceProvider: MarketplaceViewProvider;
  let mockWebview: any;
  let postedMessages: any[] = [];
  let openExternalStub: sinon.SinonStub;
  let showInformationMessageStub: sinon.SinonStub;

  setup(() => {
    sandbox = sinon.createSandbox();
    postedMessages = [];

    // Stub vscode APIs
    openExternalStub = sandbox.stub(vscode.env, 'openExternal');
    showInformationMessageStub = sandbox.stub(vscode.window, 'showInformationMessage');

    // Create mock context
    mockContext = {
      subscriptions: [],
      extensionUri: vscode.Uri.file(PROJECT_ROOT),
      extensionPath: PROJECT_ROOT,
      storagePath: '/mock/storage',
      globalStoragePath: '/mock/global-storage',
      logPath: '/mock/logs',
      extensionMode: 2 // ExtensionMode.Test
    } as any;

    // Create mock webview
    mockWebview = {
      postMessage: (message: any) => {
        postedMessages.push(message);
        return Promise.resolve(true);
      },
      onDidReceiveMessage: sandbox.stub().returns({ dispose: () => {} }),
      asWebviewUri: (uri: vscode.Uri) => uri,
      cspSource: "'self'",
      options: {},
      html: ''
    };

    // Create mock RegistryManager
    mockRegistryManager = {
      searchBundles: sandbox.stub().resolves([]),
      listInstalledBundles: sandbox.stub().resolves([]),
      listSources: sandbox.stub().resolves([]),
      autoUpdateService: null
    } as any;
    setupRegistryManagerEventMocks(mockRegistryManager, sandbox);

    // Create mock SetupStateManager
    mockSetupStateManager = {
      getState: sandbox.stub().resolves(SetupState.COMPLETE),
      isComplete: sandbox.stub(),
      isIncomplete: sandbox.stub(),
      markStarted: sandbox.stub().resolves(),
      markComplete: sandbox.stub().resolves(),
      markIncomplete: sandbox.stub().resolves()
    } as any;

    // Create MarketplaceViewProvider
    marketplaceProvider = new MarketplaceViewProvider(
      mockContext,
      mockRegistryManager,
      mockSetupStateManager
    );

    // Stub createWebviewPanel for bundle details tests
    sandbox.stub(vscode.window, 'createWebviewPanel').returns({
      webview: mockWebview,
      onDidDispose: sandbox.stub().returns({ dispose: () => {} }),
      dispose: () => {},
      onDidChangeViewState: sandbox.stub().returns({ dispose: () => {} }),
      reveal: () => {}
    } as any);
  });

  teardown(() => {
    marketplaceProvider.dispose();
    sandbox.restore();
  });

  suite('Quality section in bundle details HTML', () => {
    test('bundle with eval summary shows Quality section', () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .withEvalSummary({
          schemaVersion: 1,
          items: {
            'test-skill': {
              kind: 'skill',
              framework: { name: 'skill-eval', version: '1.0.0' },
              suite: { evalCount: 8, sha256: 'abc123' },
              latest: {
                iteration: 1,
                date: '2026-04-16T10:45:30Z',
                evalsRun: 8,
                harness: 'claude-code',
                models: [],
                passRate: {
                  withSkill: 0.85,
                  withoutSkill: 0.35,
                  previous: null
                },
                blindComparison: null,
                usage: { totalTokens: null, durationSeconds: null },
                reportUrl: null
              },
              history: []
            }
          }
        })
        .build();

      const html = (marketplaceProvider as any).getBundleDetailsHtml(
        mockWebview,
        bundle,
        null,
        { prompts: 0, instructions: 0, agents: 0, skills: 1, mcpServers: 0 }
      ) as string;

      assert.ok(html.includes('Quality'), 'HTML should contain Quality section heading');
      assert.ok(html.includes('Does it help?'), 'HTML should contain the "Does it help?" tile');
      assert.ok(html.includes('checks met with it'), 'HTML should contain the with-skill share');
    });

    test('bundle without eval summary does not show Quality section', () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();

      const html = (marketplaceProvider as any).getBundleDetailsHtml(
        mockWebview,
        bundle,
        null,
        { prompts: 0, instructions: 0, agents: 0, skills: 1, mcpServers: 0 }
      ) as string;

      assert.ok(!html.includes('Quality'), 'HTML should not contain Quality section for bundles without eval summary');
    });
  });

  suite('openEvalReport message handling', () => {
    test('https URL goes through handleOpenExternalLink with confirmation', async () => {
      showInformationMessageStub.resolves('Open');
      openExternalStub.resolves(true);

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalReport',
        url: 'https://example.com/report'
      });

      assert.ok(showInformationMessageStub.called, 'Should show confirmation modal');
      assert.ok(showInformationMessageStub.firstCall.args[0].includes('https://example.com/report'),
        'Modal should include the URL');
      assert.ok(openExternalStub.called, 'Should open external URL after confirmation');
      const openedUri = openExternalStub.firstCall.args[0];
      assert.strictEqual(openedUri.toString(), 'https://example.com/report', 'Should open the correct URL');
    });

    test('http URL never reaches vscode.env.openExternal', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalReport',
        url: 'http://example.com/report'
      });

      assert.ok(!showInformationMessageStub.called, 'Should not show confirmation for http URL');
      assert.ok(!openExternalStub.called, 'Should not open http URL');
    });

    test('javascript URL never reaches vscode.env.openExternal', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalReport',
        url: 'javascript:alert(1)'
      });

      assert.ok(!showInformationMessageStub.called, 'Should not show confirmation for javascript URL');
      assert.ok(!openExternalStub.called, 'Should not open javascript URL');
    });

    test('user declining confirmation does not open URL', async () => {
      showInformationMessageStub.resolves(undefined); // User cancels
      openExternalStub.resolves(true);

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalReport',
        url: 'https://example.com/report'
      });

      assert.ok(showInformationMessageStub.called, 'Should show confirmation modal');
      assert.ok(!openExternalStub.called, 'Should not open URL when user declines');
    });
  });

  suite('openEvalCases message handling', () => {
    let executeCommandStub: sinon.SinonStub;
    let workspaceFoldersStub: sinon.SinonStub;
    let existsSyncStub: sinon.SinonStub;
    let vscodeExtensionsStub: sinon.SinonStub;
    let resolveExistingPathInsideStub: sinon.SinonStub;

    setup(() => {
      executeCommandStub = sandbox.stub(vscode.commands, 'executeCommand');
      workspaceFoldersStub = sandbox.stub(vscode.workspace, 'workspaceFolders').get(() => [
        { uri: vscode.Uri.file('/workspace'), name: 'workspace', index: 0 }
      ]);
      existsSyncStub = sandbox.stub(require('node:fs'), 'existsSync');
      vscodeExtensionsStub = sandbox.stub(vscode.extensions, 'all').get(() => []);

      // Stub resolveExistingPathInside from path-safety
      const pathSafety = require('../../src/utils/path-safety');
      resolveExistingPathInsideStub = sandbox.stub(pathSafety, 'resolveExistingPathInside');
    });

    test('opens the local file with evals editor when installed', async () => {
      resolveExistingPathInsideStub.withArgs('/workspace', 'evals/skill-eval.json').resolves('/workspace/evals/skill-eval.json');

      // Stub fs.promises.stat
      const fsPromises = require('node:fs').promises;
      const statStub = sandbox.stub(fsPromises, 'stat').resolves({ isFile: () => true });

      vscodeExtensionsStub.get(() => [
        {
          packageJSON: {
            contributes: {
              customEditors: [
                { viewType: 'gsf.skillEditor.evals' }
              ]
            }
          }
        }
      ]);
      executeCommandStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: 'https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json'
      });

      assert.ok(executeCommandStub.calledWith('vscode.openWith'), 'Should use vscode.openWith command');
      assert.strictEqual(executeCommandStub.firstCall.args[2], 'gsf.skillEditor.evals', 'Should use the custom editor');
    });

    test('falls back to vscode.open without the evals editor', async () => {
      resolveExistingPathInsideStub.withArgs('/workspace', 'evals/skill-eval.json').resolves('/workspace/evals/skill-eval.json');

      // Stub fs.promises.stat
      const fsPromises = require('node:fs').promises;
      const statStub = sandbox.stub(fsPromises, 'stat').resolves({ isFile: () => true });

      vscodeExtensionsStub.get(() => []); // No custom editor installed
      executeCommandStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      assert.ok(executeCommandStub.calledWith('vscode.open'), 'Should use vscode.open command');
      assert.ok(!executeCommandStub.calledWith('vscode.openWith'), 'Should not use vscode.openWith');
    });

    test('falls back to confirmed external link when no workspace folder has the file', async () => {
      resolveExistingPathInsideStub.resolves(null); // File not found
      showInformationMessageStub.resolves('Open');
      openExternalStub.resolves(true);

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: 'https://github.com/owner/repo/blob/v1.0.0/evals/skill-eval.json'
      });

      assert.ok(!executeCommandStub.called, 'Should not use vscode commands');
      assert.ok(showInformationMessageStub.called, 'Should show confirmation modal');
      assert.ok(openExternalStub.called, 'Should open external URL after confirmation');
    });

    test('rejects an unsafe path with parent directory reference', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: '../../../etc/passwd',
        url: ''
      });

      assert.ok(!executeCommandStub.calledWith('vscode.open'), 'Should not open file with unsafe path');
      assert.ok(!executeCommandStub.calledWith('vscode.openWith'), 'Should not open file with unsafe path');
      assert.ok(!showInformationMessageStub.called, 'Should not show external link confirmation');
    });

    test('rejects absolute path with leading slash', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: '/abs/path/to/file',
        url: 'https://github.com/owner/repo/blob/main/evals.json'
      });

      assert.ok(!resolveExistingPathInsideStub.called, 'Should not attempt filesystem access');
      assert.ok(!executeCommandStub.called, 'Should not execute any command');
      assert.ok(!openExternalStub.called, 'Should not open external link');
    });

    test('rejects path with backslash', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'a\\b\\evals.json',
        url: 'https://github.com/owner/repo/blob/main/evals.json'
      });

      assert.ok(!resolveExistingPathInsideStub.called, 'Should not attempt filesystem access');
      assert.ok(!executeCommandStub.called, 'Should not execute any command');
      assert.ok(!openExternalStub.called, 'Should not open external link');
    });

    test('rejects Windows drive path', async () => {
      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'C:/x/evals.json',
        url: 'https://github.com/owner/repo/blob/main/evals.json'
      });

      assert.ok(!resolveExistingPathInsideStub.called, 'Should not attempt filesystem access');
      assert.ok(!executeCommandStub.called, 'Should not execute any command');
      assert.ok(!openExternalStub.called, 'Should not open external link');
    });

    test('shows information message when file not found and no URL', async () => {
      resolveExistingPathInsideStub.resolves(null); // File not found
      showInformationMessageStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      assert.ok(!executeCommandStub.called, 'Should not use vscode commands');
      assert.ok(showInformationMessageStub.called, 'Should show information message');
      assert.ok(showInformationMessageStub.firstCall.args[0].includes('Open the skill'), 'Should suggest opening repository');
    });

    test('handles malformed extension with non-array customEditors gracefully', async () => {
      resolveExistingPathInsideStub.withArgs('/workspace', 'evals/skill-eval.json').resolves('/workspace/evals/skill-eval.json');

      // Stub fs.promises.stat
      const fsPromises = require('node:fs').promises;
      const statStub = sandbox.stub(fsPromises, 'stat').resolves({ isFile: () => true });

      vscodeExtensionsStub.get(() => [
        {
          packageJSON: {
            contributes: {
              customEditors: 'not-an-array' // Malformed
            }
          }
        }
      ]);
      executeCommandStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      // Should fall back to vscode.open without throwing
      assert.ok(executeCommandStub.calledWith('vscode.open'), 'Should use vscode.open command');
      assert.ok(!executeCommandStub.calledWith('vscode.openWith'), 'Should not use vscode.openWith');
    });
  });

  suite('openEvalCases containment checks with real filesystem', () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');
    let tempDir: string;
    let executeCommandStub: sinon.SinonStub;
    let workspaceFoldersStub: sinon.SinonStub;
    let vscodeExtensionsStub: sinon.SinonStub;

    setup(async () => {
      tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'eval-cases-test-'));

      executeCommandStub = sandbox.stub(vscode.commands, 'executeCommand');
      workspaceFoldersStub = sandbox.stub(vscode.workspace, 'workspaceFolders').get(() => [
        { uri: vscode.Uri.file(tempDir), name: 'workspace', index: 0 }
      ]);
      vscodeExtensionsStub = sandbox.stub(vscode.extensions, 'all').get(() => []);
    });

    teardown(async () => {
      if (tempDir) {
        await fs.promises.rm(tempDir, { recursive: true, force: true });
      }
    });

    test('opens a regular file inside the workspace', async () => {
      // Create a regular file
      const evalsDir = path.join(tempDir, 'evals');
      await fs.promises.mkdir(evalsDir);
      await fs.promises.writeFile(path.join(evalsDir, 'skill-eval.json'), '{}');

      executeCommandStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      assert.ok(executeCommandStub.calledWith('vscode.open'), 'Should open the file');
    });

    test('does NOT open a symlink pointing outside the workspace', async () => {
      // Create a file outside the workspace
      const outsideFile = path.join(os.tmpdir(), `outside-${Date.now()}.json`);
      await fs.promises.writeFile(outsideFile, '{}');

      // Create a symlink inside the workspace pointing to it
      const evalsDir = path.join(tempDir, 'evals');
      await fs.promises.mkdir(evalsDir);
      const symlinkPath = path.join(evalsDir, 'skill-eval.json');
      await fs.promises.symlink(outsideFile, symlinkPath);

      executeCommandStub.resolves();
      showInformationMessageStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      assert.ok(!executeCommandStub.called, 'Should NOT open symlink pointing outside workspace');

      // Cleanup
      await fs.promises.unlink(outsideFile).catch(() => {});
    });

    test('does NOT open a directory at the target path', async () => {
      // Create a directory instead of a file
      const evalsDir = path.join(tempDir, 'evals');
      await fs.promises.mkdir(evalsDir);
      await fs.promises.mkdir(path.join(evalsDir, 'skill-eval.json'));

      executeCommandStub.resolves();
      showInformationMessageStub.resolves();

      const bundle = new BundleBuilder('test-bundle', '1.0.0')
        .withName('Test Bundle')
        .build();
      mockRegistryManager.getBundleDetails = sandbox.stub<[string], Promise<any>>().resolves(bundle);

      await marketplaceProvider.openBundleDetails('test-bundle');
      const receiveMessage = mockWebview.onDidReceiveMessage.lastCall.args[0];
      await receiveMessage({
        type: 'openEvalCases',
        path: 'evals/skill-eval.json',
        url: ''
      });

      assert.ok(!executeCommandStub.called, 'Should NOT open a directory');
    });
  });
});
