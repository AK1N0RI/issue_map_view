const ISSUE_TYPES = {
  FAILURE_ANALYSIS: 'failure_analysis',
  COUNTERMEASURE: 'countermeasure',
};

// First path segments that GitHub reserves for its own pages, so they are never repository owners.
const RESERVED_GITHUB_PATHS = new Set([
  'about', 'apps', 'collections', 'enterprises', 'explore', 'features', 'login', 'marketplace',
  'notifications', 'organizations', 'orgs', 'search', 'settings', 'sponsors', 'stars', 'topics',
  'trending', 'users',
]);

function parseRepositoryUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const [owner, repo] = url.pathname.split('/').filter(Boolean);
  if (url.hostname !== 'github.com' || !owner || !repo
    || RESERVED_GITHUB_PATHS.has(owner.toLowerCase())) {
    return null;
  }
  return { owner, repo };
}

function showStatus(message) {
  document.getElementById('issue-create-status').textContent = message;
}

function getCurrentRepoContext() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTab = tabs && tabs[0];
      const repository = parseRepositoryUrl(activeTab?.url || '');
      showStatus(repository ? '' : 'Open a GitHub repository page first.');
      resolve(repository && { ...repository, tabId: activeTab.id });
    });
  });
}

async function openIssueCreate(type) {
  const repoContext = await getCurrentRepoContext();
  if (!repoContext) {
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(repoContext.tabId, {
      type: 'OPEN_ISSUE_CREATE_DRAWER',
      issueType: type,
    });
    if (!response?.ok) {
      throw new Error(response?.error || 'Unknown error');
    }
  } catch (error) {
    showStatus(`Could not open the creation form: ${error.message}`);
  }
}

async function openIssueList(type) {
  const repoContext = await getCurrentRepoContext();
  if (!repoContext) {
    return;
  }

  chrome.runtime.sendMessage({
    type: 'OPEN_ISSUE_LIST',
    ...repoContext,
    issueType: type,
  });
}

document.getElementById('new-failure-analysis').addEventListener('click', () => {
  openIssueCreate(ISSUE_TYPES.FAILURE_ANALYSIS);
});

document.getElementById('new-countermeasure').addEventListener('click', () => {
  openIssueCreate(ISSUE_TYPES.COUNTERMEASURE);
});

document.getElementById('link-failure-analysis').addEventListener('click', () => {
  openIssueList(ISSUE_TYPES.FAILURE_ANALYSIS);
});

document.getElementById('link-countermeasure').addEventListener('click', () => {
  openIssueList(ISSUE_TYPES.COUNTERMEASURE);
});

document.getElementById('open-extension-settings').addEventListener('click', () => {
  chrome.runtime.openOptionsPage().catch((error) => {
    document.getElementById('pat-status').textContent =
      `Could not open extension settings: ${error.message}`;
  });
});
