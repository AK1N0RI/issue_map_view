const ISSUE_MAP_TYPES = {
  FAILURE_ANALYSIS: 'failure_analysis',
  COUNTERMEASURE: 'countermeasure',
};

const ISSUE_MAP_MENU_ID = 'issue-map-menu-button';
const ISSUE_MAP_MENU_ITEM_ATTRIBUTE = 'data-issue-map-menu-item';
const SAVED_CURRENT_ATTRIBUTE = 'data-issue-map-saved-current';
const ISSUE_MAP_TABLE_ID = 'issue-map-view-table';
const ISSUE_MAP_ROUTE_HASH = '#issue-map-view';
const issueMapUtilities = import(chrome.runtime.getURL('lib/issue-map.js'));
const ISSUE_MAP_MENU_SVG = `
  <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false" style="margin-right: 6px;">
    <path fill="currentColor" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h9A1.5 1.5 0 0 1 14 3.5v9A1.5 1.5 0 0 1 12.5 14h-9A1.5 1.5 0 0 1 2 12.5v-9Zm1.5-.5a.5.5 0 0 0-.5.5v9c0 .28.22.5.5.5h9a.5.5 0 0 0 .5-.5v-9a.5.5 0 0 0-.5-.5h-9ZM4 5h8v1H4V5Zm0 3h8v1H4V8Zm0 3h5v1H4v-1Z"/>
  </svg>
`;

let issueMapPageState = null;
let activeIssueCreateDrawer = null;

function getRepositoryContext() {
  const match = window.location.pathname.match(/^\/([^/]+)\/([^/]+)(?:\/.*)?$/);
  if (!match) {
    return null;
  }

  return {
    owner: match[1],
    repo: match[2],
  };
}

function buildIssueCreateUrl({ owner, repo, type }) {
  const label = type === ISSUE_MAP_TYPES.COUNTERMEASURE ? 'countermeasure' : 'failure_analysis';
  const url = new URL(`https://github.com/${owner}/${repo}/issues/new`);
  url.searchParams.set('labels', label);
  return url.toString();
}

function buildIssueListUrl({ owner, repo, type }) {
  const labelQuery = type === ISSUE_MAP_TYPES.COUNTERMEASURE
    ? 'label:"countermeasure"'
    : 'label:failure_analysis,analysis_result';
  const url = new URL(`https://github.com/${owner}/${repo}/issues`);
  url.searchParams.set('q', labelQuery);
  return url.toString();
}

function buildPullRequestCreateUrl({ owner, repo }) {
  return `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare`;
}

function closeIssueCreateDrawer() {
  if (!activeIssueCreateDrawer) {
    return;
  }

  const { backdrop, previousOverflow, returnFocus } = activeIssueCreateDrawer;
  backdrop.remove();
  document.body.style.overflow = previousOverflow;
  activeIssueCreateDrawer = null;
  if (returnFocus instanceof HTMLElement && returnFocus.isConnected) {
    returnFocus.focus();
  }
}

async function submitIssueCreateForm(form, repoContext, type, content, submitButton, statusMessage) {
  const formData = new FormData(form);
  const title = String(formData.get('title') || '').trim();
  const body = String(formData.get('body') || '');
  if (!title) {
    form.querySelector('[name="title"]')?.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = 'Creating...';
  try {
    const response = await chrome.runtime.sendMessage({
      type: 'CREATE_GITHUB_ISSUE',
      owner: repoContext.owner,
      repo: repoContext.repo,
      issueType: type,
      title,
      body,
    });
    if (!response?.ok) {
      throw new Error(response?.error || 'Could not create the issue through the GitHub API');
    }

    const successMessage = document.createElement('p');
    successMessage.textContent = 'Issue created.';
    successMessage.setAttribute('role', 'status');
    const issueLink = document.createElement('a');
    issueLink.href = response.issueUrl;
    issueLink.textContent = 'View the created issue';
    issueLink.target = '_blank';
    issueLink.rel = 'noopener noreferrer';
    content.replaceChildren(successMessage, issueLink);
    issueMapPageState?.page.loadIssues();
  } catch (error) {
    statusMessage.textContent = `Could not create the issue: ${error.message}`;
    submitButton.disabled = false;
    submitButton.textContent = 'Create issue';
  }
}

function renderIssueCreateForm(content, utilities, repoContext, type, relatedAnalysisIssue) {
  const form = document.createElement('form');
  form.style.cssText = 'display: flex; flex-direction: column; gap: 12px;';
  const titleLabel = document.createElement('label');
  titleLabel.textContent = 'Title';
  titleLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.name = 'title';
  titleInput.required = true;
  titleInput.maxLength = 256;
  titleInput.className = 'form-control';
  titleInput.setAttribute('aria-label', 'Issue title');
  titleLabel.appendChild(titleInput);

  const bodyLabel = document.createElement('label');
  bodyLabel.textContent = 'Body';
  bodyLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
  const bodyInput = document.createElement('textarea');
  bodyInput.name = 'body';
  bodyInput.rows = 18;
  bodyInput.className = 'form-control';
  bodyInput.setAttribute('aria-label', 'Issue body');
  const defaultBody = new URL(utilities.buildIssueCreateUrl({ ...repoContext, type }))
    .searchParams.get('body') || '';
  bodyInput.value = type === ISSUE_MAP_TYPES.COUNTERMEASURE && relatedAnalysisIssue
    ? utilities.addFailureAnalysisIssueReference(defaultBody, relatedAnalysisIssue.number)
    : defaultBody;
  bodyLabel.appendChild(bodyInput);

  const labelMessage = document.createElement('p');
  labelMessage.textContent = `Label to apply: ${type}`;
  labelMessage.className = 'text-small color-fg-muted';
  labelMessage.style.margin = '0';
  const statusMessage = document.createElement('p');
  statusMessage.setAttribute('role', 'status');
  statusMessage.setAttribute('aria-live', 'polite');
  statusMessage.style.color = 'var(--fgColor-danger, #cf222e)';
  statusMessage.style.margin = '0';
  const submitButton = document.createElement('button');
  submitButton.type = 'submit';
  submitButton.textContent = 'Create issue';
  submitButton.className = 'btn btn-primary';
  submitButton.style.cssText = 'align-self: flex-start;';
  form.append(titleLabel, bodyLabel, labelMessage, statusMessage, submitButton);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitIssueCreateForm(form, repoContext, type, content, submitButton, statusMessage);
  });
  content.replaceChildren(form);
  titleInput.focus();
}

async function openIssueCreateDrawer(type, relatedAnalysisIssue = null) {
  const repoContext = getRepositoryContext();
  if (!repoContext) {
    throw new Error('Issues can only be created from a repository page');
  }

  closeIssueCreateDrawer();
  const utilities = await issueMapUtilities;
  const backdrop = document.createElement('div');
  backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 9999; display: flex; justify-content: flex-end; background: rgba(31, 35, 40, 0.24);';
  const drawer = document.createElement('section');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', type === ISSUE_MAP_TYPES.COUNTERMEASURE ? 'Create a countermeasure' : 'Create a failure analysis');
  drawer.style.cssText = 'display: flex; flex-direction: column; width: min(640px, 100vw); height: 100%; overflow: hidden; color: var(--fgColor-default, #1f2328); background: var(--bgColor-default, #fff); box-shadow: -8px 0 24px rgba(31, 35, 40, 0.2);';

  const header = document.createElement('header');
  header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--borderColor-default, #d1d9e0);';
  const title = document.createElement('h2');
  title.textContent = type === ISSUE_MAP_TYPES.COUNTERMEASURE ? 'Create a countermeasure' : 'Create a failure analysis';
  title.style.cssText = 'margin: 0; font-size: 16px; font-weight: 600;';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = 'Close';
  closeButton.className = 'btn btn-sm';
  closeButton.setAttribute('aria-label', 'Close the creation drawer');
  header.append(title, closeButton);

  const content = document.createElement('div');
  content.style.cssText = 'flex: 1; overflow: auto; padding: 16px;';
  drawer.append(header, content);
  backdrop.appendChild(drawer);

  const previousOverflow = document.body.style.overflow;
  activeIssueCreateDrawer = {
    backdrop,
    previousOverflow,
    returnFocus: document.activeElement,
  };
  document.body.style.overflow = 'hidden';
  document.body.appendChild(backdrop);

  closeButton.addEventListener('click', closeIssueCreateDrawer);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeIssueCreateDrawer();
    }
  });
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeIssueCreateDrawer();
    }
  });
  closeButton.focus();
  renderIssueCreateForm(content, utilities, repoContext, type, relatedAnalysisIssue);
}

async function openIssueLinkDrawer(repoContext, relatedAnalysisIssue = null) {
  closeIssueCreateDrawer();
  const backdrop = document.createElement('div');
  backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 9999; display: flex; justify-content: flex-end; background: rgba(31, 35, 40, 0.24);';
  const drawer = document.createElement('section');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'Link countermeasures to a failure analysis');
  drawer.style.cssText = 'display: flex; flex-direction: column; width: min(640px, 100vw); height: 100%; overflow: hidden; color: var(--fgColor-default, #1f2328); background: var(--bgColor-default, #fff); box-shadow: -8px 0 24px rgba(31, 35, 40, 0.2);';

  const header = document.createElement('header');
  header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--borderColor-default, #d1d9e0);';
  const title = document.createElement('h2');
  title.textContent = 'Link countermeasures';
  title.style.cssText = 'margin: 0; font-size: 16px; font-weight: 600;';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = 'Close';
  closeButton.className = 'btn btn-sm';
  header.append(title, closeButton);

  const content = document.createElement('div');
  content.style.cssText = 'flex: 1; overflow: auto; padding: 16px;';
  const loadingMessage = document.createElement('p');
  loadingMessage.textContent = 'Loading countermeasures...';
  loadingMessage.setAttribute('role', 'status');
  content.appendChild(loadingMessage);
  drawer.append(header, content);
  backdrop.appendChild(drawer);

  const previousOverflow = document.body.style.overflow;
  activeIssueCreateDrawer = { backdrop, previousOverflow, returnFocus: document.activeElement };
  document.body.style.overflow = 'hidden';
  document.body.appendChild(backdrop);
  closeButton.addEventListener('click', closeIssueCreateDrawer);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeIssueCreateDrawer();
    }
  });
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeIssueCreateDrawer();
    }
  });
  closeButton.focus();

  try {
    const [utilities, issueData] = await Promise.all([
      issueMapUtilities,
      fetchIssueMapData(repoContext),
    ]);
    const analysisIssues = issueData.analysisIssues || [];
    const countermeasureIssues = issueData.countermeasureIssues || [];

    const form = document.createElement('form');
    form.style.cssText = 'display: flex; flex-direction: column; gap: 12px;';
    const analysisLabel = document.createElement('label');
    analysisLabel.textContent = 'Failure Analysis to link';
    analysisLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
    const analysisSelect = document.createElement('select');
    analysisSelect.className = 'form-control';
    analysisSelect.setAttribute('aria-label', 'Failure Analysis to link');
    if (analysisIssues.length === 0) {
      const emptyAnalysisOption = document.createElement('option');
      emptyAnalysisOption.value = '';
      emptyAnalysisOption.textContent = 'No failure analyses available';
      emptyAnalysisOption.selected = true;
      analysisSelect.appendChild(emptyAnalysisOption);
      analysisSelect.disabled = true;
    }
    for (const analysisIssue of analysisIssues) {
      const option = document.createElement('option');
      option.value = String(analysisIssue.number);
      option.textContent = `#${analysisIssue.number} ${analysisIssue.title}`;
      option.selected = analysisIssue.number === relatedAnalysisIssue?.number;
      analysisSelect.appendChild(option);
    }
    if (relatedAnalysisIssue
      && !analysisIssues.some((analysisIssue) => analysisIssue.number === relatedAnalysisIssue.number)) {
      const option = document.createElement('option');
      option.value = String(relatedAnalysisIssue.number);
      option.textContent = `#${relatedAnalysisIssue.number} ${relatedAnalysisIssue.title}`;
      option.selected = true;
      analysisSelect.appendChild(option);
    }
    analysisLabel.appendChild(analysisSelect);

    const linkButton = document.createElement('button');
    linkButton.type = 'submit';
    linkButton.textContent = 'Link selected countermeasures';
    linkButton.className = 'btn btn-primary';
    linkButton.style.cssText = 'align-self: flex-start;';
    linkButton.disabled = analysisIssues.length === 0;
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const countermeasureList = document.createElement('div');
    countermeasureList.style.cssText = 'display: flex; flex-direction: column; gap: 8px;';
    if (countermeasureIssues.length === 0) {
      const emptyCountermeasures = document.createElement('p');
      emptyCountermeasures.textContent = 'No issues with the "countermeasure" label were found.';
      emptyCountermeasures.className = 'text-small color-fg-muted';
      countermeasureList.appendChild(emptyCountermeasures);
      linkButton.disabled = true;
    } else {
      for (const issue of countermeasureIssues) {
        const label = document.createElement('label');
        label.style.cssText = 'display: flex; align-items: flex-start; gap: 8px; padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); border-radius: 6px; font-weight: 400;';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'countermeasureIssue';
        checkbox.value = String(issue.number);
        checkbox.setAttribute('aria-label', `Countermeasure #${issue.number} ${issue.title}`);
        const description = document.createElement('span');
        const issueTitle = document.createElement('span');
        issueTitle.textContent = `#${issue.number} ${issue.title}`;
        issueTitle.style.fontWeight = '600';
        const currentReferences = utilities.getFailureAnalysisIssueNumbers(issue.body)
          .map((number) => `#${number}`).join(', ');
        const existingLinks = document.createElement('small');
        existingLinks.className = 'color-fg-muted';
        existingLinks.textContent = currentReferences
          ? `Current links: ${currentReferences}`
          : 'Current links: None';
        description.append(issueTitle, document.createElement('br'), existingLinks);
        label.append(checkbox, description);
        countermeasureList.appendChild(label);
      }
    }
    form.append(analysisLabel, linkButton, status, countermeasureList);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const selectedIssueNumbers = [...form.querySelectorAll('input[name="countermeasureIssue"]:checked')]
        .map((input) => Number(input.value));
      if (selectedIssueNumbers.length === 0) {
        status.textContent = 'Select at least one countermeasure to link.';
        return;
      }
      if (!analysisSelect.value) {
        status.textContent = 'Select a failure analysis to link.';
        return;
      }
      linkButton.disabled = true;
      status.textContent = 'Saving links...';
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'LINK_COUNTERMEASURE_ISSUES',
          ...repoContext,
          analysisIssueNumber: Number(analysisSelect.value),
          countermeasureIssueNumbers: selectedIssueNumbers,
        });
        if (!response?.ok) {
          throw new Error(response?.error || 'Could not save the issue links');
        }
        status.textContent = `Linked countermeasure #${response.linkedIssueNumbers.join(', #')} to failure analysis #${response.analysisIssueNumber}.`;
        issueMapPageState?.page.loadIssues();
      } catch (error) {
        status.textContent = `Could not link the issues: ${error.message}`;
        // Some links may have been saved before the failure.
        issueMapPageState?.page.loadIssues();
      } finally {
        linkButton.disabled = false;
      }
    });
    content.replaceChildren(form);
  } catch (error) {
    const errorMessage = document.createElement('p');
    errorMessage.textContent = `Could not display countermeasures: ${error.message}`;
    errorMessage.setAttribute('role', 'alert');
    content.replaceChildren(errorMessage);
  }
}

async function openPullRequestLinkDrawer(
  repoContext,
  relatedAnalysisIssue = null,
  relatedCountermeasureIssue = null
) {
  closeIssueCreateDrawer();
  const backdrop = document.createElement('div');
  backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 9999; display: flex; justify-content: flex-end; background: rgba(31, 35, 40, 0.24);';
  const drawer = document.createElement('section');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', 'Link a pull request to issues');
  drawer.style.cssText = 'display: flex; flex-direction: column; width: min(640px, 100vw); height: 100%; overflow: hidden; color: var(--fgColor-default, #1f2328); background: var(--bgColor-default, #fff); box-shadow: -8px 0 24px rgba(31, 35, 40, 0.2);';

  const header = document.createElement('header');
  header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--borderColor-default, #d1d9e0);';
  const title = document.createElement('h2');
  title.textContent = 'Link a pull request';
  title.style.cssText = 'margin: 0; font-size: 16px; font-weight: 600;';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = 'Close';
  closeButton.className = 'btn btn-sm';
  header.append(title, closeButton);

  const content = document.createElement('div');
  content.style.cssText = 'flex: 1; overflow: auto; padding: 16px;';
  const loadingMessage = document.createElement('p');
  loadingMessage.textContent = 'Loading pull requests and issues...';
  loadingMessage.setAttribute('role', 'status');
  content.appendChild(loadingMessage);
  drawer.append(header, content);
  backdrop.appendChild(drawer);

  const previousOverflow = document.body.style.overflow;
  activeIssueCreateDrawer = { backdrop, previousOverflow, returnFocus: document.activeElement };
  document.body.style.overflow = 'hidden';
  document.body.appendChild(backdrop);
  closeButton.addEventListener('click', closeIssueCreateDrawer);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeIssueCreateDrawer();
    }
  });
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeIssueCreateDrawer();
    }
  });
  closeButton.focus();

  try {
    const [utilities, issueDataResult, pullRequestsResult] = await Promise.all([
      issueMapUtilities,
      fetchIssueMapData(repoContext),
      fetchRepositoryPullRequests(repoContext).then(
        (pullRequests) => ({ pullRequests }),
        (error) => ({ error })
      ),
    ]);
    if (!issueDataResult?.analysisIssues || !issueDataResult?.countermeasureIssues) {
      throw new Error('The issue list response is incomplete');
    }
    const issueData = issueDataResult;
    const pullRequests = pullRequestsResult.pullRequests || [];
    const analysisIssues = issueData.analysisIssues || [];
    const countermeasureIssues = issueData.countermeasureIssues || [];
    if (pullRequestsResult.error) {
      throw new Error(`Could not refresh pull requests: ${pullRequestsResult.error.message}`);
    }
    if (pullRequests.length === 0) {
      const emptyMessage = document.createElement('p');
      emptyMessage.textContent = 'No pull requests are available in this repository.';
      content.replaceChildren(emptyMessage);
      return;
    }

    const form = document.createElement('form');
    form.style.cssText = 'display: flex; flex-direction: column; gap: 12px;';
    const pullRequestLabel = document.createElement('label');
    pullRequestLabel.textContent = 'Pull request';
    pullRequestLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
    const pullRequestSelect = document.createElement('select');
    pullRequestSelect.className = 'form-control';
    pullRequestSelect.setAttribute('aria-label', 'Pull request');
    for (const pullRequest of pullRequests) {
      const option = document.createElement('option');
      option.value = String(pullRequest.number);
      option.textContent = `#${pullRequest.number} ${pullRequest.title}`;
      pullRequestSelect.appendChild(option);
    }
    pullRequestLabel.appendChild(pullRequestSelect);

    const createIssueCheckboxList = (labelText, issues, name, relatedIssue) => {
      const fieldset = document.createElement('fieldset');
      fieldset.style.cssText = 'display: flex; flex-direction: column; gap: 8px; padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); border-radius: 6px;';
      const legend = document.createElement('legend');
      legend.textContent = labelText;
      legend.style.fontWeight = '600';
      fieldset.appendChild(legend);
      const inputs = [];
      for (const issue of issues) {
        const label = document.createElement('label');
        label.style.cssText = 'display: flex; align-items: flex-start; gap: 8px; font-weight: 400;';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = name;
        checkbox.value = String(issue.number);
        checkbox.dataset.issueNumber = String(issue.number);
        checkbox.checked = issue.number === relatedIssue?.number;
        const issueText = document.createElement('span');
        issueText.textContent = `#${issue.number} ${issue.title}`;
        label.append(checkbox, issueText);
        fieldset.appendChild(label);
        inputs.push(checkbox);
      }
      if (issues.length === 0) {
        const empty = document.createElement('p');
        empty.textContent = `No ${labelText.toLowerCase()} are available.`;
        empty.className = 'text-small color-fg-muted';
        fieldset.appendChild(empty);
      }
      return { fieldset, inputs };
    };

    const analysisList = createIssueCheckboxList(
      'Failure Analyses',
      analysisIssues,
      'analysisIssue',
      relatedAnalysisIssue
    );
    const countermeasureList = createIssueCheckboxList(
      'Countermeasures',
      countermeasureIssues,
      'countermeasureIssue',
      relatedCountermeasureIssue
    );
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const linkButton = document.createElement('button');
    linkButton.type = 'submit';
    linkButton.textContent = 'Save issue links';
    linkButton.className = 'btn btn-primary';
    linkButton.style.cssText = 'align-self: flex-start;';
    linkButton.disabled = analysisIssues.length === 0 || countermeasureIssues.length === 0;
    const helperText = document.createElement('p');
    helperText.className = 'text-small color-fg-muted';
    helperText.textContent = 'The pull request description records selected issues as "Related to failure analysis #<number>" or "Related to countermeasure #<number>". Existing references are preserved and cannot be removed here.';
    form.append(
      pullRequestLabel,
      analysisList.fieldset,
      countermeasureList.fieldset,
      helperText,
      status,
      linkButton
    );

    const updateSelectionsForPullRequest = () => {
      const selectedPullRequest = pullRequests.find(
        (pullRequest) => pullRequest.number === Number(pullRequestSelect.value)
      );
      const referencedNumbers = new Set(
        utilities.getPullRequestIssueNumbers(selectedPullRequest?.body, repoContext)
      );
      for (const checkbox of [...analysisList.inputs, ...countermeasureList.inputs]) {
        const isRowSelection = checkbox.value === String(
          checkbox.name === 'analysisIssue'
            ? relatedAnalysisIssue?.number
            : relatedCountermeasureIssue?.number
        );
        const alreadyLinked = referencedNumbers.has(Number(checkbox.value));
        checkbox.checked = alreadyLinked || isRowSelection;
        checkbox.disabled = alreadyLinked;
      }
    };
    pullRequestSelect.addEventListener('change', updateSelectionsForPullRequest);
    updateSelectionsForPullRequest();
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const analysisIssueNumbers = analysisList.inputs
        .filter((input) => input.checked)
        .map((input) => Number(input.value));
      const countermeasureIssueNumbers = countermeasureList.inputs
        .filter((input) => input.checked)
        .map((input) => Number(input.value));
      if (analysisIssueNumbers.length === 0 || countermeasureIssueNumbers.length === 0) {
        status.textContent = 'Select at least one failure analysis and one countermeasure.';
        return;
      }
      linkButton.disabled = true;
      status.textContent = 'Saving issue links...';
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'LINK_PULL_REQUEST_ISSUES',
          ...repoContext,
          pullRequestNumber: Number(pullRequestSelect.value),
          failureAnalysisIssueNumbers: analysisIssueNumbers,
          countermeasureIssueNumbers,
        });
        if (!response?.ok) {
          throw new Error(response?.error || 'Could not save pull request links');
        }
        status.textContent = `Linked pull request #${response.pullRequestNumber} to ${response.linkedFailureAnalysisIssueNumbers.length} failure analysis issue(s) and ${response.linkedCountermeasureIssueNumbers.length} countermeasure(s).`;
        issueMapPageState?.page.updatePullRequest(response.pullRequest);
      } catch (error) {
        status.textContent = `Could not link the pull request: ${error.message}`;
      } finally {
        linkButton.disabled = false;
      }
    });
    content.replaceChildren(form);
  } catch (error) {
    const errorMessage = document.createElement('p');
    errorMessage.textContent = `Could not display pull requests: ${error.message}`;
    errorMessage.setAttribute('role', 'alert');
    content.replaceChildren(errorMessage);
  }
}

async function openIssueDetailsDrawer(issue) {
  const repoContext = getRepositoryContext();
  if (!repoContext) {
    throw new Error('Issue details can only be viewed from a repository page');
  }
  closeIssueCreateDrawer();

  const backdrop = document.createElement('div');
  backdrop.style.cssText = 'position: fixed; inset: 0; z-index: 9999; display: flex; justify-content: flex-end; background: rgba(31, 35, 40, 0.24);';
  const drawer = document.createElement('section');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-label', `Issue #${issue.number} details`);
  drawer.style.cssText = 'display: flex; flex-direction: column; width: min(720px, 100vw); height: 100%; overflow: hidden; color: var(--fgColor-default, #1f2328); background: var(--bgColor-default, #fff); box-shadow: -8px 0 24px rgba(31, 35, 40, 0.2);';

  const header = document.createElement('header');
  header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--borderColor-default, #d1d9e0);';
  const title = document.createElement('h2');
  title.textContent = `Issue #${issue.number}`;
  title.style.cssText = 'margin: 0; font-size: 16px; font-weight: 600;';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = 'Close';
  closeButton.className = 'btn btn-sm';
  header.append(title, closeButton);

  const content = document.createElement('div');
  content.style.cssText = 'flex: 1; overflow: auto; padding: 16px;';
  const loadingMessage = document.createElement('p');
  loadingMessage.textContent = 'Loading issue details...';
  loadingMessage.setAttribute('role', 'status');
  content.appendChild(loadingMessage);
  drawer.append(header, content);
  backdrop.appendChild(drawer);

  const previousOverflow = document.body.style.overflow;
  activeIssueCreateDrawer = { backdrop, previousOverflow, returnFocus: document.activeElement };
  document.body.style.overflow = 'hidden';
  document.body.appendChild(backdrop);
  closeButton.addEventListener('click', closeIssueCreateDrawer);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeIssueCreateDrawer();
    }
  });
  drawer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeIssueCreateDrawer();
    }
  });
  closeButton.focus();

  try {
    const result = await chrome.runtime.sendMessage({
      type: 'FETCH_ISSUE_DETAILS',
      ...repoContext,
      issueNumber: issue.number,
    });
    if (!result?.ok) {
      throw new Error(result?.error || 'Could not retrieve issue details');
    }

    const form = document.createElement('form');
    form.style.cssText = 'display: flex; flex-direction: column; gap: 12px;';
    const titleLabel = document.createElement('label');
    titleLabel.textContent = 'Title';
    titleLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = result.issue.title;
    titleInput.required = true;
    titleInput.maxLength = 256;
    titleInput.className = 'form-control';
    titleInput.setAttribute('aria-label', 'Issue title');
    titleLabel.appendChild(titleInput);

    const bodyLabel = document.createElement('label');
    bodyLabel.textContent = 'Body';
    bodyLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
    const bodyInput = document.createElement('textarea');
    bodyInput.value = result.issue.body || '';
    bodyInput.rows = 14;
    bodyInput.className = 'form-control';
    bodyInput.setAttribute('aria-label', 'Issue body');
    bodyLabel.appendChild(bodyInput);

    const createMultiSelect = (labelText, ariaLabel, values, selectedValues, getValue, getLabel) => {
      const label = document.createElement('label');
      label.textContent = labelText;
      label.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
      const select = document.createElement('select');
      select.multiple = true;
      select.size = Math.min(Math.max(values.length, 2), 8);
      select.className = 'form-control';
      select.setAttribute('aria-label', ariaLabel);
      for (const value of values) {
        const option = document.createElement('option');
        option.value = getValue(value);
        option.textContent = getLabel(value);
        option.selected = selectedValues.includes(option.value);
        select.appendChild(option);
      }
      label.appendChild(select);
      return { label, select };
    };

    const { label: labelsLabel, select: labelsSelect } = createMultiSelect(
      'Labels',
      'Labels',
      result.labels,
      result.issue.labels.map((label) => label.name),
      (label) => label.name,
      (label) => label.name
    );
    const { label: assigneeLabel, select: assigneeSelect } = createMultiSelect(
      'Assignees',
      'Assignee',
      result.assignees,
      result.issue.assignees.map((assignee) => assignee.login),
      (assignee) => assignee.login,
      (assignee) => assignee.login
    );
    const milestoneLabel = document.createElement('label');
    milestoneLabel.textContent = 'Milestone';
    milestoneLabel.style.cssText = 'display: flex; flex-direction: column; gap: 4px; font-weight: 600;';
    const milestoneSelect = document.createElement('select');
    milestoneSelect.className = 'form-control';
    milestoneSelect.setAttribute('aria-label', 'Milestone');
    const noMilestone = document.createElement('option');
    noMilestone.value = '';
    noMilestone.textContent = 'None';
    milestoneSelect.appendChild(noMilestone);
    for (const milestone of result.milestones) {
      const option = document.createElement('option');
      option.value = String(milestone.number);
      option.textContent = `${milestone.title}${milestone.state === 'closed' ? ' (closed)' : ''}`;
      milestoneSelect.appendChild(option);
    }
    if (result.issue.milestone
      && !result.milestones.some((milestone) => milestone.number === result.issue.milestone.number)) {
      const option = document.createElement('option');
      option.value = String(result.issue.milestone.number);
      option.textContent = result.issue.milestone.title;
      milestoneSelect.appendChild(option);
    }
    milestoneSelect.value = result.issue.milestone ? String(result.issue.milestone.number) : '';
    milestoneLabel.appendChild(milestoneSelect);

    const projectItems = result.projectItems
      .map((item) => item.project)
      .filter((project) => project?.id);
    // Project IDs last known to be saved, or null when a failed save left them unknown.
    let savedProjectIds = new Set(projectItems.map((project) => project.id));
    const projectById = new Map(
      [...result.projects, ...projectItems].map((project) => [project.id, project])
    );
    const projects = [...projectById.values()];
    const { label: projectLabel, select: projectSelect } = createMultiSelect(
      'Projects v2',
      'Projects v2',
      projects,
      projectItems.map((project) => project.id),
      (project) => project.id,
      (project) => `${project.title}${project.closed ? ' (closed)' : ''}`
    );
    if (result.projectError) {
      projectSelect.disabled = true;
      const projectWarning = document.createElement('p');
      projectWarning.textContent = `Could not load Projects v2. Check that the PAT has Projects: Read and write permission. (${result.projectError})`;
      projectWarning.setAttribute('role', 'status');
      projectWarning.style.cssText = 'color: var(--fgColor-danger, #cf222e);';
      form.appendChild(projectWarning);
    }
    if (projects.length === 0) {
      const noProjects = document.createElement('p');
      noProjects.textContent = 'No Projects v2 are available for this repository.';
      noProjects.className = 'text-small color-fg-muted';
      form.appendChild(noProjects);
    }

    const saveStatus = document.createElement('p');
    saveStatus.setAttribute('role', 'status');
    saveStatus.setAttribute('aria-live', 'polite');
    const saveButton = document.createElement('button');
    saveButton.type = 'submit';
    saveButton.textContent = 'Save changes';
    saveButton.className = 'btn btn-primary';
    saveButton.style.cssText = 'align-self: flex-start;';
    form.append(titleLabel, bodyLabel, labelsLabel, assigneeLabel, milestoneLabel, projectLabel, saveStatus, saveButton);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!titleInput.value.trim()) {
        saveStatus.textContent = 'Enter a title.';
        titleInput.focus();
        return;
      }
      saveButton.disabled = true;
      saveStatus.textContent = 'Saving...';
      const selectedProjectIds = [...projectSelect.selectedOptions]
        .map((option) => option.value);
      const projectsChanged = !savedProjectIds
        || selectedProjectIds.length !== savedProjectIds.size
        || selectedProjectIds.some((projectId) => !savedProjectIds.has(projectId));
      try {
        const updateResult = await chrome.runtime.sendMessage({
          type: 'UPDATE_ISSUE_DETAILS',
          ...repoContext,
          issueNumber: result.issue.number,
          title: titleInput.value.trim(),
          body: bodyInput.value,
          labels: [...labelsSelect.selectedOptions].map((option) => option.value),
          assignees: [...assigneeSelect.selectedOptions].map((option) => option.value),
          milestone: milestoneSelect.value ? Number(milestoneSelect.value) : null,
          projectIds: result.projectError || !projectsChanged ? null : selectedProjectIds,
        });
        if (!updateResult?.ok) {
          throw new Error(updateResult?.error || 'Could not update the issue');
        }
        savedProjectIds = new Set(selectedProjectIds);
        saveStatus.textContent = 'Changes saved. Issue Map updated.';
        if (updateResult.issue) {
          issueMapPageState?.page.updateIssue(updateResult.issue);
        } else {
          issueMapPageState?.page.loadIssues();
        }
      } catch (error) {
        saveStatus.textContent = `Could not save changes: ${error.message}`;
        if (projectsChanged) {
          savedProjectIds = null;
        }
        // The issue itself may have been saved even if updating Projects v2 failed.
        issueMapPageState?.page.loadIssues();
      } finally {
        saveButton.disabled = false;
      }
    });

    const historyHeading = document.createElement('h3');
    historyHeading.textContent = 'Change history';
    const historyList = document.createElement('ol');
    historyList.style.cssText = 'padding-left: 24px;';
    for (const event of result.events) {
      const item = document.createElement('li');
      const actor = event.actor?.login || 'Unknown user';
      const eventLabel = {
        labeled: 'Added label',
        unlabeled: 'Removed label',
        assigned: 'Assigned user',
        unassigned: 'Unassigned user',
        milestoned: 'Set milestone',
        demilestoned: 'Removed milestone',
        closed: 'Closed issue',
        reopened: 'Reopened issue',
        'cross-referenced': 'Referenced related issue or pull request',
        project_v2_item: 'Updated Projects v2',
      }[event.event] || event.event;
      const date = event.created_at ? new Date(event.created_at).toLocaleString('en-US') : '';
      const detail = event.label?.name || event.assignee?.login || event.milestone?.title || '';
      const changes = event.changes
        ? Object.entries(event.changes)
          .map(([key, value]) => {
            const previous = value?.from;
            const next = value?.to;
            if (previous !== undefined || next !== undefined) {
              return `${key}: ${previous ?? 'None'} → ${next ?? 'None'}`;
            }
            return `${key}: ${JSON.stringify(value)}`;
          })
          .join(', ')
        : '';
      const description = [detail, changes].filter(Boolean).join('; ');
      item.textContent = `${date} ${actor}: ${eventLabel}${description ? ` (${description})` : ''}`;
      historyList.appendChild(item);
    }
    if (result.events.length === 0) {
      const emptyHistory = document.createElement('li');
      emptyHistory.textContent = 'No change history.';
      historyList.appendChild(emptyHistory);
    }
    content.replaceChildren(form, historyHeading, historyList);
  } catch (error) {
    const errorMessage = document.createElement('p');
    errorMessage.textContent = `Could not display issue details: ${error.message}`;
    errorMessage.setAttribute('role', 'alert');
    content.replaceChildren(errorMessage);
  }
}

function getRepoNavigation() {
  const repoContext = getRepositoryContext();
  if (!repoContext) {
    return null;
  }

  // GitHub serves a repository for any letter case in the URL, but its links use the canonical case.
  const repositoryPath = `/${repoContext.owner}/${repoContext.repo}`.toLowerCase();
  const candidates = document.querySelectorAll([
    'nav[aria-label="Repository"]',
    'nav[aria-label="Repository navigation"]',
    '.UnderlineNav-body',
    '.js-repo-nav',
    '[data-testid="repo-nav"]',
  ].join(','));

  for (const candidate of candidates) {
    let hasCodeLink = false;
    let hasIssuesLink = false;
    let hasPullRequestsLink = false;

    for (const link of candidate.querySelectorAll('a[href]')) {
      try {
        const pathname = new URL(link.getAttribute('href'), window.location.origin)
          .pathname.toLowerCase();
        if (pathname !== repositoryPath && !pathname.startsWith(`${repositoryPath}/`)) {
          continue;
        }
        const repoRelativePath = pathname.slice(repositoryPath.length);
        if (
          pathname === repositoryPath ||
          repoRelativePath.startsWith('/tree/')
        ) {
          hasCodeLink = true;
        }
        if (repoRelativePath === '/issues' || repoRelativePath.startsWith('/issues/')) {
          hasIssuesLink = true;
        }
        if (repoRelativePath === '/pulls' || repoRelativePath.startsWith('/pulls/')) {
          hasPullRequestsLink = true;
        }
      } catch {
        // ignore invalid href values
      }
    }

    if (hasCodeLink && hasIssuesLink && hasPullRequestsLink) {
      return candidate;
    }
  }

  return null;
}

function getRepoNavLinkByPathMatches(nav, pathnamePattern) {
  const links = [...nav.querySelectorAll('a[href]')].filter((link) => {
    const href = link.getAttribute('href') || '';
    return !!href && !href.startsWith('#') && href !== '/';
  });

  for (const link of links) {
    const href = link.getAttribute('href') || '';
    try {
      const resolved = new URL(href, window.location.origin);
      if (pathnamePattern.test(resolved.pathname)) {
        return link;
      }
      const text = (link.textContent || '').trim().toLowerCase();
      if (text === 'issues' && pathnamePattern.test('/issues')) {
        return link;
      }
      if (text === 'pull requests' && pathnamePattern.test('/pulls')) {
        return link;
      }
    } catch {
      // ignore invalid href values
    }
  }

  return null;
}

// Returns where the Issues Map tab belongs. GitHub renders the tabs either as list items
// (nav > ul > li > a) or as direct children of the navigation (nav > a).
function getIssueMapTabPlacement(nav) {
  const issuesLink = getRepoNavLinkByPathMatches(nav, /^\/[^/]+\/[^/]+\/issues$/);
  const link = issuesLink || getRepoNavLinkByPathMatches(nav, /^\/[^/]+\/[^/]+\/pulls$/);
  const listItem = link?.closest('li');
  const isList = Boolean(listItem && nav.contains(listItem));
  const container = isList ? listItem.parentElement : nav;
  let item = link;
  while (item && item.parentElement !== container) {
    item = item.parentElement;
  }
  return { container, isList, link, item, insertAfter: Boolean(issuesLink) };
}

// Reuses the class names of a neighboring tab because GitHub generates them at build time.
function createIssueMapTabListItem(button, { link, item }) {
  button.className = link.className;
  button.style.cssText = '';
  button.innerHTML = `<span data-component="icon">${ISSUE_MAP_MENU_SVG}</span>`
    + '<span data-component="text" data-content="Issues Map">Issues Map</span>';
  button.querySelector('svg').style.marginRight = '0';
  const listItem = document.createElement('li');
  listItem.className = item.className;
  listItem.setAttribute(ISSUE_MAP_MENU_ITEM_ATTRIBUTE, '');
  listItem.setAttribute('role', 'presentation');
  listItem.appendChild(button);
  return listItem;
}

function removeIssueMapTab() {
  const button = document.getElementById(ISSUE_MAP_MENU_ID);
  (button?.closest(`[${ISSUE_MAP_MENU_ITEM_ATTRIBUTE}]`) || button)?.remove();
}

async function fetchIssueMapData(repoContext) {
  const result = await chrome.runtime.sendMessage({
    type: 'FETCH_ISSUE_MAP_DATA',
    ...repoContext,
  });
  if (!result?.ok) {
    throw new Error(result?.error || 'Could not retrieve the issue list');
  }
  return result;
}

async function fetchRepositoryPullRequests(repoContext) {
  const result = await chrome.runtime.sendMessage({
    type: 'FETCH_REPOSITORY_PULL_REQUESTS',
    ...repoContext,
  });
  if (!result?.ok) {
    throw new Error(result?.error || 'Could not retrieve pull requests');
  }
  return result.pullRequests;
}

function createIssueMapPage() {
  const repoContext = getRepositoryContext();
  if (!repoContext) {
    return null;
  }

  const wrapper = document.createElement('section');
  wrapper.id = ISSUE_MAP_TABLE_ID;
  wrapper.setAttribute('aria-labelledby', 'issue-map-view-heading');
  wrapper.style.cssText = 'margin: 24px auto; max-width: 1280px; padding: 0 16px; color: var(--fgColor-default, #1f2328); background-color: var(--bgColor-default, #fff); font-family: inherit; font-size: 9.33px; line-height: 1.5;';

  const heading = document.createElement('h2');
  heading.id = 'issue-map-view-heading';
  heading.textContent = 'Issues Map';
  heading.style.cssText = 'font-size: 16px; font-weight: 600; line-height: 1.25; margin: 0 0 16px;';

  const warning = document.createElement('p');
  warning.textContent = 'Warning: Countermeasures and PRs are expected to have a 1:1 relationship, but some Countermeasures, such as hardware changes, have no PR. A PR linked to multiple Countermeasures is repeated for each Failure Analysis–Countermeasure combination.';
  warning.hidden = true;
  warning.setAttribute('role', 'note');
  warning.style.cssText = 'margin: 0 0 12px; padding: 8px 12px; border: 1px solid var(--borderColor-attention-emphasis, #bf8700); border-radius: 6px; color: var(--fgColor-attention, #9a6700); background: var(--bgColor-attention-muted, #fff8c5);';

  const toolbar = document.createElement('div');
  toolbar.style.cssText = 'display: flex; align-items: center; gap: 12px; margin-bottom: 16px;';
  const statusMessage = document.createElement('span');
  statusMessage.setAttribute('role', 'status');
  statusMessage.style.cssText = 'color: var(--fgColor-muted, #656d76); font-size: 9.33px;';
  const createActions = document.createElement('div');
  createActions.style.cssText = 'display: flex; gap: 8px; margin-left: auto;';
  toolbar.append(statusMessage, createActions);

  const bindIssueCreateButton = (button, type, relatedAnalysisIssue = null) => {
    button.dataset.issueCreateType = type;
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openIssueCreateDrawer(type, relatedAnalysisIssue).catch((error) => {
        statusMessage.textContent = `Could not open the creation form: ${error.message}`;
      });
    });
  };

  const bindIssueLinkButton = (button, relatedAnalysisIssue = null) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openIssueLinkDrawer(repoContext, relatedAnalysisIssue).catch((error) => {
        statusMessage.textContent = `Could not open the linking form: ${error.message}`;
      });
    });
  };

  const bindPullRequestLinkButton = (
    button,
    relatedAnalysisIssue = null,
    relatedCountermeasureIssue = null
  ) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openPullRequestLinkDrawer(repoContext, relatedAnalysisIssue, relatedCountermeasureIssue)
        .catch((error) => {
          statusMessage.textContent = `Could not open the pull request linking form: ${error.message}`;
        });
    });
  };

  const filterBar = document.createElement('div');
  filterBar.setAttribute('role', 'group');
  filterBar.setAttribute('aria-label', 'Filter Issues Map rows');
  const setFilterBarVisible = (isVisible) => {
    filterBar.style.cssText = `display: ${isVisible ? 'flex' : 'none'}; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-bottom: 12px;`;
  };
  setFilterBarVisible(false);
  const filterKeyword = document.createElement('input');
  filterKeyword.type = 'search';
  filterKeyword.placeholder = 'Filter by keyword or #number';
  filterKeyword.setAttribute('aria-label', 'Filter by keyword or issue number');
  filterKeyword.className = 'form-control input-sm';
  filterKeyword.style.cssText = 'width: 220px; font-size: 12px;';
  const filterChecks = [
    ['noCountermeasure', 'No countermeasure', 'Failure Analyses without a linked Countermeasure'],
    ['unfinishedCountermeasure', 'Unfinished countermeasure', 'Countermeasure issues that are not closed as completed'],
    ['noPullRequest', 'No PR', 'Rows without a linked pull request'],
    ['ratingProblem', 'Rating problems', 'Severity, Occurrence, or Detection is missing or not a whole number from 1 to 10, or the Countermeasure RPN does not match its ratings'],
    ['notVerified', 'Not verified', 'Countermeasures whose Verification does not start with "Passed"'],
  ].map(([name, label, description]) => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.style.cssText = 'margin: 0 4px 0 0; vertical-align: middle;';
    const text = document.createElement('span');
    const checkLabel = document.createElement('label');
    checkLabel.title = description;
    checkLabel.style.cssText = 'font-size: 12px; font-weight: 400; cursor: pointer;';
    checkLabel.append(checkbox, text);
    return { name, label, checkbox, text, checkLabel };
  });
  const filterResult = document.createElement('span');
  filterResult.setAttribute('aria-live', 'polite');
  filterResult.style.cssText = 'color: var(--fgColor-muted, #656d76); font-size: 12px;';
  const filterLevel = document.createElement('select');
  filterLevel.setAttribute('aria-label', 'Filter by level');
  filterLevel.className = 'form-select select-sm';
  filterLevel.style.cssText = 'font-size: 12px;';
  const exportButton = document.createElement('button');
  exportButton.type = 'button';
  exportButton.textContent = 'Export CSV';
  exportButton.title = 'Save the displayed rows as a CSV file on this device';
  exportButton.className = 'btn btn-sm';
  exportButton.style.fontSize = '12px';
  filterBar.append(
    filterKeyword,
    filterLevel,
    ...filterChecks.map(({ checkLabel }) => checkLabel),
    filterResult,
    exportButton
  );

  const tableWrapper = document.createElement('div');
  tableWrapper.style.cssText = 'overflow-x: auto; border: 1px solid var(--borderColor-default, #d1d9e0); border-radius: 6px; background-color: var(--bgColor-default, #fff);';
  const table = document.createElement('table');
  table.style.cssText = 'border-collapse: collapse; width: 1800px; min-width: 1800px; table-layout: fixed; color: inherit; font: inherit;';
  const columnGroup = document.createElement('colgroup');
  for (let index = 0; index < 18; index += 1) {
    const column = document.createElement('col');
    column.style.width = '100px';
    columnGroup.appendChild(column);
  }
  table.appendChild(columnGroup);
  const header = document.createElement('thead');
  const groups = document.createElement('tr');
  const analysisNumberHeader = document.createElement('th');
  analysisNumberHeader.textContent = 'Failure Analysis Number';
  analysisNumberHeader.rowSpan = 2;
  const analysisHeader = document.createElement('th');
  analysisHeader.textContent = 'Failure Analysis';
  analysisHeader.colSpan = 10;
  const countermeasureNumberHeader = document.createElement('th');
  countermeasureNumberHeader.textContent = 'Countermeasure Number';
  countermeasureNumberHeader.rowSpan = 2;
  const countermeasureHeader = document.createElement('th');
  countermeasureHeader.textContent = 'Countermeasure';
  countermeasureHeader.colSpan = 5;
  const pullRequestHeader = document.createElement('th');
  pullRequestHeader.textContent = 'PR';
  pullRequestHeader.rowSpan = 2;
  groups.append(
    analysisNumberHeader,
    analysisHeader,
    countermeasureNumberHeader,
    countermeasureHeader,
    pullRequestHeader
  );

  const columns = document.createElement('tr');
  const columnNames = [
    'Failure Mode', 'Failure Cause', 'Failure Classification', 'Preventive Measure',
    'Detection Method', 'Effect', 'Severity', 'Occurrence', 'Detection', 'RPN',
    'Content', 'Effect(Effect)', 'Effect(Occurrence)', 'Effect(Detection)',
    'RPN',
  ];
  for (const name of columnNames) {
    const cell = document.createElement('th');
    cell.textContent = name;
    columns.appendChild(cell);
  }
  for (const row of [groups, columns]) {
    for (const cell of row.children) {
      cell.style.cssText += 'box-sizing: border-box; padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); background: var(--bgColor-muted, #f6f8fa); color: var(--fgColor-default, #1f2328); font-size: 9.33px; font-weight: 600; text-align: left; vertical-align: top; white-space: normal; overflow-wrap: anywhere;';
    }
  }
  header.append(groups, columns);
  const body = document.createElement('tbody');
  const initialRow = document.createElement('tr');
  const initialCell = document.createElement('td');
  initialCell.colSpan = 18;
  initialCell.textContent = 'Loading...';
  initialCell.style.cssText = 'padding: 16px; text-align: center; color: var(--fgColor-muted, #656d76);';
  initialRow.appendChild(initialCell);
  body.appendChild(initialRow);
  table.append(header, body);
  tableWrapper.appendChild(table);

  const appendCellText = (cell, value) => {
    const text = value === '' || value == null ? '' : String(value);
    const content = document.createElement('div');
    content.className = 'issue-map-cell-text';
    content.textContent = text;
    content.title = text;
    content.style.cssText = 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 8; overflow: hidden; white-space: normal; overflow-wrap: anywhere;';
    cell.appendChild(content);
  };

  let renderedRows = [];
  let pullRequestsUnavailable = false;
  const getVisibleRows = () => currentUtilities.filterIssueMapRows(
    renderedRows.map(({ issuePair }) => issuePair),
    {
      keyword: filterKeyword.value,
      level: filterLevel.value,
      checks: filterChecks.filter(({ checkbox }) => checkbox.checked && !checkbox.disabled).map(({ name }) => name),
    }
  );
  const applyFilters = () => {
    const visibleRows = new Set(getVisibleRows());
    exportButton.disabled = visibleRows.size === 0;
    filterResult.textContent = `Showing ${visibleRows.size} of ${renderedRows.length} rows`;
    if (visibleRows.size > 0) {
      body.replaceChildren(...renderedRows
        .filter(({ issuePair }) => visibleRows.has(issuePair)).map(({ row }) => row));
      return;
    }
    const noMatchRow = document.createElement('tr');
    const noMatchCell = document.createElement('td');
    noMatchCell.colSpan = 18;
    noMatchCell.textContent = 'No rows match the filters.';
    noMatchCell.style.cssText = 'padding: 16px; color: var(--fgColor-muted, #656d76);';
    noMatchRow.appendChild(noMatchCell);
    body.replaceChildren(noMatchRow);
  };
  filterKeyword.addEventListener('input', applyFilters);
  filterLevel.addEventListener('change', applyFilters);
  for (const { checkbox } of filterChecks) {
    checkbox.addEventListener('change', applyFilters);
  }

  exportButton.addEventListener('click', () => {
    const csv = currentUtilities.buildIssueMapCsv(
      getVisibleRows(),
      currentUtilities.buildFailureAnalysisLinks(renderedRows.map(({ issuePair }) => issuePair)),
      { pullRequestsUnavailable }
    );
    const download = document.createElement('a');
    download.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    download.download = `issue-map-${repoContext.owner}-${repoContext.repo}-${new Date().toISOString().slice(0, 10)}.csv`;
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 60000);
  });

  const createIssueLink = (issue, text) => {
    const issueLink = document.createElement('a');
    issueLink.href = issue.html_url;
    issueLink.target = '_blank';
    issueLink.rel = 'noopener noreferrer';
    issueLink.textContent = text;
    issueLink.title = `View ${issue.title} (#${issue.number})`;
    issueLink.setAttribute('aria-label', issueLink.title);
    issueLink.addEventListener('click', (event) => {
      event.preventDefault();
      openIssueDetailsDrawer(issue).catch((error) => {
        statusMessage.textContent = `Could not open issue details: ${error.message}`;
      });
    });
    return issueLink;
  };

  const appendNote = (cell, className, ...content) => {
    const note = document.createElement('div');
    note.className = className;
    note.append(...content);
    note.style.cssText = 'margin-top: 4px; color: var(--fgColor-muted, #656d76); overflow-wrap: anywhere;';
    cell.appendChild(note);
  };

  // Links to other Failure Analyses stay separate from the text written in the issue.
  const appendFailureAnalysisLinks = (cell, arrow, failureAnalyses) => {
    for (const { number, issue, hasCountermeasure } of failureAnalyses) {
      const content = [`${arrow} `, issue
        ? createIssueLink(issue, `#${number} ${issue.title}`)
        : `#${number} not found`];
      if (hasCountermeasure === false) {
        const missing = document.createElement('strong');
        missing.textContent = ' No countermeasure';
        missing.title = 'Neither this Failure Analysis nor any below it has a Countermeasure.';
        content.push(missing);
      }
      appendNote(cell, 'issue-map-analysis-link', ...content);
    }
  };

  const appendVerification = (cell, verification) => {
    if (!verification) {
      return;
    }
    const content = currentUtilities.splitTextByUrls(verification).map(({ text, isUrl }) => {
      if (!isUrl) {
        return text;
      }
      const link = document.createElement('a');
      link.href = text;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = text;
      return link;
    });
    appendNote(cell, 'issue-map-verification', 'Verification: ', ...content);
  };

  const renderEmptyState = async (utilities) => {
    setFilterBarVisible(false);
    warning.hidden = true;
    const row = document.createElement('tr');
    const appendNumberCell = () => {
      const numberCell = document.createElement('td');
      numberCell.style.cssText = 'padding: 16px; border: 1px solid var(--borderColor-default, #d1d9e0);';
      row.appendChild(numberCell);
    };
    const appendEmptyCategoryCell = (label, type, span) => {
      const cell = document.createElement('td');
      cell.colSpan = span;
      cell.style.cssText = 'padding: 16px; border: 1px solid var(--borderColor-default, #d1d9e0); vertical-align: top;';
      const message = document.createElement('p');
      message.textContent = label;
      message.style.cssText = 'margin: 0 0 12px;';
      const createButton = document.createElement('a');
      createButton.textContent = 'Create new';
      createButton.className = 'btn btn-sm';
      createButton.href = utilities.buildIssueCreateUrl({ ...repoContext, type });
      bindIssueCreateButton(createButton, type);
      createButton.style.cssText = 'margin-right: 8px; font-size: 9.33px;';
      const listButton = document.createElement('a');
      listButton.textContent = 'Link';
      listButton.className = 'btn btn-sm';
      listButton.href = utilities.buildIssueListUrl({ ...repoContext, type });
      listButton.style.fontSize = '9.33px';
      bindIssueLinkButton(listButton);
      cell.append(message, createButton, listButton);
      row.appendChild(cell);
    };
    appendNumberCell();
    appendEmptyCategoryCell('No failure analyses.', ISSUE_MAP_TYPES.FAILURE_ANALYSIS, 10);
    appendNumberCell();
    appendEmptyCategoryCell('No countermeasures.', ISSUE_MAP_TYPES.COUNTERMEASURE, 5);
    const pullRequestCell = document.createElement('td');
    pullRequestCell.style.cssText = 'padding: 16px; border: 1px solid var(--borderColor-default, #d1d9e0); vertical-align: top;';
    const createPullRequest = document.createElement('a');
    createPullRequest.textContent = 'Create new';
    createPullRequest.className = 'btn btn-sm';
    createPullRequest.href = buildPullRequestCreateUrl(repoContext);
    createPullRequest.target = '_blank';
    createPullRequest.rel = 'noopener noreferrer';
    const linkPullRequest = document.createElement('button');
    linkPullRequest.type = 'button';
    linkPullRequest.textContent = 'Link';
    linkPullRequest.className = 'btn btn-sm';
    linkPullRequest.style.marginLeft = '8px';
    bindPullRequestLinkButton(linkPullRequest);
    pullRequestCell.append(createPullRequest, linkPullRequest);
    row.appendChild(pullRequestCell);
    body.replaceChildren(row);
  };

  const showCreateActions = () => {
    createActions.replaceChildren();
    for (const [label, type] of [
      ['Create failure analysis', ISSUE_MAP_TYPES.FAILURE_ANALYSIS],
      ['Create countermeasure', ISSUE_MAP_TYPES.COUNTERMEASURE],
    ]) {
      const button = document.createElement('a');
      button.textContent = label;
      button.className = 'btn btn-primary btn-sm';
      button.href = buildIssueCreateUrl({ ...repoContext, type });
      bindIssueCreateButton(button, type);
      button.style.fontSize = '9.33px';
      createActions.appendChild(button);
    }
    const pullRequestButton = document.createElement('a');
    pullRequestButton.textContent = 'Create pull request';
    pullRequestButton.className = 'btn btn-primary btn-sm';
    pullRequestButton.href = buildPullRequestCreateUrl(repoContext);
    pullRequestButton.target = '_blank';
    pullRequestButton.rel = 'noopener noreferrer';
    pullRequestButton.style.fontSize = '9.33px';
    createActions.appendChild(pullRequestButton);
  };
  showCreateActions();

  const createEmptyCategoryCell = (type, message, utilities, relatedAnalysisIssue = null) => {
    const cell = document.createElement('td');
    cell.colSpan = type === ISSUE_MAP_TYPES.FAILURE_ANALYSIS ? 10 : 5;
    cell.style.cssText = 'padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); vertical-align: top;';
    const text = document.createElement('div');
    text.textContent = message;
    text.style.cssText = 'margin-bottom: 8px; color: var(--fgColor-muted, #656d76);';
    const createButton = document.createElement('a');
    createButton.textContent = 'Create new';
    createButton.className = 'btn btn-sm';
    createButton.href = utilities.buildIssueCreateUrl({ ...repoContext, type });
    bindIssueCreateButton(createButton, type, relatedAnalysisIssue);
    createButton.style.cssText = 'margin-right: 8px; font-size: 9.33px;';
    const listButton = document.createElement('a');
    listButton.textContent = 'Link';
    listButton.className = 'btn btn-sm';
    listButton.href = utilities.buildIssueListUrl({ ...repoContext, type });
    listButton.style.fontSize = '9.33px';
    bindIssueLinkButton(listButton, relatedAnalysisIssue);
    cell.append(text, createButton, listButton);
    return cell;
  };

  const renderIssues = (analysisIssues, countermeasureIssues, pullRequests, utilities) => {
    const rows = [];
    const issuePairs = utilities.buildIssueMapRows(
      analysisIssues,
      countermeasureIssues,
      pullRequests,
      repoContext
    );
    const analysisLinks = utilities.buildFailureAnalysisLinks(issuePairs);
    // Cell positions in a row; the Failure Analysis number is cell 0.
    const ANALYSIS_CAUSE_CELL = 2;
    const ANALYSIS_EFFECT_CELL = 6;
    warning.hidden = !pullRequests.some((pullRequest) => {
      const references = new Set(
        utilities.getPullRequestIssueNumbers(pullRequest.body, repoContext)
      );
      return countermeasureIssues
        .filter((issue) => references.has(issue.number)).length > 1;
    });

    for (const issuePair of issuePairs) {
      const { analysisIssue, countermeasureIssue, pullRequest } = issuePair;
      const row = document.createElement('tr');
      const createIssueNumberCell = (issue) => {
        const numberCell = document.createElement('td');
        numberCell.style.cssText = 'padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); vertical-align: top;';
        if (issue) {
          const issueReference = document.createElement('div');
          issueReference.appendChild(createIssueLink(issue, `#${issue.number}`));
          numberCell.appendChild(issueReference);
          const stateText = utilities.getIssueStateText(issue);
          if (stateText) {
            appendNote(numberCell, 'issue-map-state', stateText);
          }
          if (issue.parsed.level) {
            appendNote(numberCell, 'issue-map-level', `Level: ${issue.parsed.level}`);
          }
          appendVerification(numberCell, issue.parsed.verification);
        }
        return numberCell;
      };
      row.appendChild(createIssueNumberCell(analysisIssue));

      const analysis = analysisIssue?.parsed;
      const countermeasure = countermeasureIssue?.parsed;
      const analysisValues = analysis
        ? [analysis.failureMode, analysis.failureCause, analysis.failureCategory,
            analysis.prevention, analysis.detectionMethod, analysis.effect,
            analysis.severity, analysis.occurrence, analysis.detection,
            utilities.calculateRpn(analysis.severity, analysis.occurrence, analysis.detection)]
        : null;
      if (analysisValues) {
        for (const value of analysisValues) {
          const cell = document.createElement('td');
          cell.style.cssText = 'box-sizing: border-box; padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); background-color: var(--bgColor-default, #fff); color: var(--fgColor-default, #1f2328); font-size: 9.33px; vertical-align: top;';
          appendCellText(cell, value);
          row.appendChild(cell);
        }
        const { causes, effects } = analysisLinks.get(analysisIssue.number);
        appendFailureAnalysisLinks(row.children[ANALYSIS_CAUSE_CELL], '←', causes);
        appendFailureAnalysisLinks(row.children[ANALYSIS_EFFECT_CELL], '→', effects);
      } else {
        if (analysisIssue) {
          row.appendChild(createEmptyCategoryCell(
            ISSUE_MAP_TYPES.FAILURE_ANALYSIS,
            'No failure analysis is linked.',
            utilities
          ));
        } else {
          const emptyAnalysisCell = document.createElement('td');
          emptyAnalysisCell.colSpan = 10;
          emptyAnalysisCell.style.cssText = 'padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); color: var(--fgColor-muted, #656d76); vertical-align: top;';
          emptyAnalysisCell.textContent = 'No linked failure analysis.';
          row.appendChild(emptyAnalysisCell);
        }
      }

      row.appendChild(createIssueNumberCell(countermeasureIssue));
      const rpnCheck = countermeasure && utilities.checkCountermeasureRpn(countermeasure);
      const countermeasureValues = countermeasure
        ? [countermeasure.content,
            utilities.formatRatedText(countermeasure.effectImpact),
            utilities.formatRatedText(countermeasure.effectOccurrence),
            utilities.formatRatedText(countermeasure.effectDetection),
            countermeasure.rpn === '' && rpnCheck.calculated !== null
              ? `${rpnCheck.calculated} (calculated)`
              : countermeasure.rpn]
        : null;
      if (countermeasureValues) {
        for (const value of countermeasureValues) {
          const cell = document.createElement('td');
          cell.style.cssText = 'box-sizing: border-box; padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); background-color: var(--bgColor-default, #fff); color: var(--fgColor-default, #1f2328); font-size: 9.33px; vertical-align: top;';
          appendCellText(cell, value);
          row.appendChild(cell);
        }
        if (rpnCheck.isMismatch) {
          const rpnWarning = document.createElement('div');
          rpnWarning.textContent = `⚠ Calculated: ${rpnCheck.calculated}`;
          rpnWarning.title = 'The RPN in the issue does not match Effect(Effect) × Effect(Occurrence) × Effect(Detection).';
          rpnWarning.style.cssText = 'margin-top: 4px; color: var(--fgColor-attention, #9a6700); font-weight: 600;';
          row.lastElementChild.appendChild(rpnWarning);
        }
      } else {
        row.appendChild(createEmptyCategoryCell(
            ISSUE_MAP_TYPES.COUNTERMEASURE,
            'No countermeasures.',
            utilities,
            analysisIssue
        ));
      }
      const pullRequestCell = document.createElement('td');
      pullRequestCell.style.cssText = 'padding: 8px; border: 1px solid var(--borderColor-default, #d1d9e0); vertical-align: top;';
      if (pullRequest) {
        const pullRequestLink = document.createElement('a');
        pullRequestLink.href = pullRequest.html_url;
        pullRequestLink.target = '_blank';
        pullRequestLink.rel = 'noopener noreferrer';
        pullRequestLink.textContent = `#${pullRequest.number}`;
        pullRequestLink.title = `View ${pullRequest.title} (#${pullRequest.number})`;
        pullRequestLink.setAttribute('aria-label', pullRequestLink.title);
        pullRequestCell.appendChild(pullRequestLink);
        const stateText = utilities.getPullRequestStateText(pullRequest);
        if (stateText) {
          appendNote(pullRequestCell, 'issue-map-state', stateText);
        }
      } else {
        const createPullRequest = document.createElement('a');
        createPullRequest.textContent = 'Create new';
        createPullRequest.className = 'btn btn-sm';
        createPullRequest.href = buildPullRequestCreateUrl(repoContext);
        createPullRequest.target = '_blank';
        createPullRequest.rel = 'noopener noreferrer';
        createPullRequest.style.cssText = 'margin-right: 8px; font-size: 9.33px;';
        const linkPullRequest = document.createElement('button');
        linkPullRequest.type = 'button';
        linkPullRequest.textContent = 'Link';
        linkPullRequest.className = 'btn btn-sm';
        linkPullRequest.style.fontSize = '9.33px';
        bindPullRequestLinkButton(linkPullRequest, analysisIssue, countermeasureIssue);
        pullRequestCell.append(createPullRequest, linkPullRequest);
      }
      row.appendChild(pullRequestCell);
      rows.push({ issuePair, row });
    }
    renderedRows = rows;
    const counts = utilities.countIssueMapRowChecks(issuePairs);
    for (const { name, label, checkbox, text } of filterChecks) {
      // Without pull request data, every row would look as if it had no pull request.
      checkbox.disabled = name === 'noPullRequest' && pullRequestsUnavailable;
      text.textContent = `${label} (${checkbox.disabled ? 'unavailable' : counts[name]})`;
    }
    const selectedLevel = filterLevel.value;
    filterLevel.replaceChildren(
      new Option('All levels', ''),
      ...Object.entries(utilities.countIssueMapRowLevels(issuePairs))
        .map(([level, count]) => new Option(`${level === 'Not set' ? 'Level not set' : level} (${count})`, level))
    );
    filterLevel.value = selectedLevel;
    setFilterBarVisible(true);
    applyFilters();
  };

  let currentAnalysisIssues = [];
  let currentCountermeasureIssues = [];
  let currentPullRequests = [];
  let currentUtilities = null;
  let reloadRequested = false;
  const loadIssues = async () => {
    if (wrapper.loading) {
      reloadRequested = true;
      return;
    }
    wrapper.loading = true;
    let utilities;
    statusMessage.textContent = 'Loading...';
    try {
      utilities = await issueMapUtilities;
      showCreateActions();
      const [issueData, pullRequestsResult] = await Promise.all([
        fetchIssueMapData(repoContext),
        fetchRepositoryPullRequests(repoContext).then(
          (pullRequests) => ({ pullRequests }),
          (error) => ({ error })
        ),
      ]);
      const { analysisIssues: rawAnalysisIssues, countermeasureIssues: rawCountermeasureIssues } = issueData;
      const pullRequests = pullRequestsResult.pullRequests || [];
      const analysisIssues = rawAnalysisIssues.map((issue) => {
        const parsed = utilities.parseFailureAnalysis(issue.body || '');
        return {
          ...issue,
          parsed: { ...parsed, failureMode: parsed.failureMode || issue.title },
        };
      });
      const countermeasureIssues = rawCountermeasureIssues.map((issue) => {
        const parsed = utilities.parseCountermeasure(issue.body || '');
        return {
          ...issue,
          parsed: { ...parsed, content: parsed.content || issue.title },
        };
      });
      currentAnalysisIssues = analysisIssues;
      currentCountermeasureIssues = countermeasureIssues;
      currentPullRequests = pullRequests;
      pullRequestsUnavailable = Boolean(pullRequestsResult.error);
      currentUtilities = utilities;
      if (analysisIssues.length === 0 && countermeasureIssues.length === 0) {
        await renderEmptyState(utilities);
      } else {
        renderIssues(analysisIssues, countermeasureIssues, pullRequests, utilities);
      }
      statusMessage.textContent = pullRequestsResult.error
        ? `Could not refresh pull requests: ${pullRequestsResult.error.message}`
        : `${analysisIssues.length} failure analyses, ${countermeasureIssues.length} countermeasures, ${pullRequests.length} pull requests`;
    } catch (error) {
      statusMessage.textContent = `Could not load issues: ${error.message}`;
      setFilterBarVisible(false);
      const errorRow = document.createElement('tr');
      const errorCell = document.createElement('td');
      errorCell.colSpan = 18;
      errorCell.textContent = statusMessage.textContent;
      errorCell.style.cssText = 'padding: 16px; color: var(--fgColor-danger, #cf222e); text-align: center;';
      errorRow.appendChild(errorCell);
      body.replaceChildren(errorRow);
    } finally {
      wrapper.loading = false;
      wrapper.loaded = true;
      wrapper.lastLoadedAt = Date.now();
      if (reloadRequested) {
        reloadRequested = false;
        loadIssues();
      }
    }
  };
  wrapper.updatePullRequest = (pullRequest) => {
    if (!currentUtilities || !pullRequest || !Number.isInteger(pullRequest.number)) {
      return;
    }
    currentPullRequests = [
      ...currentPullRequests.filter((item) => item.number !== pullRequest.number),
      pullRequest,
    ];
    if (currentAnalysisIssues.length === 0 && currentCountermeasureIssues.length === 0) {
      renderEmptyState(currentUtilities);
    } else {
      renderIssues(
        currentAnalysisIssues,
        currentCountermeasureIssues,
        currentPullRequests,
        currentUtilities
      );
    }
    statusMessage.textContent = `${currentAnalysisIssues.length} failure analyses, ${currentCountermeasureIssues.length} countermeasures, ${currentPullRequests.length} pull requests`;
  };
  wrapper.updateIssue = (issue) => {
    if (!currentUtilities || !issue || !Number.isInteger(issue.number)) {
      loadIssues();
      return;
    }
    const hasLabel = (label) => issue.labels?.some(
      (issueLabel) => issueLabel.name?.toLowerCase() === label
    );
    if (wrapper.loading) {
      // The load in progress may finish with data fetched before this update.
      reloadRequested = true;
    }
    const replaceIssue = (issues, updatedIssue) => {
      if (!updatedIssue) {
        return issues.filter((item) => item.number !== issue.number);
      }
      return issues.some((item) => item.number === issue.number)
        ? issues.map((item) => (item.number === issue.number ? updatedIssue : item))
        : [...issues, updatedIssue];
    };
    let updatedAnalysisIssue = null;
    if (hasLabel(ISSUE_MAP_TYPES.FAILURE_ANALYSIS) || hasLabel('analysis_result')) {
      const parsed = currentUtilities.parseFailureAnalysis(issue.body || '');
      updatedAnalysisIssue = {
        ...issue,
        parsed: { ...parsed, failureMode: parsed.failureMode || issue.title },
      };
    }
    let updatedCountermeasureIssue = null;
    if (hasLabel(ISSUE_MAP_TYPES.COUNTERMEASURE)) {
      const parsed = currentUtilities.parseCountermeasure(issue.body || '');
      updatedCountermeasureIssue = {
        ...issue,
        parsed: { ...parsed, content: parsed.content || issue.title },
      };
    }
    const analysisIssues = replaceIssue(currentAnalysisIssues, updatedAnalysisIssue);
    const countermeasureIssues = replaceIssue(
      currentCountermeasureIssues,
      updatedCountermeasureIssue
    );
    currentAnalysisIssues = analysisIssues;
    currentCountermeasureIssues = countermeasureIssues;
    if (analysisIssues.length === 0 && countermeasureIssues.length === 0) {
      renderEmptyState(currentUtilities);
    } else {
      renderIssues(
        currentAnalysisIssues,
        currentCountermeasureIssues,
        currentPullRequests,
        currentUtilities
      );
    }
    statusMessage.textContent = `${currentAnalysisIssues.length} failure analyses, ${currentCountermeasureIssues.length} countermeasures, ${currentPullRequests.length} pull requests`;
  };
  wrapper.append(heading, warning, toolbar, filterBar, tableWrapper);
  wrapper.loadIssues = loadIssues;
  wrapper.loading = false;
  wrapper.loaded = false;
  wrapper.lastLoadedAt = 0;

  return wrapper;
}

function restoreRepositoryPage() {
  if (!issueMapPageState) {
    return;
  }

  issueMapPageState.page.remove();
  closeIssueCreateDrawer();
  for (const [element, wasHidden] of issueMapPageState.hiddenElements) {
    element.hidden = wasHidden;
  }
  issueMapPageState = null;
}

function showIssueMapPage() {
  const main = document.querySelector('main') || document.body;
  if (!main) {
    return;
  }

  if (
    issueMapPageState &&
    (issueMapPageState.main !== main || issueMapPageState.pathname !== window.location.pathname)
  ) {
    restoreRepositoryPage();
  }

  if (!issueMapPageState) {
    const page = createIssueMapPage();
    if (!page) {
      return;
    }
    issueMapPageState = {
      main,
      page,
      pathname: window.location.pathname,
      hiddenElements: new Map(),
    };
  }

  const nav = getRepoNavigation();
  const { page, hiddenElements } = issueMapPageState;
  if (!page.isConnected || page.parentElement !== main) {
    main.appendChild(page);
  }
  if (!page.loading && !page.loaded) {
    page.loadIssues();
  }

  for (const element of main.querySelectorAll('*')) {
    const isNavigation = nav && (element === nav || nav.contains(element) || element.contains(nav));
    if (isNavigation || element === page || page.contains(element) || element.contains(page)) {
      continue;
    }

    if (!hiddenElements.has(element)) {
      hiddenElements.set(element, element.hidden);
    }
    element.hidden = true;
  }
}

// Only one tab may look selected, so GitHub's own selection is set aside while the map is open.
function updateRepositoryTabSelection(nav, isIssueMapPage) {
  const saved = nav.querySelectorAll(`[${SAVED_CURRENT_ATTRIBUTE}]`);
  const current = nav.querySelectorAll(`a[aria-current]:not(#${ISSUE_MAP_MENU_ID})`);
  if (current.length) {
    saved.forEach((link) => link.removeAttribute(SAVED_CURRENT_ATTRIBUTE));
  }
  if (isIssueMapPage) {
    current.forEach((link) => {
      link.setAttribute(SAVED_CURRENT_ATTRIBUTE, link.getAttribute('aria-current'));
      link.removeAttribute('aria-current');
    });
  } else if (!current.length) {
    saved.forEach((link) => {
      link.setAttribute('aria-current', link.getAttribute(SAVED_CURRENT_ATTRIBUTE));
      link.removeAttribute(SAVED_CURRENT_ATTRIBUTE);
    });
  }
}

function syncIssueMapView() {
  const repoContext = getRepositoryContext();
  const nav = getRepoNavigation();
  if (!repoContext || !nav) {
    removeIssueMapTab();
    restoreRepositoryPage();
    return;
  }

  addIssueMapTab();

  const isIssueMapPage = window.location.hash === ISSUE_MAP_ROUTE_HASH;
  updateRepositoryTabSelection(nav, isIssueMapPage);
  const menu = document.getElementById(ISSUE_MAP_MENU_ID);
  if (menu) {
    menu.classList.toggle('selected', isIssueMapPage);
    menu.setAttribute('aria-selected', String(isIssueMapPage));
    if (isIssueMapPage) {
      menu.setAttribute('aria-current', 'page');
    } else {
      menu.removeAttribute('aria-current');
    }
  }

  if (isIssueMapPage) {
    showIssueMapPage();
  } else {
    restoreRepositoryPage();
  }
}

function refreshIssueMapWhenReturning() {
  const page = issueMapPageState?.page;
  if (window.location.hash !== ISSUE_MAP_ROUTE_HASH
    || document.visibilityState === 'hidden'
    || !page?.loaded
    || page.loading
    || Date.now() - page.lastLoadedAt < 5000) {
    return;
  }
  page.loadIssues();
}

function leaveIssueMapForRepositoryNavigation(event) {
  if (window.location.hash !== ISSUE_MAP_ROUTE_HASH || !(event.target instanceof Element)) {
    return;
  }

  const link = event.target.closest('a[href]');
  const nav = getRepoNavigation();
  if (!link || link.id === ISSUE_MAP_MENU_ID || !nav?.contains(link)) {
    return;
  }

  const url = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(window.history.state, '', url);
  syncIssueMapView();
}

function addIssueMapTab() {
  const repoContext = getRepositoryContext();
  if (!repoContext) {
    return;
  }

  const nav = getRepoNavigation();
  let button = document.getElementById(ISSUE_MAP_MENU_ID);
  if (!button) {
    button = document.createElement('a');
    button.id = ISSUE_MAP_MENU_ID;
    button.href = ISSUE_MAP_ROUTE_HASH;
    button.setAttribute('role', 'tab');
    button.addEventListener('click', (event) => {
      event.preventDefault();
      if (window.location.hash === ISSUE_MAP_ROUTE_HASH) {
        syncIssueMapView();
      } else {
        window.location.hash = ISSUE_MAP_ROUTE_HASH;
      }
    });
  }

  if (!nav) {
    removeIssueMapTab();
    return;
  }

  const placement = getIssueMapTabPlacement(nav);
  const { container, isList, item, insertAfter } = placement;
  const currentItem = button.closest(`[${ISSUE_MAP_MENU_ITEM_ATTRIBUTE}]`) || button;
  const isInPosition = currentItem.parentElement === container && (
    !item || (insertAfter ? item.nextElementSibling : item.previousElementSibling) === currentItem
  );
  if (isInPosition) {
    return;
  }

  removeIssueMapTab();
  const tabItem = isList ? createIssueMapTabListItem(button, placement) : button;
  if (!isList) {
    button.className = 'UnderlineNav-item';
    button.style.cssText = 'display: inline-flex; align-items: center; align-self: stretch;';
    button.innerHTML = `${ISSUE_MAP_MENU_SVG}<span>Issues Map</span>`;
  }
  container.insertBefore(tabItem, insertAfter ? item.nextElementSibling : item);
}

function initializeIssueMapView() {
  syncIssueMapView();
}

const observer = new MutationObserver(() => {
  syncIssueMapView();
});

observer.observe(document.body || document.documentElement, {
  childList: true,
  subtree: true,
});

window.addEventListener('hashchange', syncIssueMapView);
window.addEventListener('popstate', syncIssueMapView);
window.addEventListener('focus', refreshIssueMapWhenReturning);
document.addEventListener('visibilitychange', refreshIssueMapWhenReturning);
document.addEventListener('click', leaveIssueMapForRepositoryNavigation, true);
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'OPEN_ISSUE_CREATE_DRAWER') {
    return false;
  }

  openIssueCreateDrawer(message.issueType)
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: error.message }));
  return true;
});

initializeIssueMapView();
