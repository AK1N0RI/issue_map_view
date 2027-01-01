import { After, Before, setDefaultTimeout, setWorldConstructor } from '@cucumber/cucumber';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');
const repositoryHtml = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Fixture repository</title></head>
  <body>
    <main>
      <nav aria-label="Repository" class="UnderlineNav-body">
        <a href="/octo-org/demo-repo">Code</a>
        <a href="/octo-org/demo-repo/issues">Issues</a>
        <a href="/octo-org/demo-repo/pulls">Pull requests</a>
      </nav>
      <section id="repository-content"><h1>Repository content</h1></section>
    </main>
  </body>
</html>`;
// GitHub's current markup: tabs are list items and links use the canonical letter case.
const tabHtml = (path, name, attributes = '') => `<li class="nav-item"><a class="nav-link" href="/octo-org/demo-repo${path}" ${attributes}>
          <span data-component="icon"></span><span data-component="text">${name}</span></a></li>`;
const listRepositoryHtml = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Fixture repository</title></head>
  <body>
    <nav aria-label="Repository">
      <ul role="list">
        <li role="presentation" aria-hidden="true"></li>
        ${tabHtml('', 'Code', 'aria-current="page"')}
        ${tabHtml('/issues', 'Issues')}
        ${tabHtml('/pulls', 'Pull requests')}
        ${tabHtml('/actions', 'Actions')}
      </ul>
    </nav>
    <main><section id="repository-content"><h1>Repository content</h1></section></main>
  </body>
</html>`;
const incompleteRepositoryHtml = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Repository settings</title></head>
  <body>
    <main>
      <nav aria-label="Repository" class="UnderlineNav-body">
        <a href="/octo-org/demo-repo">Code</a>
        <a href="/octo-org/demo-repo/issues">Issues</a>
        <a href="/octo-org/demo-repo/settings">Settings</a>
      </nav>
      <section id="repository-content"><h1>Repository settings</h1></section>
    </main>
  </body>
</html>`;

function createIssue(number, title, type, body) {
  return {
    number,
    title,
    body,
    labels: [{ name: type }],
    html_url: `https://github.com/octo-org/demo-repo/issues/${number}`,
  };
}

function defaultFixtures() {
  return {
    nextIssueNumber: 100,
    issueMapFetchCount: 0,
    pullRequestFetchCount: 0,
    analysisIssues: [],
    countermeasureIssues: [],
    pullRequests: [],
    projects: [],
    projectItems: [],
    issueUpdateMessages: [],
    holdIssueMapFetch: false,
    failProjectUpdate: false,
    failLinkingIssueNumber: null,
  };
}

const extensionPages = new Map([
  ['/src/popup.html', 'text/html; charset=utf-8'],
  ['/src/popup.js', 'text/javascript; charset=utf-8'],
  ['/src/pat-settings.js', 'text/javascript; charset=utf-8'],
  ['/src/lib/issue-map.js', 'text/javascript; charset=utf-8'],
]);

class IssueMapWorld {
  async startServer() {
    this.server = createServer(async (request, response) => {
      const requestPath = new URL(request.url, 'http://127.0.0.1').pathname;
      if (extensionPages.has(requestPath)) {
        try {
          const source = await readFile(path.join(projectRoot, requestPath));
          response.writeHead(200, { 'content-type': extensionPages.get(requestPath) });
          response.end(source);
        } catch (error) {
          response.writeHead(500);
          response.end(error.message);
        }
        return;
      }
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      if (requestPath.endsWith('/settings')) {
        response.end(incompleteRepositoryHtml);
      } else {
        response.end(this.useListNavigation ? listRepositoryHtml : repositoryHtml);
      }
    });
    await new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(0, '127.0.0.1', resolve);
    });
    const address = this.server.address();
    this.baseUrl = `http://127.0.0.1:${address.port}`;
  }

  async openIssueMap({ waitForLoad = true } = {}) {
    await this.page.addInitScript((initialFixtures) => {
      window.__issueMapTestState = structuredClone(initialFixtures);
    }, this.fixtures);
    await this.page.goto(`${this.baseUrl}${this.repositoryPath || '/octo-org/demo-repo'}`);
    await this.page.addScriptTag({ path: path.join(projectRoot, 'src/content.js') });
    await this.page.getByRole('tab', { name: 'Issues Map' }).click();
    await this.page.locator('#issue-map-view-table tbody tr').first().waitFor();
    if (waitForLoad) {
      await this.page.getByText(/\d+ failure analyses,/).waitFor();
    }
  }

  async openPopup(tabUrl) {
    await this.page.addInitScript((url) => {
      window.__popupMessages = [];
      const record = async (message) => {
        window.__popupMessages.push(message);
        return { ok: true, configured: false };
      };
      window.chrome = {
        runtime: { sendMessage: record, openOptionsPage: async () => {} },
        storage: { session: { set: async () => {}, remove: async () => {} } },
        tabs: {
          query: (_query, callback) => callback([{ id: 7, url }]),
          sendMessage: (_tabId, message) => record(message),
        },
      };
    }, tabUrl);
    await this.page.goto(`${this.baseUrl}/src/popup.html`);
  }

  async holdIssueMapFetch() {
    await this.page.evaluate(() => {
      window.__issueMapTestState.holdIssueMapFetch = true;
    });
  }

  async releaseIssueMapFetch() {
    await this.page.waitForFunction(() => window.__releaseIssueMapFetch);
    await this.page.evaluate(() => window.__releaseIssueMapFetch());
  }

  async openRepositoryPageWithoutPullRequestsNavigation() {
    await this.page.goto(`${this.baseUrl}/octo-org/demo-repo/settings#issue-map-view`);
    await this.page.addScriptTag({ path: path.join(projectRoot, 'src/content.js') });
  }

  async startPage() {
    this.fixtures = defaultFixtures();
    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext();
    this.page = await this.context.newPage();
    const baseUrl = this.baseUrl;
    await this.page.addInitScript(({ runtimeBaseUrl }) => {
      const messageListeners = [];
      const state = () => window.__issueMapTestState;
      window.chrome = {
        runtime: {
          getURL: (resource) => `${runtimeBaseUrl}/src/${resource}`,
          onMessage: {
            addListener: (listener) => messageListeners.push(listener),
          },
          sendMessage: async (message) => {
            if (message.type === 'FETCH_ISSUE_MAP_DATA') {
              state().issueMapFetchCount += 1;
              const response = structuredClone({
                ok: true,
                analysisIssues: state().analysisIssues,
                countermeasureIssues: state().countermeasureIssues,
              });
              if (state().holdIssueMapFetch) {
                state().holdIssueMapFetch = false;
                await new Promise((resolve) => {
                  window.__releaseIssueMapFetch = resolve;
                });
              }
              return response;
            }
            if (message.type === 'FETCH_REPOSITORY_PULL_REQUESTS') {
              state().pullRequestFetchCount += 1;
              return state().pullRequestsError
                ? { ok: false, error: state().pullRequestsError }
                : { ok: true, pullRequests: state().pullRequests };
            }
            if (message.type === 'FETCH_ISSUE_DETAILS') {
              const issue = [...state().analysisIssues, ...state().countermeasureIssues]
                .find((item) => item.number === message.issueNumber);
              if (!issue) {
                return { ok: false, error: 'Issue not found' };
              }
              return {
                ok: true,
                issue: { ...issue, assignees: [], milestone: null },
                labels: [...state().analysisIssues, ...state().countermeasureIssues]
                  .flatMap((item) => item.labels)
                  .filter((label, index, list) => (
                    list.findIndex((candidate) => candidate.name === label.name) === index
                  )),
                assignees: [],
                milestones: [],
                projects: structuredClone(state().projects),
                projectItems: structuredClone(state().projectItems),
                projectError: null,
                events: [],
              };
            }
            if (message.type === 'UPDATE_ISSUE_DETAILS') {
              state().lastIssueUpdateMessage = structuredClone(message);
              state().issueUpdateMessages.push(structuredClone(message));
              const issue = [...state().analysisIssues, ...state().countermeasureIssues]
                .find((item) => item.number === message.issueNumber);
              if (!issue) {
                return { ok: false, error: 'Issue not found' };
              }
              issue.title = message.title;
              issue.body = message.body;
              issue.labels = message.labels.map((name) => ({ name }));
              issue.assignees = message.assignees.map((login) => ({ login }));
              issue.milestone = message.milestone == null
                ? null
                : { number: message.milestone, title: `Milestone ${message.milestone}` };
              if (message.projectIds !== null && state().failProjectUpdate) {
                state().failProjectUpdate = false;
                return { ok: false, error: 'Projects v2 could not be updated' };
              }
              return {
                ok: true,
                issueUrl: issue.html_url,
                issue: structuredClone(issue),
              };
            }
            if (message.type === 'CREATE_GITHUB_ISSUE') {
              const issue = {
                number: state().nextIssueNumber++,
                title: message.title,
                body: message.body,
                labels: [{ name: message.issueType }],
                html_url: `https://github.com/${message.owner}/${message.repo}/issues/${state().nextIssueNumber - 1}`,
              };
              state()[message.issueType === 'failure_analysis' ? 'analysisIssues' : 'countermeasureIssues']
                .push(issue);
              return { ok: true, issueNumber: issue.number, issueUrl: issue.html_url };
            }
            if (message.type === 'LINK_PULL_REQUEST_ISSUES') {
              const pullRequest = state().pullRequests
                .find((item) => item.number === message.pullRequestNumber);
              if (!pullRequest) {
                return { ok: false, error: 'Pull request not found' };
              }
              const numbers = [
                ...message.failureAnalysisIssueNumbers.map((number) => ({
                  number,
                  issueType: 'failure analysis',
                })),
                ...message.countermeasureIssueNumbers.map((number) => ({
                  number,
                  issueType: 'countermeasure',
                })),
              ];
              const added = numbers.filter(({ number, issueType }) => {
                const typedReference = new RegExp(
                  `Related to ${issueType.replace(' ', '[ _-]+')} #${number}\\b`,
                  'i'
                );
                return !typedReference.test(pullRequest.body);
              });
              if (added.length > 0) {
                const guidance = pullRequest.body.includes('<!-- Issue Map relationship guidance')
                  ? ''
                  : '<!-- Issue Map relationship guidance\n'
                    + '"Related to failure analysis #<number>" links a Failure Analysis.\n'
                    + '"Related to countermeasure #<number>" links a Countermeasure.\n'
                    + 'Add one reference per line. This optional note can be removed.\n'
                    + '-->\n';
                pullRequest.body += `${pullRequest.body ? '\n\n' : ''}${guidance}${added
                  .map(({ number, issueType }) => `Related to ${issueType} #${number}`)
                  .join('\n')}`;
              }
              return {
                ok: true,
                pullRequestNumber: pullRequest.number,
                pullRequest: structuredClone(pullRequest),
                linkedFailureAnalysisIssueNumbers: message.failureAnalysisIssueNumbers,
                linkedCountermeasureIssueNumbers: message.countermeasureIssueNumbers,
              };
            }
            if (message.type === 'LINK_COUNTERMEASURE_ISSUES') {
              for (const number of message.countermeasureIssueNumbers) {
                if (number === state().failLinkingIssueNumber) {
                  return { ok: false, error: `Some links were saved. Failed on issue #${number}` };
                }
                const issue = state().countermeasureIssues.find((item) => item.number === number);
                if (issue && !issue.body.includes(`#${message.analysisIssueNumber}`)) {
                  issue.body += `\n\nRelated failure analysis: #${message.analysisIssueNumber}`;
                }
              }
              return {
                ok: true,
                analysisIssueNumber: message.analysisIssueNumber,
                linkedIssueNumbers: message.countermeasureIssueNumbers,
              };
            }
            return { ok: false, error: `Unsupported test message: ${message.type}` };
          },
        },
      };
    }, { runtimeBaseUrl: baseUrl });
  }

  setLinkedIssues({ analysisNumbers = [2], countermeasureNumber = 10, pullRequestNumber = 20 }) {
    this.fixtures.analysisIssues = analysisNumbers.map((number) => createIssue(
      number,
      `Failure Analysis ${number}`,
      'failure_analysis',
      `### failure analysis\n* Failure Mode: Failure mode ${number}\n* Severity: 8`
    ));
    this.fixtures.countermeasureIssues = [createIssue(
      countermeasureNumber,
      `Countermeasure ${countermeasureNumber}`,
      'countermeasure',
      `### countermeasure\n* Content: Countermeasure content\n* Effect(Effect): Improved reliability\n* RPN: 16\n* Related failure analysis: ${analysisNumbers.map((number) => `#${number}`).join(', ')}`
    )];
    this.fixtures.pullRequests = [{
      number: pullRequestNumber,
      title: `Pull request ${pullRequestNumber}`,
      body: `Related to ${[...analysisNumbers, countermeasureNumber].map((number) => `#${number}`).join('\nRelated to ')}`,
      html_url: `https://github.com/octo-org/demo-repo/pull/${pullRequestNumber}`,
    }];
  }

  setUnlinkedPullRequest(pullRequestNumber = 20) {
    this.fixtures.pullRequests = [{
      number: pullRequestNumber,
      title: `Pull request ${pullRequestNumber}`,
      body: '',
      html_url: `https://github.com/octo-org/demo-repo/pull/${pullRequestNumber}`,
    }];
  }
}

setDefaultTimeout(15000);
setWorldConstructor(IssueMapWorld);

Before(async function () {
  await this.startServer();
  await this.startPage();
});

After(async function () {
  await this.context?.close();
  await this.browser?.close();
  if (this.server) {
    await new Promise((resolve, reject) => {
      this.server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

export { createIssue };
