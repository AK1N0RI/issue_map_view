const ISSUE_FIELDS = {
  FAILURE_ANALYSIS: {
    failureMode: 'Failure Mode',
    failureCause: 'Failure Cause',
    failureCategory: 'Failure Classification',
    prevention: 'Preventive Measure',
    detectionMethod: 'Detection Method',
    effect: 'Effect',
    severity: 'Severity',
    occurrence: 'Occurrence',
    detection: 'Detection',
  },
  COUNTERMEASURE: {
    content: 'Content',
    effectImpact: 'Effect(Effect)',
    effectOccurrence: 'Effect(Occurrence)',
    effectDetection: 'Effect(Detection)',
    rpn: 'RPN',
  },
};

const ISSUE_CREATE_BODIES = {
  failure_analysis: `### failure analysis
<!-- do not edit predefined fields -->
* Failure Mode: <!-- insert failure mode -->
* Failure Cause: <!-- insert failure cause -->
* Failure Classification: <!-- insert failure classification -->
* Preventive Measure: <!-- insert preventive measure -->
* Detection Method: <!-- insert detection method -->
* Effect: <!-- insert effect -->
* Severity: <!-- insert severity -->
* Occurrence: <!-- insert occurrence -->
* Detection: <!-- insert detection -->`,
  countermeasure: `### countermeasure
<!-- do not edit predefined fields -->
* Content: <!-- insert countermeasure content -->
* Effect(Effect): <!-- insert countermeasure effect on effect -->
* Effect(Occurrence): <!-- insert countermeasure effect on occurrence -->
* Effect(Detection): <!-- insert countermeasure effect on detection -->
* RPN: <!-- insert countermeasure RPN -->`,
};

const PULL_REQUEST_RELATIONSHIP_GUIDANCE = `<!-- Issue Map relationship guidance
"Related to failure analysis #<number>" links a Failure Analysis.
"Related to countermeasure #<number>" links a Countermeasure.
Add one reference per line. This optional note can be removed.
-->`;

function normalizeText(value) {
  return String(value ?? '').replace(/<!--.*?-->/g, '').trim();
}

function parseBulletList(markdown, heading) {
  const lines = (markdown || '').split(/\r?\n/);
  const headings = Array.isArray(heading) ? heading : [heading];
  const headingIndex = lines.findIndex((line) => (
    headings.some((item) => new RegExp(`^#{1,6}\\s+${item}\\s*$`, 'i').test(line.trim()))
  ));
  const section = [];
  for (const line of lines.slice(headingIndex < 0 ? 0 : headingIndex + 1)) {
    if (/^#{1,6}\s/.test(line.trim())) {
      if (headingIndex >= 0) {
        break;
      }
      continue;
    }
    const rawLine = line.trim();
    const trimmed = rawLine.replace(/^[-*+]\s+/, '');
    if (/^[-*+]\s+/.test(rawLine) || rawLine.startsWith('|')) {
      const tableCells = rawLine.startsWith('|')
        ? trimmed.split('|').map((cell) => cell.trim()).filter(Boolean)
        : [];
      if (tableCells.length > 1 && tableCells.every((cell) => /^:?-{3,}:?$/.test(cell))) {
        continue;
      }
      section.push(tableCells.length > 1 ? `${tableCells[0]}: ${tableCells[1]}` : trimmed);
      continue;
    }

    if (headingIndex < 0 && /^[^:]{1,80}:\s*/.test(trimmed)) {
      section.push(trimmed);
    }
  }
  return section.filter(Boolean);
}

function extractFieldValue(list, fieldLabel) {
  const labels = Array.isArray(fieldLabel) ? fieldLabel : [fieldLabel];
  for (const line of list) {
    for (const label of labels) {
      // Accept optional spaces around parentheses, such as "Effect (Effect)".
      const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\\[()]/g, '\\s*$&\\s*');
      const match = line.match(new RegExp(`^\\*+\\s*${escapedLabel}\\s*:\\*+\\s*(.*)$`, 'i'))
        || line.match(new RegExp(`^\\**\\s*${escapedLabel}\\s*\\**\\s*:\\s*(.*)$`, 'i'));
      if (match) {
        return normalizeText(match[1]);
      }
    }
  }
  return '';
}

function extractNumberValue(list, fieldLabel) {
  const value = extractFieldValue(list, fieldLabel);
  if (!value) {
    return '';
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : value;
}

function parseFailureAnalysis(markdown) {
  const list = parseBulletList(markdown, ['failure analysis', 'analysis result']);

  return {
    failureMode: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.failureMode),
    failureCause: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.failureCause),
    failureCategory: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.failureCategory),
    prevention: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.prevention),
    detectionMethod: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.detectionMethod),
    effect: extractFieldValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.effect),
    severity: extractNumberValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.severity),
    occurrence: extractNumberValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.occurrence),
    detection: extractNumberValue(list, ISSUE_FIELDS.FAILURE_ANALYSIS.detection),
  };
}

function parseCountermeasure(markdown) {
  const list = parseBulletList(markdown, 'countermeasure');

  return {
    content: extractFieldValue(list, ['Content', ISSUE_FIELDS.COUNTERMEASURE.content]),
    effectImpact: extractFieldValue(list, ['Effect(Effect)', ISSUE_FIELDS.COUNTERMEASURE.effectImpact]),
    effectOccurrence: extractNumberValue(list, ['Effect(Occurrence)', ISSUE_FIELDS.COUNTERMEASURE.effectOccurrence]),
    effectDetection: extractNumberValue(list, ['Effect(Detection)', ISSUE_FIELDS.COUNTERMEASURE.effectDetection]),
    rpn: extractNumberValue(list, ISSUE_FIELDS.COUNTERMEASURE.rpn),
  };
}

function buildIssueCreateUrl({ owner, repo, type, title, body }) {
  const label = type === 'countermeasure' ? 'countermeasure' : 'failure_analysis';
  const url = new URL(`https://github.com/${owner}/${repo}/issues/new`);
  url.searchParams.set('labels', label);
  url.searchParams.set('body', body ?? ISSUE_CREATE_BODIES[label]);
  if (title !== undefined) {
    url.searchParams.set('title', title);
  }
  return url.toString();
}

function buildIssueCreateApiRequest({ owner, repo, type, title, body }) {
  const label = type === 'countermeasure' ? 'countermeasure' : 'failure_analysis';
  const url = new URL(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`
  );
  return {
    url: url.toString(),
    method: 'POST',
    payload: {
      title: title.trim(),
      body,
      labels: [label],
    },
  };
}

function addFailureAnalysisIssueReference(body, issueNumber) {
  if (issueNumber == null) {
    return body;
  }
  return updateFailureAnalysisIssueReferences(body, [issueNumber]);
}

const FAILURE_ANALYSIS_REFERENCE_LINE = /^[ \t]*(?:[-*+][ \t]*)?related[ \t]+(?:failure[ \t_-]*analysis|analysis[ \t_-]*result)(?:[ \t]+issue)?(?:[ \t]+number)?[ \t]*:[ \t]*(.*)$/i;
// A bare number followed by a slash is a repository owner (for example 2-org/repo#3), not an issue.
const LEADING_ISSUE_NUMBERS = /^(?:#\d+|\d+(?![\w.-]*\/))(?!\w|\.\d)(?:[\s,;-]+(?:#\d+|\d+(?![\w.-]*\/))(?!\w|\.\d))*/;

function parseFailureAnalysisReferenceLine(line) {
  const match = line.match(FAILURE_ANALYSIS_REFERENCE_LINE);
  if (!match) {
    return null;
  }
  const value = match[1].trim();
  const list = value.match(LEADING_ISSUE_NUMBERS)?.[0] ?? '';
  return {
    numbers: (list.match(/\d+/g) || []).map(Number).filter((number) => number > 0),
    hasOtherText: /[^\s,;-]/.test(value.slice(list.length)),
  };
}

function getFailureAnalysisIssueNumbers(body) {
  return [...new Set(String(body || '').split(/\r?\n/)
    .flatMap((line) => parseFailureAnalysisReferenceLine(line)?.numbers ?? []))];
}

function updateFailureAnalysisIssueReferences(body, issueNumbers) {
  if (!Array.isArray(issueNumbers)
    || issueNumbers.some((number) => !Number.isInteger(number) || number < 1)) {
    throw new Error('The failure analysis issue number is invalid');
  }
  const lines = String(body || '').split(/\r?\n/);
  const existingReferences = getFailureAnalysisIssueNumbers(body);
  // Keep lines that also hold notes or other repositories' references; only pure number lists are merged.
  const content = lines.filter((line) => {
    const reference = parseFailureAnalysisReferenceLine(line);
    return !reference || reference.hasOtherText;
  }).join('\n').trimEnd();
  const allIssueNumbers = [...new Set([...existingReferences, ...issueNumbers])].sort((a, b) => a - b);
  if (allIssueNumbers.length === 0) {
    return content;
  }
  const reference = `Related failure analysis: ${allIssueNumbers.map((number) => `#${number}`).join(', ')}`;
  return `${content}${content ? '\n\n' : ''}${reference}`;
}

function groupCountermeasuresByFailureAnalysis(failureAnalysisIssues, countermeasureIssues) {
  const analysisByNumber = new Map(failureAnalysisIssues.map((issue) => [issue.number, issue]));
  const countermeasuresByNumber = new Map(
    failureAnalysisIssues.map((issue) => [issue.number, []])
  );
  const unlinkedCountermeasures = [];

  for (const issue of countermeasureIssues) {
    const associatedAnalysisNumbers = getFailureAnalysisIssueNumbers(issue.body)
      .filter((number) => analysisByNumber.has(number));
    if (associatedAnalysisNumbers.length === 0) {
      unlinkedCountermeasures.push(issue);
      continue;
    }
    for (const analysisNumber of associatedAnalysisNumbers) {
      countermeasuresByNumber.get(analysisNumber).push(issue);
    }
  }

  return {
    groups: failureAnalysisIssues.map((analysisIssue) => ({
      analysisIssue,
      countermeasureIssues: countermeasuresByNumber.get(analysisIssue.number),
    })),
    unlinkedCountermeasures,
  };
}

function buildIssueListUrl({ owner, repo, type }) {
  const labelQuery = type === 'countermeasure'
    ? 'label:"countermeasure"'
    : 'label:failure_analysis,analysis_result';
  const url = new URL(`https://github.com/${owner}/${repo}/issues`);
  url.searchParams.set('q', labelQuery);
  return url.toString();
}

function buildPullRequestCreateUrl({ owner, repo }) {
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare`;
}

function getPullRequestIssueNumbers(body, repoContext = null) {
  return [...new Set(getPullRequestIssueReferences(body, repoContext)
    .map((reference) => reference.number))]
    .sort((left, right) => left - right);
}

const PULL_REQUEST_RELATIONSHIP = /(?<![A-Za-z0-9]|[A-Za-z0-9][-_])(?:(?<related>related[*_`]*[ \t]+[*_`]*to)|close[sd]?|fix(?:es|ed)?|resolve[sd]?)(?![A-Za-z0-9])[*_`]*[ \t]*:?[*_`]*[ \t]*/gi;
const PULL_REQUEST_ISSUE_TYPE = /[*_`]*(?:(?<analysis>failure[ \t_-]*analys[ei]s|analysis[ \t_-]*results?)|(?<countermeasure>countermeasures?)|issues?)(?![A-Za-z0-9])[*_`]*[ \t]*:?[*_`]*[ \t]*/iy;
const PULL_REQUEST_ISSUE_REFERENCE = /[*_`[]*(?:(?:(?<qualifiedOwner>[\w.-]+)\/(?<qualifiedRepo>[\w.-]+))?#(?<shortNumber>\d+)|https?:\/\/github\.com\/(?<urlOwner>[\w.-]+)\/(?<urlRepo>[\w.-]+)\/issues\/(?<urlNumber>\d+))(?![A-Za-z0-9])[*_`]*(?:\]\([^()\s]*\)[*_`]*)?/iy;
const PULL_REQUEST_REFERENCE_SEPARATOR = /(?:[ \t,;&]|\band\b)+/iy;

function matchAt(pattern, text, position) {
  pattern.lastIndex = position;
  return pattern.exec(text);
}

function getPullRequestIssueReferences(body, repoContext = null) {
  const references = [];
  const currentOwner = repoContext?.owner?.toLowerCase();
  const currentRepo = repoContext?.repo?.toLowerCase();
  const description = String(body || '').replace(/<!--[\s\S]*?(?:-->|$)/g, '');
  for (const relationship of description.matchAll(PULL_REQUEST_RELATIONSHIP)) {
    let position = relationship.index + relationship[0].length;
    let issueType;
    // Read only the reference list directly after the keyword; other text ends it.
    while (true) {
      let type;
      while ((type = matchAt(PULL_REQUEST_ISSUE_TYPE, description, position))) {
        if (type.groups.analysis) {
          issueType = 'failure analysis';
        } else if (type.groups.countermeasure) {
          issueType = 'countermeasure';
        }
        position += type[0].length;
      }
      const match = matchAt(PULL_REQUEST_ISSUE_REFERENCE, description, position);
      if (!match) {
        break;
      }
      position += match[0].length;
      const owner = match.groups.qualifiedOwner || match.groups.urlOwner;
      const repo = match.groups.qualifiedRepo || match.groups.urlRepo;
      const isOtherRepository = owner && repo && currentOwner && currentRepo
        && (owner.toLowerCase() !== currentOwner || repo.toLowerCase() !== currentRepo);
      if (!isOtherRepository) {
        references.push({
          number: Number(match.groups.shortNumber || match.groups.urlNumber),
          issueType,
        });
      }
      const separator = matchAt(PULL_REQUEST_REFERENCE_SEPARATOR, description, position);
      if (!separator) {
        break;
      }
      position += separator[0].length;
    }
  }
  return references;
}

function addPullRequestIssueReferences(body, issueNumbersByType, repoContext = null) {
  const { failureAnalysisIssueNumbers, countermeasureIssueNumbers } = issueNumbersByType || {};
  const validNumbers = (numbers) => Array.isArray(numbers)
    && numbers.every((number) => Number.isInteger(number) && number > 0);
  if (!validNumbers(failureAnalysisIssueNumbers) || !validNumbers(countermeasureIssueNumbers)) {
    throw new Error('The pull request issue references are invalid');
  }
  const existingReferences = getPullRequestIssueReferences(body, repoContext);
  const hasTypedReference = (number, issueType) => existingReferences.some(
    (reference) => reference.number === number && reference.issueType === issueType
  );
  const newAnalysisReferences = [...new Set(failureAnalysisIssueNumbers)]
    .filter((number) => !hasTypedReference(number, 'failure analysis'));
  const newCountermeasureReferences = [...new Set(countermeasureIssueNumbers)]
    .filter((number) => !hasTypedReference(number, 'countermeasure'));
  const content = String(body || '').trimEnd();
  const guidance = content.includes('<!-- Issue Map relationship guidance')
    ? ''
    : `${PULL_REQUEST_RELATIONSHIP_GUIDANCE}\n`;
  if (newAnalysisReferences.length === 0 && newCountermeasureReferences.length === 0 && !guidance) {
    return content;
  }
  const referenceLines = [
    ...newAnalysisReferences.map((number) => `Related to failure analysis #${number}`),
    ...newCountermeasureReferences.map((number) => `Related to countermeasure #${number}`),
  ].join('\n');
  const additions = `${guidance}${referenceLines}`;
  return `${content}${content ? '\n\n' : ''}${additions}`;
}

// Puts the resulting rating first so that it stays visible when a long cell is truncated.
// Only a 1-10 rating change that ends its clause counts, such as "expected to decrease from 9 to 5.".
function formatRatedText(value) {
  const text = String(value ?? '');
  if (/^\d/.test(text)) {
    return text;
  }
  const rating = '(?:10|[1-9])';
  const changes = [...text.matchAll(new RegExp(
    `\\b(?:severity|occurrence|detection|rating)\\b[^.;]*?(?:\\bfrom\\s+${rating}\\s+to|\\b${rating}\\s*(?:→|->))\\s*(${rating})(?=\\s*(?:[.;,)](?!\\d)|$))`,
    'gi'
  ))];
  return changes.length === 1 ? `${changes[0][1]} (${text})` : text;
}

// A value counts as a number only when nothing after it changes its meaning, as "2-3", "2.5", or "50%" would.
// "8 -> 3" is also rejected, because the leading value is the one before the change.
function getLeadingInteger(text) {
  if (/^\s*\d+\s*(?:[(（][^)）]*[)）])?\s*(?:-+>|=+>|→|⇒)/.test(text)) {
    return null;
  }
  const match = text.trim().match(/^(\d+)(?=\s*(?:$|[(（]|[.,:;、。：–—-](?!\s*\d)))/);
  return match ? Number(match[1]) : null;
}

function getRating(value) {
  const rating = getLeadingInteger(formatRatedText(value));
  return rating >= 1 && rating <= 10 ? rating : null;
}

function calculateRpn(severity, occurrence, detection) {
  const ratings = [severity, occurrence, detection].map(getRating);
  return ratings.includes(null) ? null : ratings.reduce((product, rating) => product * rating, 1);
}

// Compares the recorded RPN with the product of the ratings expected after the Countermeasure.
function checkCountermeasureRpn({ effectImpact, effectOccurrence, effectDetection, rpn }) {
  const calculated = calculateRpn(effectImpact, effectOccurrence, effectDetection);
  const recorded = getLeadingInteger(String(rpn ?? ''));
  return {
    calculated,
    isMismatch: calculated !== null && recorded !== null && calculated !== recorded,
  };
}

const ISSUE_MAP_ROW_CHECKS = {
  noCountermeasure: ({ analysisIssue, countermeasureIssue }) => (
    Boolean(analysisIssue) && !countermeasureIssue
  ),
  noPullRequest: ({ pullRequest }) => !pullRequest,
  ratingProblem: ({ analysisIssue, countermeasureIssue }) => {
    const analysis = analysisIssue?.parsed;
    return Boolean(
      (analysis
        && calculateRpn(analysis.severity, analysis.occurrence, analysis.detection) === null)
      || (countermeasureIssue && checkCountermeasureRpn(countermeasureIssue.parsed).isMismatch)
    );
  },
};

function countIssueMapRowChecks(rows) {
  return Object.fromEntries(Object.entries(ISSUE_MAP_ROW_CHECKS)
    .map(([name, check]) => [name, rows.filter(check).length]));
}

function filterIssueMapRows(rows, { keyword = '', checks = [] } = {}) {
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (!checks.every((name) => ISSUE_MAP_ROW_CHECKS[name](row))) {
      return false;
    }
    const analysis = row.analysisIssue?.parsed;
    const countermeasure = row.countermeasureIssue?.parsed;
    const calculatedRpns = [
      analysis && calculateRpn(analysis.severity, analysis.occurrence, analysis.detection),
      countermeasure && checkCountermeasureRpn(countermeasure).calculated,
    ].filter(Boolean);
    const text = [row.analysisIssue, row.countermeasureIssue, row.pullRequest]
      .filter(Boolean)
      .flatMap((item) => [`#${item.number}`, item.title, ...Object.values(item.parsed || {})])
      .concat(calculatedRpns)
      .join('\n')
      .toLowerCase();
    // "#2" must not match "#20".
    return words.every((word) => (/^#\d+$/.test(word)
      ? new RegExp(`${word}(?!\\d)`).test(text)
      : text.includes(word)));
  });
}

function buildIssueMapRows(analysisIssues, countermeasureIssues, pullRequests, repoContext = null) {
  const analysisByNumber = new Map(analysisIssues.map((issue) => [issue.number, issue]));
  const countermeasureByNumber = new Map(countermeasureIssues.map((issue) => [issue.number, issue]));
  const analysisToCountermeasures = new Map(analysisIssues.map((issue) => [issue.number, new Set()]));
  const countermeasureToAnalyses = new Map(countermeasureIssues.map((issue) => [issue.number, new Set()]));

  const addPair = (analysisNumber, countermeasureNumber) => {
    if (!analysisByNumber.has(analysisNumber) || !countermeasureByNumber.has(countermeasureNumber)) {
      return;
    }
    analysisToCountermeasures.get(analysisNumber).add(countermeasureNumber);
    countermeasureToAnalyses.get(countermeasureNumber).add(analysisNumber);
  };

  for (const countermeasure of countermeasureIssues) {
    for (const analysisNumber of getFailureAnalysisIssueNumbers(countermeasure.body)) {
      addPair(analysisNumber, countermeasure.number);
    }
  }

  const pullRequestReferences = new Map();
  const countermeasureOnlyPullRequests = new Set();
  for (const pullRequest of pullRequests) {
    const references = new Set(getPullRequestIssueNumbers(pullRequest.body, repoContext));
    const analysisNumbers = [...references].filter((number) => analysisByNumber.has(number));
    const countermeasureNumbers = [...references].filter((number) => countermeasureByNumber.has(number));
    pullRequestReferences.set(pullRequest.number, references);
    if (analysisNumbers.length === 0) {
      countermeasureOnlyPullRequests.add(pullRequest.number);
    }
    for (const analysisNumber of analysisNumbers) {
      for (const countermeasureNumber of countermeasureNumbers) {
        addPair(analysisNumber, countermeasureNumber);
      }
    }
  }

  const rows = [];
  const addRows = (analysisIssue, countermeasureIssue, linkedPullRequests) => {
    for (const pullRequest of linkedPullRequests.length > 0 ? linkedPullRequests : [null]) {
      rows.push({ analysisIssue, countermeasureIssue, pullRequest });
    }
  };
  const references = (pullRequest, issueNumber) => (
    pullRequestReferences.get(pullRequest.number).has(issueNumber)
  );
  for (const analysisIssue of analysisIssues) {
    const countermeasureNumbers = analysisToCountermeasures.get(analysisIssue.number);
    if (countermeasureNumbers.size === 0) {
      addRows(analysisIssue, null, pullRequests.filter((pullRequest) => (
        references(pullRequest, analysisIssue.number)
      )));
      continue;
    }
    // A PR that references only this Failure Analysis is not shown here: spec.md does not define its row.
    for (const countermeasureNumber of countermeasureNumbers) {
      addRows(analysisIssue, countermeasureByNumber.get(countermeasureNumber), pullRequests.filter(
        (pullRequest) => references(pullRequest, countermeasureNumber)
          && (references(pullRequest, analysisIssue.number)
            || countermeasureOnlyPullRequests.has(pullRequest.number))
      ));
    }
  }

  for (const countermeasureIssue of countermeasureIssues) {
    if (countermeasureToAnalyses.get(countermeasureIssue.number).size === 0) {
      addRows(null, countermeasureIssue, pullRequests.filter((pullRequest) => (
        references(pullRequest, countermeasureIssue.number)
      )));
    }
  }
  return rows;
}

function getRepoContextFromPath(pathname) {
  const parts = (pathname || '/').split('/').filter(Boolean);
  if (parts.length < 2) {
    return null;
  }
  const [owner, repo] = parts;
  return { owner, repo };
}

export {
  ISSUE_FIELDS,
  parseFailureAnalysis,
  parseCountermeasure,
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
  formatRatedText,
  calculateRpn,
  checkCountermeasureRpn,
  countIssueMapRowChecks,
  filterIssueMapRows,
  getRepoContextFromPath,
};
