import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseFailureAnalysis,
  parseCountermeasure,
  formatRatedText,
  calculateRpn,
  checkCountermeasureRpn,
  countIssueMapRowChecks,
  countIssueMapRowLevels,
  getIssueStateText,
  getPullRequestStateText,
  buildFailureAnalysisLinks,
  splitTextByUrls,
  buildIssueMapCsv,
  filterIssueMapRows,
  buildIssueCreateUrl,
  buildIssueCreateApiRequest,
  addFailureAnalysisIssueReference,
  getFailureAnalysisIssueNumbers,
  updateFailureAnalysisIssueReferences,
  groupCountermeasuresByFailureAnalysis,
  buildIssueListUrl,
  buildPullRequestCreateUrl,
  getPullRequestIssueNumbers,
  addPullRequestIssueReferences,
  buildIssueMapRows,
} from '../../src/lib/issue-map.js';

test('parseFailureAnalysis extracts structured fields from markdown', () => {
  const markdown = `
### failure analysis
* Failure Mode: the motor does not start
* Failure Cause: a component is damaged
* Failure Classification: mechanical failure
* Preventive Measure: replace the component regularly
* Detection Method: inspect the component regularly
* Effect: the system stops when the motor fails
* Severity: 9
* Occurrence: 7
* Detection: 3
`;

  const result = parseFailureAnalysis(markdown);

  assert.equal(result.failureMode, 'the motor does not start');
  assert.equal(result.failureCause, 'a component is damaged');
  assert.equal(result.failureCategory, 'mechanical failure');
  assert.equal(result.prevention, 'replace the component regularly');
  assert.equal(result.detectionMethod, 'inspect the component regularly');
  assert.equal(result.effect, 'the system stops when the motor fails');
  assert.equal(result.severity, 9);
  assert.equal(result.occurrence, 7);
  assert.equal(result.detection, 3);
});

test('parseFailureAnalysis ignores bullets outside its section and leaves missing scores blank', () => {
  const result = parseFailureAnalysis(`
* Failure Mode: unrelated section
### failure analysis
* Failure Mode: issue title details
* Failure Cause: worn bearing
### notes
* Severity: 9
`);

  assert.equal(result.failureMode, 'issue title details');
  assert.equal(result.failureCause, 'worn bearing');
  assert.equal(result.severity, '');
});

test('parseFailureAnalysis reads fields without a heading and accepts markdown formatting', () => {
  const result = parseFailureAnalysis(`
- **Failure Mode**: motor does not start
| Failure Cause | worn bearing |
| **Severity** | 9 |
`);

  assert.equal(result.failureMode, 'motor does not start');
  assert.equal(result.failureCause, 'worn bearing');
  assert.equal(result.severity, 9);
});

test('parseFailureAnalysis reads the English fields from the creation template', () => {
  const result = parseFailureAnalysis(`
### failure analysis
<!-- do not edit predefined fields -->
* Failure Mode: motor does not start
* Failure Cause: worn bearing
* Failure Classification: mechanical
* Preventive Measure: replace bearing
* Detection Method: monthly inspection
* Effect: production stops
* Severity: 9
* Occurrence: 7
* Detection: 3
`);

  assert.deepEqual(result, {
    level: '',
    failureMode: 'motor does not start',
    failureCause: 'worn bearing',
    failureCategory: 'mechanical',
    prevention: 'replace bearing',
    detectionMethod: 'monthly inspection',
    effect: 'production stops',
    severity: 9,
    occurrence: 7,
    detection: 3,
  });
});

test('parseFailureAnalysis continues to read issues with the legacy heading', () => {
  const result = parseFailureAnalysis(
    '### analysis result\n* Failure Mode: legacy content\n### Notes\n* Failure Mode: unrelated'
  );

  assert.equal(result.failureMode, 'legacy content');
});

test('parseCountermeasure extracts measure data from markdown', () => {
  const markdown = `
### countermeasure
* Content: replace the component regularly
* Effect(Effect): the system continues operating
* Effect(Occurrence): 7
* Effect(Detection): 3
* RPN: 189
`;

  const result = parseCountermeasure(markdown);

  assert.equal(result.content, 'replace the component regularly');
  assert.equal(result.effectImpact, 'the system continues operating');
  assert.equal(result.effectOccurrence, 7);
  assert.equal(result.effectDetection, 3);
  assert.equal(result.rpn, 189);
  assert.deepEqual(result, {
    content: 'replace the component regularly',
    effectImpact: 'the system continues operating',
    effectOccurrence: 7,
    effectDetection: 3,
    rpn: 189,
    verification: '',
  });
});

test('parseCountermeasure reads the English fields from the creation template', () => {
  const result = parseCountermeasure(`
### countermeasure
<!-- do not edit predefined fields -->
* Content: replace the bearing regularly
* Effect(Effect): production continues
* Effect(Occurrence): 2
* Effect(Detection): 1
* RPN: 18
`);

  assert.deepEqual(result, {
    content: 'replace the bearing regularly',
    effectImpact: 'production continues',
    effectOccurrence: 2,
    effectDetection: 1,
    rpn: 18,
    verification: '',
  });
});

test('parseCountermeasure reads markdown fields without a section heading', () => {
  const result = parseCountermeasure(`
- **Content**: replace the bearing
- Effect(Effect): production continues
- RPN: 18
`);

  assert.equal(result.content, 'replace the bearing');
  assert.equal(result.effectImpact, 'production continues');
  assert.equal(result.rpn, 18);
});

test('buildIssueCreateUrl adds the failure_analysis label for issue creation', () => {
  const url = buildIssueCreateUrl({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'failure_analysis',
  });

  test('buildIssueCreateUrl maps the legacy issue type to the failure_analysis label', () => {
    const url = new URL(buildIssueCreateUrl({
      owner: 'octo-org',
      repo: 'demo-repo',
      type: 'analysis_result',
    }));

    assert.equal(url.searchParams.get('labels'), 'failure_analysis');
  });

  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.origin + parsedUrl.pathname, 'https://github.com/octo-org/demo-repo/issues/new');
  assert.equal(parsedUrl.searchParams.get('labels'), 'failure_analysis');
  assert.equal(parsedUrl.searchParams.get('body'), `### failure analysis
<!-- do not edit predefined fields -->
* Level: <!-- optional: Product, HW, or SW -->
* Failure Mode: <!-- insert failure mode -->
* Failure Cause: <!-- insert failure cause -->
* Failure Classification: <!-- insert failure classification -->
* Preventive Measure: <!-- insert preventive measure -->
* Detection Method: <!-- insert detection method -->
* Effect: <!-- insert effect -->
* Severity: <!-- insert severity -->
* Occurrence: <!-- insert occurrence -->
* Detection: <!-- insert detection -->`);
});

test('buildIssueCreateUrl adds the countermeasure template and label', () => {
  const url = new URL(buildIssueCreateUrl({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'countermeasure',
  }));

  assert.equal(url.origin + url.pathname, 'https://github.com/octo-org/demo-repo/issues/new');
  assert.equal(url.searchParams.get('labels'), 'countermeasure');
  assert.equal(url.searchParams.get('body'), `### countermeasure
<!-- do not edit predefined fields -->
* Content: <!-- insert countermeasure content -->
* Effect(Effect): <!-- insert countermeasure effect on effect -->
* Effect(Occurrence): <!-- insert countermeasure effect on occurrence -->
* Effect(Detection): <!-- insert countermeasure effect on detection -->
* RPN: <!-- insert countermeasure RPN -->
* Verification: <!-- optional: Passed or Failed (test ID, date, URL) -->`);
});

test('buildIssueCreateUrl includes a supplied title and body', () => {
const url = new URL(buildIssueCreateUrl({
  owner: 'octo-org',
  repo: 'demo-repo',
  type: 'failure_analysis',
  title: 'Motor failure',
  body: '### failure analysis\n* Failure Mode: Motor does not start',
}));

assert.equal(url.searchParams.get('labels'), 'failure_analysis');
assert.equal(url.searchParams.get('title'), 'Motor failure');
assert.equal(url.searchParams.get('body'), '### failure analysis\n* Failure Mode: Motor does not start');
});

test('buildIssueCreateApiRequest sends failure analyses to the GitHub Issues API', () => {
  assert.deepEqual(buildIssueCreateApiRequest({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'failure_analysis',
    title: '  Motor failure  ',
    body: '### failure analysis',
  }), {
    url: 'https://api.github.com/repos/octo-org/demo-repo/issues',
    method: 'POST',
    payload: {
      title: 'Motor failure',
      body: '### failure analysis',
      labels: ['failure_analysis'],
    },
  });
});

test('buildIssueCreateApiRequest applies the countermeasure label', () => {
  const request = buildIssueCreateApiRequest({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'countermeasure',
    title: 'Replace bearing',
    body: '### countermeasure',
  });

  assert.deepEqual(request.payload.labels, ['countermeasure']);
});

test('addFailureAnalysisIssueReference adds the related analysis issue to a countermeasure body', () => {
  assert.equal(
    addFailureAnalysisIssueReference('### countermeasure\n* Content: replace bearing\n', 42),
    '### countermeasure\n* Content: replace bearing\n\nRelated failure analysis: #42'
  );
});

test('addFailureAnalysisIssueReference leaves unassociated countermeasure bodies unchanged', () => {
  const body = '### countermeasure\n* Content: replace bearing';
  assert.equal(addFailureAnalysisIssueReference(body, null), body);
});

test('updateFailureAnalysisIssueReferences appends links once and writes issue numbers in ascending order', () => {
  assert.equal(
    updateFailureAnalysisIssueReferences(
      '### countermeasure\n* Content: replace bearing\n\nRelated failure analysis: #4; #2',
      [8, 2]
    ),
    '### countermeasure\n* Content: replace bearing\n\nRelated failure analysis: #2, #4, #8'
  );
  assert.deepEqual(
    getFailureAnalysisIssueNumbers('Related failure analysis: #2, #4; #8'),
    [2, 4, 8]
  );
});

test('failure analysis references remain readable when stored in the legacy format', () => {
  assert.deepEqual(
    getFailureAnalysisIssueNumbers('Related analysis result: #4, #2'),
    [4, 2]
  );
  assert.equal(
    updateFailureAnalysisIssueReferences('### countermeasure\nRelated analysis result: #4', [2]),
    '### countermeasure\n\nRelated failure analysis: #2, #4'
  );
});

test('groupCountermeasuresByFailureAnalysis maps one analysis issue to multiple countermeasures', () => {
  const analysisIssues = [{ number: 12 }, { number: 34 }];
  const countermeasureIssues = [
    { number: 101, body: '### countermeasure\n* Related failure analysis: #12' },
    { number: 102, body: '### countermeasure\nRelated failure analysis: #12' },
    { number: 103, body: '### countermeasure\nRelated failure analysis: #34' },
  ];

  const result = groupCountermeasuresByFailureAnalysis(analysisIssues, countermeasureIssues);

  assert.deepEqual(result.groups.map(({ analysisIssue, countermeasureIssues: linked }) => [
    analysisIssue.number,
    linked.map((issue) => issue.number),
  ]), [
    [12, [101, 102]],
    [34, [103]],
  ]);
  assert.deepEqual(result.unlinkedCountermeasures, []);
});

test('groupCountermeasuresByFailureAnalysis keeps missing and unknown references separate', () => {
  const analysisIssues = [{ number: 12 }];
  const countermeasureIssues = [
    { number: 101, body: '### countermeasure\nRelated failure analysis: #12' },
    { number: 102, body: '### countermeasure\nRelated failure analysis: #99' },
    { number: 103, body: '### countermeasure' },
  ];

  const result = groupCountermeasuresByFailureAnalysis(analysisIssues, countermeasureIssues);

  assert.deepEqual(result.groups.map(({ analysisIssue, countermeasureIssues: linked }) => [
    analysisIssue.number,
    linked.map((issue) => issue.number),
  ]), [[12, [101]]]);
  assert.deepEqual(result.unlinkedCountermeasures.map((issue) => issue.number), [102, 103]);
});

test('groupCountermeasuresByFailureAnalysis links one countermeasure to every referenced analysis issue', () => {
  const analysisIssues = [{ number: 2 }, { number: 4 }, { number: 6 }, { number: 8 }];
  const countermeasureIssues = [
    { number: 101, body: 'Related failure analysis: #2, #4' },
    { number: 102, body: 'Related failure analysis: #2; #6' },
    { number: 103, body: 'Related failure analysis: #4 #8' },
    { number: 104, body: 'Related failure analysis: #2 - #8' },
    { number: 105, body: 'Related failure analysis: #2, #2, #4' },
  ];

  const result = groupCountermeasuresByFailureAnalysis(analysisIssues, countermeasureIssues);

  assert.deepEqual(result.groups.map(({ analysisIssue, countermeasureIssues: linked }) => [
    analysisIssue.number,
    linked.map((issue) => issue.number),
  ]), [
    [2, [101, 102, 104, 105]],
    [4, [101, 103, 105]],
    [6, [102]],
    [8, [103, 104]],
  ]);
  assert.deepEqual(result.unlinkedCountermeasures, []);
});

test('buildIssueListUrl filters the repository issues by label', () => {
  const url = buildIssueListUrl({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'countermeasure',
  });

  assert.equal(
    url,
    'https://github.com/octo-org/demo-repo/issues?q=label%3A%22countermeasure%22'
  );
});

test('buildIssueListUrl includes legacy Failure Analysis labels for existing issues', () => {
  const url = new URL(buildIssueListUrl({
    owner: 'octo-org',
    repo: 'demo-repo',
    type: 'failure_analysis',
  }));

  assert.equal(url.searchParams.get('q'), 'label:failure_analysis,analysis_result');
});

test('buildPullRequestCreateUrl opens the repository compare page', () => {
  assert.equal(buildPullRequestCreateUrl({ owner: 'octo-org', repo: 'demo-repo' }),
    'https://github.com/octo-org/demo-repo/compare');
});

test('pull request issue references are deduplicated and can be added without removing existing links', () => {
  assert.deepEqual(
    getPullRequestIssueNumbers('Closes #2\nRelated to octo-org/demo#4\nhttps://github.com/octo-org/demo/issues/2'),
    [2, 4]
  );
  assert.equal(
    addPullRequestIssueReferences('Closes #2', {
      failureAnalysisIssueNumbers: [2, 4, 4],
      countermeasureIssueNumbers: [10],
    }),
    'Closes #2\n\n<!-- Issue Map relationship guidance\n'
      + '"Related to failure analysis #<number>" links a Failure Analysis.\n'
      + '"Related to countermeasure #<number>" links a Countermeasure.\n'
      + 'Add one reference per line. This optional note can be removed.\n'
      + '-->\nRelated to failure analysis #2\nRelated to failure analysis #4\n'
      + 'Related to countermeasure #10'
  );
  assert.deepEqual(
    getPullRequestIssueNumbers(
      'Related to octo-org/demo#4\nRelated to another/repo#5\nRelated to https://github.com/octo-org/demo/issues/6',
      { owner: 'octo-org', repo: 'demo' }
    ),
    [4, 6]
  );
  assert.deepEqual(
    getPullRequestIssueNumbers([
      'Related to #8',
      '* Related to: #2, #4 and #6',
      'Fixes #10',
      'See #99 for details',
      'Related to another/repo#12',
    ].join('\n'), { owner: 'octo-org', repo: 'demo' }),
    [2, 4, 6, 8, 10]
  );
  assert.deepEqual(
    getPullRequestIssueNumbers([
      '<!--',
      'Related to #123',
      '-->',
      'Related to #2',
      'Related to #10',
    ].join('\n')),
    [2, 10]
  );
  const withGuidance = addPullRequestIssueReferences('', {
    failureAnalysisIssueNumbers: [2],
    countermeasureIssueNumbers: [10],
  });
  assert.match(withGuidance, /Failure Analysis/);
  assert.match(withGuidance, /Countermeasure/);
  assert.match(withGuidance, /This optional note can be removed/);
  assert.deepEqual(getPullRequestIssueNumbers(withGuidance), [2, 10]);
  assert.deepEqual(
    getPullRequestIssueNumbers(withGuidance.replace(/<!--[\s\S]*?-->\n?/, '')),
    [2, 10]
  );
  assert.deepEqual(
    getPullRequestIssueNumbers('Related to analysis result #2\nRelated to failure analysis #3'),
    [2, 3]
  );
  assert.doesNotMatch(
    addPullRequestIssueReferences('Related to analysis result #2', {
      failureAnalysisIssueNumbers: [2],
      countermeasureIssueNumbers: [],
    }),
    /Related to failure analysis #2/
  );
  assert.match(
    addPullRequestIssueReferences('Related to #2\nRelated to #10', {
      failureAnalysisIssueNumbers: [2],
      countermeasureIssueNumbers: [10],
    }),
    /<!-- Issue Map relationship guidance/
  );
  assert.equal(
    addPullRequestIssueReferences(withGuidance, {
      failureAnalysisIssueNumbers: [2],
      countermeasureIssueNumbers: [10],
    }),
    withGuidance
  );
  assert.equal(
    addPullRequestIssueReferences('Related to other/repo#2', {
      failureAnalysisIssueNumbers: [2],
      countermeasureIssueNumbers: [],
    }, {
      owner: 'octo-org',
      repo: 'demo',
    }),
    'Related to other/repo#2\n\n<!-- Issue Map relationship guidance\n'
      + '"Related to failure analysis #<number>" links a Failure Analysis.\n'
      + '"Related to countermeasure #<number>" links a Countermeasure.\n'
      + 'Add one reference per line. This optional note can be removed.\n'
      + '-->\nRelated to failure analysis #2'
  );
  assert.equal(
    addPullRequestIssueReferences('Related to #2\nRelated to #10', {
      failureAnalysisIssueNumbers: [2],
      countermeasureIssueNumbers: [10],
    }),
    'Related to #2\nRelated to #10\n\n<!-- Issue Map relationship guidance\n'
      + '"Related to failure analysis #<number>" links a Failure Analysis.\n'
      + '"Related to countermeasure #<number>" links a Countermeasure.\n'
      + 'Add one reference per line. This optional note can be removed.\n'
      + '-->\nRelated to failure analysis #2\nRelated to countermeasure #10'
  );
  assert.throws(
    () => addPullRequestIssueReferences('', {
      failureAnalysisIssueNumbers: [0],
      countermeasureIssueNumbers: [],
    }),
    /references are invalid/
  );
});

test('buildIssueMapRows expands PR links into one row per analysis-countermeasure-PR combination', () => {
  const analysisIssues = [{ number: 2 }, { number: 4 }, { number: 6 }];
  const countermeasureIssues = [
    { number: 10, body: 'Related failure analysis: #2' },
    { number: 11, body: '' },
    { number: 12, body: '' },
  ];
  const pullRequests = [
    { number: 201, body: 'Closes #2\nCloses #4\nRelated to #10\nRelated to #11' },
    { number: 202, body: 'Closes #4\nRelated to #11' },
  ];
  const rows = buildIssueMapRows(analysisIssues, countermeasureIssues, pullRequests, {
    owner: 'octo-org',
    repo: 'demo-repo',
  });

  assert.deepEqual(rows.map(({ analysisIssue, countermeasureIssue, pullRequest }) => [
    analysisIssue?.number ?? null,
    countermeasureIssue?.number ?? null,
    pullRequest?.number ?? null,
  ]), [
    [2, 10, 201],
    [2, 11, 201],
    [4, 10, 201],
    [4, 11, 201],
    [4, 11, 202],
    [6, null, null],
    [null, 12, null],
  ]);
});

test('failure analysis references require the Related prefix', () => {
  const body = '### countermeasure\n* Content: cool the motor\n* Failure analysis: motor 3 overheats';

  assert.deepEqual(getFailureAnalysisIssueNumbers(body), []);
  assert.equal(
    updateFailureAnalysisIssueReferences(body, [2]),
    `${body}\n\nRelated failure analysis: #2`
  );
});

test('failure analysis references read only the leading number list', () => {
  for (const [value, expected] of [
    ['#2 (found on 2024-05-10)', [2]],
    ['other/repo#2', []],
    ['2-org/repo#3', []],
    ['#2, other/repo#4', [2]],
    ['motor 3 overheats', []],
    ['2, 4; #6 #8 - #10', [2, 4, 6, 8, 10]],
    ['#2-#4', [2, 4]],
    ['#4, #4, #2', [4, 2]],
    ['<!-- insert number 5 -->', []],
    ['', []],
  ]) {
    assert.deepEqual(getFailureAnalysisIssueNumbers(`Related failure analysis: ${value}`), expected, value);
    assert.deepEqual(getFailureAnalysisIssueNumbers(`* Related analysis result: ${value}`), expected, value);
  }
});

test('updateFailureAnalysisIssueReferences keeps notes and references to other repositories', () => {
  for (const line of [
    'Related failure analysis: #4 (found on 2024-05-10)',
    '* Related analysis result: #4, other/repo#9',
  ]) {
    const updated = updateFailureAnalysisIssueReferences(`${line}\nRelated failure analysis: #4`, [2]);
    assert.equal(updated, `${line}\n\nRelated failure analysis: #2, #4`);
    assert.deepEqual(getFailureAnalysisIssueNumbers(updated).sort(), [2, 4]);
    assert.equal(updateFailureAnalysisIssueReferences(updated, [2]), updated);
  }
});

test('pull request references are read directly after a keyword anywhere in a line', () => {
  for (const [body, expected] of [
    ['This PR closes #2 and fixes #10', [2, 10]],
    ['- [x] Closes #2', [2]],
    ['Summary: Fixes #2', [2]],
    ['**Closes** #2', [2]],
    ['**Closes:** #2', [2]],
    ['Resolves #2, #4; #6 & #8 and #10 #12', [2, 4, 6, 8, 10, 12]],
    ['Fixed the layout; see #10 for background', []],
    ['Closes #2. Unrelated discussion: #10', [2]],
    ['Related to the login work, not #2', []],
    ['Related to failure analysis #2 and countermeasure #3', [2, 3]],
    ['Text <!-- closes #2 --> and <!--\nfixes #4\n--> fixes #6', [6]],
    ['Closes other/repo#2', []],
    ['Closes #2, other/repo#3, octo-org/demo#4', [2, 4]],
    ['Closes https://github.com/octo-org/demo/issues/2', [2]],
    ['The prefix #2 and hot-fix #3', []],
    ['Closes\n#2', []],
  ]) {
    assert.deepEqual(
      getPullRequestIssueNumbers(body, { owner: 'octo-org', repo: 'demo' }),
      expected,
      body
    );
  }
});

function getRowNumbers(...args) {
  return buildIssueMapRows(...args).map(({ analysisIssue, countermeasureIssue, pullRequest }) => [
    analysisIssue?.number ?? null,
    countermeasureIssue?.number ?? null,
    pullRequest?.number ?? null,
  ]);
}

test('buildIssueMapRows shows a PR that references only a countermeasure in each of its rows', () => {
  assert.deepEqual(getRowNumbers(
    [{ number: 2 }, { number: 4 }],
    [
      { number: 10, body: 'Related failure analysis: #2, #4' },
      { number: 11, body: '' },
    ],
    [
      { number: 201, body: 'Closes #10' },
      { number: 202, body: 'Closes #11' },
      { number: 203, body: 'Closes #2, #10' },
    ]
  ), [
    [2, 10, 201],
    [2, 10, 203],
    [4, 10, 201],
    [null, 11, 202],
  ]);
});

test('buildIssueMapRows shows a PR that references only a Failure Analysis without countermeasures', () => {
  assert.deepEqual(getRowNumbers(
    [{ number: 2 }, { number: 4 }],
    [],
    [{ number: 201, body: 'Closes #2' }, { number: 202, body: 'Fixes #2' }]
  ), [
    [2, null, 201],
    [2, null, 202],
    [4, null, null],
  ]);
});

test('field parsing splits only table rows on pipes', () => {
  const result = parseFailureAnalysis(`### failure analysis
* Failure Mode: valve A | B stuck
| Failure Cause | worn bearing |
|---|---|
| **Severity** | 9 |`);

  assert.equal(result.failureMode, 'valve A | B stuck');
  assert.equal(result.failureCause, 'worn bearing');
  assert.equal(result.severity, 9);
});

test('field parsing accepts bold labels that include the colon', () => {
  const result = parseFailureAnalysis(`### failure analysis
* **Failure Mode:** motor
* **Failure Cause**: bearing
* Effect: **total** stop
* **Severity:** 9`);

  assert.equal(result.failureMode, 'motor');
  assert.equal(result.failureCause, 'bearing');
  assert.equal(result.effect, '**total** stop');
  assert.equal(result.severity, 9);
});

test('pull request references allow an issue type name or a Markdown link after the keyword', () => {
  const repo = { owner: 'octo', repo: 'demo' };
  for (const [body, expected] of [
    ['Closes issue #2', [2]],
    ['Closes failure analysis #2 and countermeasure #3', [2, 3]],
    ['Related to failure analysis issue #2', [2]],
    ['Closes [#2](https://github.com/octo/demo/issues/2), [#3](https://github.com/octo/demo/issues/3)', [2, 3]],
    ['Closes [other/repo#2](https://github.com/other/repo/issues/2)', []],
    ['Fixed issues with the layout, see #10', []],
  ]) {
    assert.deepEqual(getPullRequestIssueNumbers(body, repo), expected, body);
  }
});

test('parses countermeasure effect fields with spaces around parentheses', () => {
  const result = parseCountermeasure(`### countermeasure
* Content: use a stronger gearbox
* Effect (Effect): 8
* Effect ( Occurrence ): 2
* **Effect (Detection):** 3
* RPN: 48`);

  assert.deepEqual(result, {
    content: 'use a stronger gearbox',
    effectImpact: '8',
    effectOccurrence: 2,
    effectDetection: 3,
    rpn: 48,
    verification: '',
  });
});

test('puts the resulting rating before a description of a rating change', () => {
  for (const [text, rating] of [
    ['Smoke is prevented. The effective severity is expected to decrease from 9 to 5.', 5],
    ['The occurrence rating is expected to decrease from 3 to 2', 2],
    ['Detection rating: 10 → 1 (after inspection)', null],
    ['Detection rating: 10 → 1', 1],
  ]) {
    assert.equal(formatRatedText(text), rating === null ? text : `${rating} (${text})`);
  }
});

test('keeps effect text as written when it has no single clear rating', () => {
  for (const text of [
    '', '8', '5 (severity drops from 9 to 5)', 'Improved reliability',
    'Severity is lower because downtime drops from 9 to 5 hours.',
    'Detection improves from 3 to 2.5.',
    'The motor temperature drops from 9 to 5.',
    'Occurrence changes from 5 to 3. Detection changes from 4 to 2.',
  ]) {
    assert.equal(formatRatedText(text), text);
  }
  assert.equal(formatRatedText(7), '7');
});

test('calculates RPN only from whole-number ratings between 1 and 10', () => {
  assert.equal(calculateRpn(9, 7, 3), 189);
  assert.equal(calculateRpn('7 (rated moderate-high)', '3: low', '10 - hard to detect'), 210);
  assert.equal(calculateRpn('Severity drops from 9 to 5.', 2, 2), 20);
  for (const value of ['', undefined, 0, 11, 2.5, -3, '2-3', '2 – 3', '50%', '8/10', '5 hours', '1,000', 'high', '8 -> 3', '8->3', '8 → 3', '8 (High) → 3 (Low)']) {
    assert.equal(calculateRpn(value, 2, 2), null, String(value));
  }
});

test('reports a recorded Countermeasure RPN that does not match its ratings', () => {
  const ratings = { effectImpact: '5', effectOccurrence: 2, effectDetection: 2 };
  const check = (rpn, changes = {}) => checkCountermeasureRpn({ ...ratings, rpn, ...changes });
  assert.deepEqual(check(20), { calculated: 20, isMismatch: false });
  assert.deepEqual(check('20 (Severity 5 × Occurrence 2 × Detection 2)'), { calculated: 20, isMismatch: false });
  assert.deepEqual(check(60), { calculated: 20, isMismatch: true });
  assert.deepEqual(check(''), { calculated: 20, isMismatch: false });
  assert.deepEqual(check('32 -> 12'), { calculated: 20, isMismatch: false });
  assert.deepEqual(check('5 × 2 × 2'), { calculated: 20, isMismatch: false });
  assert.deepEqual(check(189, { effectImpact: 'the system continues operating' }), { calculated: null, isMismatch: false });
});

test('counts and filters map rows by review checks and keywords', () => {
  const analysis = (number, severity) => ({
    number, title: `FA ${number}`, parsed: { failureMode: 'Motor Lock', severity, occurrence: 2, detection: 2 },
  });
  const countermeasure = (number, rpn) => ({
    number, title: `CM ${number}`, parsed: { content: 'Thermal fuse', effectImpact: '5', effectOccurrence: 2, effectDetection: 2, rpn },
  });
  const rows = [
    { analysisIssue: analysis(1, 9), countermeasureIssue: countermeasure(10, 20), pullRequest: { number: 20, title: 'Add fuse' } },
    { analysisIssue: analysis(2, ''), countermeasureIssue: null, pullRequest: null },
    { analysisIssue: analysis(3, 9), countermeasureIssue: countermeasure(11, 60), pullRequest: null },
    { analysisIssue: null, countermeasureIssue: countermeasure(12, 20), pullRequest: null },
  ];
  const find = (filters) => filterIssueMapRows(rows, filters).map((row) => rows.indexOf(row));

  assert.deepEqual(countIssueMapRowChecks(rows), {
    noCountermeasure: 1, unfinishedCountermeasure: 3, noPullRequest: 3, ratingProblem: 2, notVerified: 3,
  });
  assert.deepEqual(find(), [0, 1, 2, 3]);
  assert.deepEqual(find({ checks: ['noCountermeasure'] }), [1]);
  assert.deepEqual(find({ checks: ['noPullRequest', 'ratingProblem'] }), [1, 2]);
  assert.deepEqual(find({ keyword: ' motor  FUSE ' }), [0, 2]);
  assert.deepEqual(find({ keyword: '#12' }), [3]);
  assert.deepEqual(find({ keyword: '#1' }), [0]);
  assert.deepEqual(find({ keyword: '36' }), [0, 2]);
  assert.deepEqual(find({ keyword: 'missing' }), []);
});

test('describes the GitHub state of issues and pull requests', () => {
  for (const [issue, expected] of [
    [{ state: 'open' }, 'Open'],
    [{ state: 'open', state_reason: 'reopened' }, 'Open'],
    [{ state: 'closed', state_reason: 'completed' }, 'Closed'],
    [{ state: 'closed', state_reason: null }, 'Closed'],
    [{ state: 'closed', state_reason: 'other' }, 'Closed'],
    [{ state: 'closed', state_reason: 'not_planned' }, 'Closed (not planned)'],
    [{ state: 'closed', state_reason: 'duplicate' }, 'Closed (duplicate)'],
    [{ state: 'unknown' }, ''],
    [{}, ''],
    [null, ''],
  ]) {
    assert.equal(getIssueStateText(issue), expected);
  }
  for (const [pullRequest, expected] of [
    [{ state: 'open', draft: false }, 'Open'],
    [{ state: 'open', draft: true }, 'Draft'],
    [{ state: 'closed', merged_at: null }, 'Closed'],
    [{ state: 'closed', merged_at: '2026-01-01T00:00:00Z' }, 'Merged'],
    [{ merged_at: '2026-01-01T00:00:00Z' }, 'Merged'],
    [{}, ''],
    [null, ''],
  ]) {
    assert.equal(getPullRequestStateText(pullRequest), expected);
  }
});

test('finds Countermeasures that are not closed as completed or not verified', () => {
  const find = (check, countermeasure) => filterIssueMapRows([{
    analysisIssue: null,
    countermeasureIssue: countermeasure && { number: 1, parsed: {}, ...countermeasure },
    pullRequest: { number: 2, merged_at: '2026-01-01T00:00:00Z' },
  }], { checks: [check] }).length === 1;
  const isUnfinished = (issue) => find('unfinishedCountermeasure', issue);
  assert.equal(isUnfinished({ state: 'open' }), true);
  assert.equal(isUnfinished({ state: 'closed', state_reason: 'not_planned' }), true);
  assert.equal(isUnfinished({ state: 'closed', state_reason: 'duplicate' }), true);
  assert.equal(isUnfinished({}), true);
  assert.equal(isUnfinished({ state: 'closed', state_reason: 'completed' }), false);
  assert.equal(isUnfinished({ state: 'closed' }), false);
  assert.equal(isUnfinished(null), false);

  const isNotVerified = (verification) => find('notVerified', { state: 'closed', parsed: { verification } });
  for (const value of ['Passed', 'passed (TEST-1)', 'Passed（TEST-1）', 'Passed: TEST-1']) {
    assert.equal(isNotVerified(value), false, value);
  }
  for (const value of ['', undefined, 'Failed (TEST-1)', 'Not passed', 'Passedish', 'TBD']) {
    assert.equal(isNotVerified(value), true, value);
  }
  assert.equal(find('notVerified', null), false);
});

test('reads and filters the optional Failure Analysis level without guessing', () => {
  const level = (value) => parseFailureAnalysis(`### failure analysis\n* Level: ${value}\n* Severity: 9`).level;
  for (const [value, expected] of [
    ['Product', 'Product'], ['製品', 'Product'], ['製品（昇降台）', 'Product (昇降台)'],
    ['hw', 'HW'], ['SW (モーター制御)', 'SW (モーター制御)'], ['sw(motor)', 'SW (motor)'],
    ['', ''], ['<!-- optional: Product, HW, or SW -->', ''], ['System', ''], ['HW or SW', ''], ['SWitch', ''],
  ]) {
    assert.equal(level(value), expected, value);
  }
  const rows = ['Product', 'SW (motor)', '', 'HW'].map((value, index) => ({
    analysisIssue: { number: index + 1, parsed: { level: value } }, countermeasureIssue: null, pullRequest: null,
  })).concat({ analysisIssue: null, countermeasureIssue: { number: 9, parsed: {} }, pullRequest: null });
  assert.deepEqual(countIssueMapRowLevels(rows), { Product: 1, HW: 1, SW: 1, 'Not set': 1 });
  const find = (filters) => filterIssueMapRows(rows, filters).map((row) => rows.indexOf(row));
  assert.deepEqual(find({ level: 'SW' }), [1]);
  assert.deepEqual(find({ level: 'Not set' }), [2]);
  assert.deepEqual(find({ level: 'HW', checks: ['noCountermeasure'], keyword: '#1' }), []);
  assert.deepEqual(find({ level: '' }), [0, 1, 2, 3, 4]);
});

test('links Failure Analyses across levels and checks the whole branch for Countermeasures', () => {
  const analysis = (number, reference = '') => ({
    number, title: `FA ${number}`, parsed: {}, body: `### failure analysis\n* Severity: 1\n\n${reference}`,
  });
  const analyses = [
    analysis(1),
    analysis(2),
    analysis(3, 'Causes failure analysis: #1'),
    analysis(4, 'causes analysis result: #2'),
    analysis(5, '* Causes failure analysis: #1, 2; #99'),
    analysis(6, 'Causes failure analysis: #4'),
    analysis(7, 'Causes failure analysis: #7, #8'),
    analysis(8, 'Causes failure analysis: #7'),
    analysis(9, '<!-- Causes failure analysis: #1 -->\nRelated failure analysis: #1'),
  ];
  const rows = buildIssueMapRows(analyses, [
    { number: 20, title: 'CM', body: 'Related failure analysis: #6', parsed: {} },
  ], []);
  const links = buildFailureAnalysisLinks(rows);
  const causes = (number) => links.get(number).causes
    .map((cause) => [cause.number, cause.hasCountermeasure]);
  const effects = (number) => links.get(number).effects.map((effect) => [effect.number, effect.issue?.title ?? null]);
  assert.deepEqual(causes(1), [[3, false], [5, false]]);
  // #4 has no Countermeasure itself, but #6 below it does.
  assert.deepEqual(causes(2), [[4, true], [5, false]]);
  assert.deepEqual(causes(4), [[6, true]]);
  assert.deepEqual(effects(5), [[1, 'FA 1'], [2, 'FA 2'], [99, null]]);
  assert.deepEqual(effects(7), [[8, 'FA 8']]);
  assert.deepEqual(causes(7), [[8, false]]);
  assert.deepEqual(links.get(9), { effects: [], causes: [] });
  // The new reference is not a Countermeasure link.
  assert.deepEqual(getFailureAnalysisIssueNumbers(analyses[2].body), []);
});

test('turns only http URLs in a verification record into links', () => {
  const { verification } = parseCountermeasure(
    '### countermeasure\n* Verification: Passed (TEST-044, 2027-02-10, https://example.com/r?id=1.)'
  );
  assert.deepEqual(splitTextByUrls(verification), [
    { text: 'Passed (TEST-044, 2027-02-10, ', isUrl: false },
    { text: 'https://example.com/r?id=1', isUrl: true },
    { text: '.)', isUrl: false },
  ]);
  assert.deepEqual(splitTextByUrls('javascript:alert(1)'), [{ text: 'javascript:alert(1)', isUrl: false }]);
  assert.deepEqual(splitTextByUrls(''), []);
});

// Reads quoted cells so that the tests see what a spreadsheet would.
function readCsv(csv) {
  const rows = [[]];
  for (const [, quoted, plain, end] of csv.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n)/g)) {
    rows.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') {
      rows.push([]);
    }
  }
  const [names, ...records] = rows.slice(0, -1);
  return records.map((cells) => {
    assert.equal(cells.length, names.length);
    return Object.fromEntries(names.map((name, index) => [name, cells[index]]));
  });
}

test('buildIssueMapCsv keeps full values, links, and dates and disarms formulas', () => {
  const longText = `過電流, "停止"\n${'x'.repeat(2000)}`;
  const issue = (number, body, parse) => ({
    number, title: `=Title ${number}`, body, html_url: `https://github.com/o/r/issues/${number}`,
    state: 'open', created_at: '2026-12-01T00:00:00Z', parsed: parse(body),
  });
  const upper = issue(1, '### failure analysis\n* Level: Product\n* Failure Mode: @SUM(A1)\n* Severity: 9\n* Occurrence: 2\n* Detection: 3', parseFailureAnalysis);
  const lower = issue(2, 'Causes failure analysis: #1, #99', parseFailureAnalysis);
  lower.parsed.failureMode = longText;
  const countermeasure = issue(3, '### countermeasure\n* Content: -1+1\n* Effect(Effect): 9\n* Effect(Occurrence): 1\n* Effect(Detection): 2\n* Verification: Passed (T-1)\n\nRelated failure analysis: #1', parseCountermeasure);
  const pullRequest = {
    number: 4, title: '＝1+1', body: 'Closes #3', html_url: 'https://github.com/o/r/pull/4',
    merged_at: '2026-12-02T00:00:00Z', created_at: '2026-12-01T12:00:00Z',
  };
  const rows = buildIssueMapRows([upper, lower], [countermeasure], [pullRequest]);
  const links = buildFailureAnalysisLinks(rows);
  const csv = buildIssueMapCsv(rows, links);
  assert.ok(csv.startsWith('\uFEFFFailure Analysis Number,'));
  const [first, second, ...rest] = readCsv(csv.slice(1));
  assert.deepEqual(rest, []);
  assert.equal(first['Failure Analysis Title'], "'=Title 1");
  assert.equal(first['Failure Analysis URL'], 'https://github.com/o/r/issues/1');
  assert.equal(first['Failure Analysis State'], 'Open');
  assert.equal(first['Failure Analysis Created'], '2026-12-01T00:00:00Z');
  assert.equal(first.Level, 'Product');
  assert.equal(first['Failure Mode'], "'@SUM(A1)");
  assert.equal(first.RPN, '54');
  assert.equal(first['Caused By Failure Analyses'], '#2 =Title 2 (No countermeasure)');
  assert.equal(first['Countermeasure Number'], '3');
  assert.equal(first['Countermeasure Content'], "'-1+1");
  assert.equal(first['Countermeasure Calculated RPN'], '18');
  assert.equal(first['Countermeasure Verification'], 'Passed (T-1)');
  assert.equal(first['PR Number'], '4');
  assert.equal(first['PR Title'], "'＝1+1");
  assert.equal(first['PR State'], 'Merged');
  assert.equal(second['Failure Mode'], longText);
  assert.equal(second['Causes Failure Analyses'], '#1 =Title 1\n#99 not found');
  assert.equal(second['Countermeasure Number'], '');

  // Only the given rows are written, even when they refer to hidden ones.
  const [filtered, ...others] = readCsv(buildIssueMapCsv([rows[0]], links, { pullRequestsUnavailable: true }).slice(1));
  assert.deepEqual(others, []);
  assert.equal(filtered['PR Number'], 'unavailable');
});
