import assert from 'node:assert/strict';
import test from 'node:test';

import { buildFailureReport, extractFailureCause } from '../../scripts/create-test-failure-report.mjs';

const details = { prNumber: '9', prUrl: 'https://example.test/pull/9', mergeSha: 'abc123', runUrl: 'https://example.test/run/1' };

test('extractFailureCause returns only failed TAP tests with their errors', () => {
  const log = [
    'ok 1 - passes', '  ---', '  duration_ms: 1', '  ...',
    'not ok 2 - fails', '  ---', "  error: 'Expected 1 to equal 2'", '  ...',
    'ok 3 - also passes', '# fail 1', 'npm error code 1',
  ].join('\n');
  assert.equal(
    extractFailureCause(log),
    "not ok 2 - fails\n  ---\n  error: 'Expected 1 to equal 2'\n  ..."
  );
});

test('extractFailureCause returns the Cucumber failure section without colors', () => {
  const log = '..F\n\nFailed scenarios:\n  1) Open the map\n   \u001b[31m✖ Then it opens\u001b[39m\n       Error: timeout\n\n2 scenarios (1 failed, 1 passed)\n';
  assert.equal(
    extractFailureCause(log),
    'Failed scenarios:\n  1) Open the map\n   ✖ Then it opens\n       Error: timeout'
  );
});

test('extractFailureCause returns the end of a failed install log and ignores passing logs', () => {
  assert.match(extractFailureCause(`${'line\n'.repeat(200)}npm error 404 Not Found\n`), /npm error 404 Not Found$/);
  assert.equal(extractFailureCause('ok 1 - passes\n# fail 0\n'), null);
});

test('buildFailureReport keeps log text inside its code block and limits its length', () => {
  const report = buildFailureReport({
    ...details,
    logs: [
      { name: 'module', text: `not ok 1 - \`\`\` @someone ${'x'.repeat(100000)}` },
      { name: 'security', text: 'ok 1 - passes' },
    ],
  });
  assert.match(report, /### module\n\n````text\n/);
  assert.match(report, /\n````$/);
  assert.doesNotMatch(report, /### security/);
  assert.ok(report.length < 65536);
});

test('buildFailureReport links to the run when no cause is available', () => {
  const report = buildFailureReport({ ...details, logs: [] });
  assert.match(report, /No cause could be extracted/);
  assert.match(report, /https:\/\/example\.test\/run\/1/);
});
