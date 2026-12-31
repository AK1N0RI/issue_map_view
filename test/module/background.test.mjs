import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const CACHE_KEY = 'issueMapData:octo-org/demo';
const TTL_MS = 5 * 60 * 1000;
const START_TIME = Date.UTC(2030, 0, 1);

let now;
let store;
let issues;
let requests;
let nextResponse;
let onListFetched;
let sendMessage;

Date.now = () => now;

globalThis.chrome = {
  storage: {
    session: {
      get: async (key) => (key in store ? { [key]: structuredClone(store[key]) } : {}),
      set: async (items) => { Object.assign(store, structuredClone(items)); },
      remove: async (keys) => { [keys].flat().forEach((key) => delete store[key]); },
    },
    onChanged: { addListener() {} },
  },
  runtime: {
    onMessage: {
      addListener(listener) {
        sendMessage = (message) => new Promise((resolve) => {
          listener({ owner: 'octo-org', repo: 'demo', ...message }, {}, resolve);
        });
      },
    },
  },
  tabs: {},
};

const respond = (data, status = 200, headers = {}) => (
  new Response(JSON.stringify(data), { status, headers })
);

globalThis.fetch = async (input, options = {}) => {
  const url = new URL(input);
  const method = options.method || 'GET';
  requests.push({ method, url, options });
  if (nextResponse) {
    return nextResponse();
  }
  if (url.pathname === '/graphql') {
    return respond({ data: {} });
  }
  if (method === 'POST') {
    const payload = JSON.parse(options.body);
    const issue = makeIssue(issues.length + 100, payload.title, payload.labels[0]);
    issues.push(issue);
    return respond(issue, 201);
  }
  const number = Number(url.pathname.match(/\/(?:issues|pulls)\/(\d+)$/)?.[1]);
  if (number) {
    const issue = issues.find((item) => item.number === number);
    if (method === 'PATCH') {
      const { labels, ...changes } = JSON.parse(options.body);
      Object.assign(issue, changes, labels && { labels: labels.map((name) => ({ name })) });
    }
    return respond(issue);
  }
  if (url.pathname.endsWith('/issues')) {
    const response = respond(issues);
    await onListFetched?.();
    return response;
  }
  return respond([]);
};

function makeIssue(number, title, label = 'failure_analysis') {
  return {
    number,
    title,
    body: '',
    labels: [{ name: label }],
    html_url: `https://github.com/octo-org/demo/issues/${number}`,
  };
}

const fetchMap = () => sendMessage({ type: 'FETCH_ISSUE_MAP_DATA' });
const createIssue = (title) => sendMessage({
  type: 'CREATE_GITHUB_ISSUE', issueType: 'failure_analysis', title, body: '',
});
const editIssue = (issueNumber, title, labels = ['failure_analysis']) => sendMessage({
  type: 'UPDATE_ISSUE_DETAILS',
  issueNumber,
  title,
  body: '',
  labels,
  assignees: [],
  milestone: null,
  projectIds: null,
});
const titles = (list) => list.map((issue) => issue.title);
const countListRequests = () => requests
  .filter(({ method, url }) => method === 'GET' && url.pathname.endsWith('/issues')).length;

await import('../../src/background.js');

beforeEach(() => {
  now = START_TIME;
  store = { githubPat: 'test-token' };
  issues = [makeIssue(1, 'one'), makeIssue(2, 'two'), makeIssue(3, 'three')];
  requests = [];
  nextResponse = null;
  onListFetched = null;
});

test('updating an expired cache discards it instead of renewing it', async () => {
  await fetchMap();
  issues[0].title = 'edited elsewhere';
  now += TTL_MS + 1;
  assert.equal((await createIssue('new')).ok, true);

  assert.equal(CACHE_KEY in store, false);
  assert.deepEqual(titles((await fetchMap()).analysisIssues), ['edited elsewhere', 'two', 'three', 'new']);
});

test('updating a valid cache keeps its original expiration time', async () => {
  await fetchMap();
  now += TTL_MS - 1000;
  await createIssue('new');

  assert.equal(store[CACHE_KEY].expiresAt, START_TIME + TTL_MS);
  assert.deepEqual(titles((await fetchMap()).analysisIssues), ['one', 'two', 'three', 'new']);
  assert.equal(countListRequests(), 1);
});

test('issues created, edited, or linked while the list is loading are not lost', async () => {
  const changes = {
    create: [() => createIssue('new'), ({ analysisIssues }) => analysisIssues.at(-1).title, 'new'],
    edit: [() => editIssue(2, 'edited'), ({ analysisIssues }) => analysisIssues[1].title, 'edited'],
    link: [
      () => sendMessage({
        type: 'LINK_COUNTERMEASURE_ISSUES', analysisIssueNumber: 1, countermeasureIssueNumbers: [10],
      }),
      ({ countermeasureIssues }) => countermeasureIssues[0].body,
      'Related failure analysis: #1',
    ],
  };
  for (const [name, [change, read, expected]] of Object.entries(changes)) {
    delete store[CACHE_KEY];
    requests = [];
    issues = [makeIssue(1, 'one'), makeIssue(2, 'two'), makeIssue(10, 'measure', 'countermeasure')];
    onListFetched = async () => {
      onListFetched = null;
      assert.equal((await change()).ok, true);
    };

    assert.equal(read(await fetchMap()), expected, `${name}: returned data`);
    assert.equal(read(store[CACHE_KEY].data), expected, `${name}: cached data`);
    assert.equal(countListRequests(), 2, name);
  }
});

test('reloading a constantly changing list stops at a limit without caching old data', async () => {
  let edits = 0;
  onListFetched = async () => {
    edits += 1;
    assert.ok(edits < 20, 'The list must not be fetched forever');
    await editIssue(2, `edit ${edits}`);
  };
  const result = await fetchMap();

  assert.equal(result.ok, false);
  assert.match(result.error, /kept changing/);
  assert.equal(countListRequests(), 3);
  assert.equal(CACHE_KEY in store, false);

  onListFetched = null;
  assert.equal((await fetchMap()).analysisIssues[1].title, 'edit 3');
});

test('edited and linked issues keep their position in the cache', async () => {
  issues.push(makeIssue(10, 'ten', 'countermeasure'), makeIssue(11, 'eleven', 'countermeasure'));
  await fetchMap();
  await editIssue(1, 'edited');
  await sendMessage({
    type: 'LINK_COUNTERMEASURE_ISSUES', analysisIssueNumber: 1, countermeasureIssueNumbers: [10],
  });

  const { analysisIssues, countermeasureIssues } = await fetchMap();
  assert.deepEqual(titles(analysisIssues), ['edited', 'two', 'three']);
  assert.deepEqual(titles(countermeasureIssues), ['ten', 'eleven']);
  assert.equal(countermeasureIssues[0].body, 'Related failure analysis: #1');
});

test('changing an issue label moves it to the matching cached list', async () => {
  await fetchMap();
  await editIssue(2, 'two', ['countermeasure']);

  const { analysisIssues, countermeasureIssues } = await fetchMap();
  assert.deepEqual(titles(analysisIssues), ['one', 'three']);
  assert.deepEqual(titles(countermeasureIssues), ['two']);
});

test('every GitHub API request bypasses the HTTP cache', async () => {
  issues.push(makeIssue(10, 'ten', 'countermeasure'), makeIssue(20, 'pull request', 'other'));
  await fetchMap();
  await createIssue('new');
  await editIssue(1, 'edited');
  await sendMessage({ type: 'FETCH_ISSUE_DETAILS', issueNumber: 1 });
  await sendMessage({
    type: 'LINK_COUNTERMEASURE_ISSUES', analysisIssueNumber: 1, countermeasureIssueNumbers: [10],
  });
  await sendMessage({
    type: 'LINK_PULL_REQUEST_ISSUES',
    pullRequestNumber: 20,
    failureAnalysisIssueNumbers: [1],
    countermeasureIssueNumbers: [10],
  });

  const kinds = new Set(requests.map(({ method, url }) => (
    `${method} ${url.pathname.replace(/^\/repos\/octo-org\/demo/, '').replace(/\d+/, 'N')}`
  )));
  for (const kind of ['GET /issues', 'POST /issues', 'PATCH /issues/N', 'PATCH /pulls/N', 'POST /graphql']) {
    assert.ok(kinds.has(kind), `${kind} must be exercised`);
  }
  for (const { method, url, options } of requests) {
    assert.equal(options.cache, 'no-store', `${method} ${url.pathname}`);
  }
});

test('rate limits are reported with the reset time when it is known', async () => {
  const reset = String((START_TIME + 60 * 60 * 1000) / 1000);
  const limited = 'The GitHub API rate limit was exceeded.';
  for (const [status, headers, message, expected] of [
    [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset }, 'Forbidden',
      `${limited} Try again after 2030-01-01 01:00:00 UTC.`],
    [403, { 'retry-after': '90' }, 'Forbidden', `${limited} Try again after 2030-01-01 00:01:30 UTC.`],
    [403, {}, 'You have exceeded a secondary rate limit', `${limited} Try again later.`],
    [429, {}, 'Too many requests', `${limited} Try again later.`],
  ]) {
    nextResponse = () => respond({ message }, status, headers);
    for (const request of [fetchMap, () => createIssue('new'), () => editIssue(1, 'edited')]) {
      assert.deepEqual(await request(), { ok: false, error: expected });
    }
  }
  nextResponse = () => new Response('<html></html>', { status: 429 });
  assert.equal((await fetchMap()).error, `${limited} Try again later.`);
});

test('permission errors keep the PAT guidance', async () => {
  nextResponse = () => respond(
    { message: 'Resource not accessible by personal access token' },
    403,
    { 'x-ratelimit-remaining': '4999', 'x-ratelimit-reset': '1893459600' }
  );

  assert.match((await fetchMap()).error, /^The PAT requires repository access/);
  assert.match((await createIssue('new')).error, /^The PAT requires Issues: Read and write/);
});
