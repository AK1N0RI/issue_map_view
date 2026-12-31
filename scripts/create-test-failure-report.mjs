import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_CAUSE_LENGTH = 12000;
const TAIL_LINES = 60;

function stripAnsi(text) {
  return text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
}

// Returns the failing part of a test log, or null when the log shows no failure.
export function extractFailureCause(log) {
  const text = stripAnsi(log).replace(/\r\n/g, '\n');

  // Cucumber lists failed scenarios, their steps, and errors in this section.
  const cucumber = text.match(/^(?:Failed scenarios|Failures):\n[\s\S]*?(?=^\d+ scenarios? \()/m);
  if (cucumber) {
    return cucumber[0].trim();
  }

  // Node's TAP reporter writes a YAML block with the error after each failed test.
  const tap = text.match(/^not ok \d+.*(?:\n[ \t]+---\n[\s\S]*?\n[ \t]+\.\.\.$)?/gm);
  if (tap) {
    return tap.join('\n\n');
  }

  // Node's spec reporter repeats failed tests in this section.
  const spec = text.match(/^✖ failing tests:\n[\s\S]*/m);
  if (spec) {
    return spec[0].trim();
  }

  // npm, Playwright, and startup errors have no common format, so show the end of the log.
  if (/^npm (?:error|ERR!)|^(?:\w*Error|Failed)\b/m.test(text)) {
    return text.trimEnd().split('\n').slice(-TAIL_LINES).join('\n');
  }
  return null;
}

function toCodeBlock(text) {
  const content = text.length > MAX_CAUSE_LENGTH
    ? `${text.slice(0, MAX_CAUSE_LENGTH)}\n... (truncated; see the workflow run for the full log)`
    : text;
  // The fence must be longer than any backtick run in the log.
  const longestRun = Math.max(0, ...(content.match(/`+/g) || []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}text\n${content}\n${fence}`;
}

export function buildFailureReport({ logs, prNumber, prUrl, mergeSha, runUrl }) {
  const causes = logs
    .map(({ name, text }) => ({ name, cause: extractFailureCause(text) }))
    .filter(({ cause }) => cause);
  const sections = causes.length > 0
    ? causes.map(({ name, cause }) => `### ${name}\n\n${toCodeBlock(cause)}`)
    : ['No cause could be extracted from the test logs. See the workflow run for details.'];
  return [
    'Tests failed after a pull request was merged. The `release` folder was not updated.',
    [
      `- Pull request: [#${prNumber}](${prUrl})`,
      `- Merge commit: ${mergeSha}`,
      `- Workflow run: ${runUrl}`,
    ].join('\n'),
    '## Cause',
    ...sections,
  ].join('\n\n');
}

async function readLogs(directory) {
  let names;
  try {
    names = await readdir(directory);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
  const order = ['setup.log', 'module.log', 'security.log', 'e2e.log'];
  return Promise.all(order.filter((name) => names.includes(name)).map(async (name) => ({
    name: path.basename(name, '.log'),
    text: await readFile(path.join(directory, name), 'utf8'),
  })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(buildFailureReport({
    logs: await readLogs(process.argv[2]),
    prNumber: process.env.PR_NUMBER,
    prUrl: process.env.PR_URL,
    mergeSha: process.env.MERGE_SHA,
    runUrl: process.env.RUN_URL,
  }));
}
