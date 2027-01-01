import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createIssue } from '../support/world.js';

Given('the repository has Failure Analysis issue {int} and Countermeasure issue {int} linked to it', function (analysisNumber, countermeasureNumber) {
  this.setLinkedIssues({ analysisNumbers: [analysisNumber], countermeasureNumber });
});

Given('pull request {int} references issues {int} and {int}', function (pullRequestNumber, analysisNumber, countermeasureNumber) {
  this.setLinkedIssues({
    analysisNumbers: [analysisNumber],
    countermeasureNumber,
    pullRequestNumber,
  });
});

Given('the repository has Failure Analyses {int} and {int} and Countermeasure {int} linked to both', function (firstAnalysisNumber, secondAnalysisNumber, countermeasureNumber) {
  this.fixtures.analysisIssues = [firstAnalysisNumber, secondAnalysisNumber].map((number) => createIssue(
    number,
    `Failure Analysis ${number}`,
    'failure_analysis',
    `### failure analysis\n* Failure Mode: Failure mode ${number}\n* Severity: 8`
  ));
  this.fixtures.countermeasureIssues = [createIssue(
    countermeasureNumber,
    `Countermeasure ${countermeasureNumber}`,
    'countermeasure',
    `### countermeasure\n* Content: Countermeasure content\n* Effect(Effect): Improved reliability\n* RPN: 16\n* Related failure analysis: #${firstAnalysisNumber}, #${secondAnalysisNumber}`
  )];
});

Given('Failure Analysis issue {int} has a long Failure Mode', function (issueNumber) {
  const issue = this.fixtures.analysisIssues.find((item) => item.number === issueNumber);
  assert.ok(issue, `Failure Analysis issue #${issueNumber} is not in the fixture`);
  issue.body = `### failure analysis\n* Failure Mode: ${'A long failure mode sentence that wraps into many lines. '.repeat(12)}\n* Severity: 8`;
});

Given('pull request {int} references issues {int}, {int}, and {int}', function (pullRequestNumber, firstAnalysis, secondAnalysis, countermeasure) {
  this.fixtures.pullRequests = [{
    number: pullRequestNumber,
    title: `Pull request ${pullRequestNumber}`,
    body: `Related to failure analysis #${firstAnalysis}\nRelated to failure analysis #${secondAnalysis}\nRelated to countermeasure #${countermeasure}`,
    html_url: `https://github.com/octo-org/demo-repo/pull/${pullRequestNumber}`,
  }];
});

Given('the repository has Failure Analysis issue {int} and Countermeasures {int} and {int} linked to it', function (analysisNumber, firstCountermeasure, secondCountermeasure) {
  this.fixtures.analysisIssues = [createIssue(
    analysisNumber,
    `Failure Analysis ${analysisNumber}`,
    'failure_analysis',
    `### failure analysis\n* Failure Mode: Failure mode ${analysisNumber}\n* Severity: 8`
  )];
  this.fixtures.countermeasureIssues = [firstCountermeasure, secondCountermeasure].map((number) => (
    createIssue(
      number,
      `Countermeasure ${number}`,
      'countermeasure',
      `### countermeasure\n* Content: Countermeasure content ${number}\n* Related failure analysis: #${analysisNumber}`
    )
  ));
});

Given('pull request {int} references Failure Analysis {int} and Countermeasures {int} and {int}', function (pullRequestNumber, analysisNumber, firstCountermeasure, secondCountermeasure) {
  this.fixtures.pullRequests = [{
    number: pullRequestNumber,
    title: `Pull request ${pullRequestNumber}`,
    body: `Related to failure analysis #${analysisNumber}\nRelated to countermeasure #${firstCountermeasure}\nRelated to countermeasure #${secondCountermeasure}`,
    html_url: `https://github.com/octo-org/demo-repo/pull/${pullRequestNumber}`,
  }];
});

Given('the repository has no labeled issues or pull requests', function () {
  this.fixtures.analysisIssues = [];
  this.fixtures.countermeasureIssues = [];
  this.fixtures.pullRequests = [];
});

Given('the repository page does not have a Pull requests navigation tab', function () {
  this.fixtures.analysisIssues = [];
  this.fixtures.countermeasureIssues = [];
  this.fixtures.pullRequests = [];
});

Given('pull request {int} has no issue references', function (pullRequestNumber) {
  this.setUnlinkedPullRequest(pullRequestNumber);
});

Given('GitHub renders the repository navigation as a list', function () {
  this.useListNavigation = true;
});

Given('the repository URL is {string}', function (repositoryPath) {
  this.repositoryPath = repositoryPath;
});

const LONG_EFFECT = `${'The motor stops before smoke occurs. '.repeat(12)}The severity is expected to decrease from 9 to 5.`;

Given('Countermeasure issue {int} describes a severity change from 9 to 5 after a long text', function (issueNumber) {
  const issue = this.fixtures.countermeasureIssues.find(({ number }) => number === issueNumber);
  issue.body = issue.body.replace('Improved reliability', LONG_EFFECT);
});

When('I open the Issues Map', async function () {
  await this.openIssueMap();
});

When('the content script is loaded there with the Issues Map route active', async function () {
  await this.openRepositoryPageWithoutPullRequestsNavigation();
});

When('I go back to the repository page', async function () {
  await this.page.goBack();
});

When('I edit Failure Analysis issue {int} from its number link', async function (issueNumber) {
  await this.page.locator(`a[aria-label*="(#${issueNumber})"]`).click();
  const drawer = this.page.getByRole('dialog', { name: `Issue #${issueNumber} details` });
  await drawer.getByRole('textbox', { name: 'Issue title' }).fill('Updated analysis title');
  await drawer.getByRole('textbox', { name: 'Issue body' }).fill(
    '### failure analysis\n* Failure Mode: Updated failure mode\n* Severity: 8'
  );
  const fetchCountsBeforeSave = await this.page.evaluate(() => ({
    issueMap: window.__issueMapTestState.issueMapFetchCount,
    pullRequests: window.__issueMapTestState.pullRequestFetchCount,
  }));
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await drawer.getByText('Changes saved. Issue Map updated.').waitFor();
  const fetchCountsAfterSave = await this.page.evaluate(() => ({
    issueMap: window.__issueMapTestState.issueMapFetchCount,
    pullRequests: window.__issueMapTestState.pullRequestFetchCount,
    projectIds: window.__issueMapTestState.lastIssueUpdateMessage.projectIds,
  }));
  assert.deepEqual(fetchCountsAfterSave, {
    ...fetchCountsBeforeSave,
    projectIds: null,
  });
});

When('I create a Countermeasure titled {string}', async function (title) {
  await this.page.getByRole('link', { name: 'Create countermeasure', exact: true }).click();
  const drawer = this.page.getByRole('dialog', { name: 'Create a countermeasure' });
  await drawer.getByRole('textbox', { name: 'Issue title' }).fill(title);
  await drawer.getByRole('button', { name: 'Create issue' }).click();
  await drawer.getByText('Issue created.').waitFor();
});

When('I link the pull request in the map to the displayed issues', async function () {
  await this.page.getByRole('button', { name: 'Link', exact: true }).last().click();
  const drawer = this.page.getByRole('dialog', { name: 'Link a pull request to issues' });
  await drawer.getByLabel('Pull request').selectOption('20');
  const fetchCountsBeforeSave = await this.page.evaluate(() => ({
    issueMap: window.__issueMapTestState.issueMapFetchCount,
    pullRequests: window.__issueMapTestState.pullRequestFetchCount,
  }));
  await drawer.getByRole('button', { name: 'Save issue links' }).click();
  await drawer.getByText(/Linked pull request #20/).waitFor();
  const fetchCountsAfterSave = await this.page.evaluate(() => ({
    issueMap: window.__issueMapTestState.issueMapFetchCount,
    pullRequests: window.__issueMapTestState.pullRequestFetchCount,
  }));
  assert.deepEqual(fetchCountsAfterSave, fetchCountsBeforeSave);
  assert.equal(
    await this.page.locator('#issue-map-view-table a[href*="/pull/20"]').count(),
    1,
    'The map should show the linked PR immediately without fetching the map again'
  );
  const updatedBody = await this.page.evaluate(
    () => window.__issueMapTestState.pullRequests[0].body
  );
  assert.match(updatedBody, /Related to failure analysis #2/);
  assert.match(updatedBody, /Related to countermeasure #10/);
  assert.match(updatedBody, /<!-- Issue Map relationship guidance/);
  assert.match(updatedBody, /Related to countermeasure #<number>/);
});

Then('the Failure Analysis, Countermeasure, and pull request are shown in one row', async function () {
  const row = this.page.locator('#issue-map-view-table tbody tr').filter({ hasText: '#20' });
  await row.waitFor();
  assert.match(await row.innerText(), /Failure mode 2/);
  assert.match(await row.innerText(), /Countermeasure content/);
  assert.equal(await row.getByRole('link', { name: /#20/ }).count(), 1);
});

Then('the one-to-one relationship warning is displayed', async function () {
  await this.page.getByRole('note').getByText(/Countermeasures and PRs are expected to have a 1:1 relationship/).waitFor();
});

Then('the long cell is 100 pixels wide, clamped to 8 lines, and has the full-text tooltip', async function () {
  const fullText = `${'A long failure mode sentence that wraps into many lines. '.repeat(12)}`.trimEnd();
  const text = this.page.locator('.issue-map-cell-text').filter({ hasText: fullText }).first();
  await text.waitFor();
  assert.equal(await text.getAttribute('title'), fullText);
  assert.equal(await text.evaluate((element) => getComputedStyle(element).webkitLineClamp), '8');
  assert.equal(await text.evaluate((element) => Math.round(element.parentElement.getBoundingClientRect().width)), 100);
  assert.equal(await text.evaluate((element) => element.scrollHeight > element.clientHeight), true);
});

Then('the Effect cell starts with the rating 5 and keeps the full text in the tooltip', async function () {
  const text = this.page.locator('.issue-map-cell-text').filter({ hasText: LONG_EFFECT });
  await text.waitFor();
  assert.equal(await text.getAttribute('title'), `5 (${LONG_EFFECT})`);
  assert.equal(await text.textContent(), `5 (${LONG_EFFECT})`);
});

Then('the one-to-one relationship warning is hidden', async function () {
  assert.equal(await this.page.getByRole('note').count(), 0);
});

Then('the repository content is visible and the Issues Map is closed', async function () {
  await this.page.locator('#repository-content').waitFor({ state: 'visible' });
  assert.equal(await this.page.locator('#issue-map-view-table').count(), 0);
});

Then('the repository navigation tabs are {string}', async function (names) {
  // Wait for a mutation-triggered update before checking that the tab is not duplicated.
  await this.page.evaluate(() => document.body.appendChild(document.createElement('div')));
  const texts = await this.page.locator('nav a').allTextContents();
  assert.deepEqual(texts.map((text) => text.trim()), names.split(', '));
});

Then('only the {string} tab is selected', async function (name) {
  const selected = await this.page.locator('nav a[aria-current]').allTextContents();
  assert.deepEqual(selected.map((text) => text.trim()), [name]);
});

Then('the Issues Map tab is styled like the other tabs', async function () {
  const tab = this.page.getByRole('tab', { name: 'Issues Map' });
  assert.equal(await tab.evaluate((link) => link.classList.contains('nav-link')), true);
  assert.equal(await tab.evaluate((link) => link.parentElement.className), 'nav-item');
});

Then('the Issues Map tab and view are not displayed', async function () {
  assert.equal(await this.page.getByRole('tab', { name: 'Issues Map' }).count(), 0);
  assert.equal(await this.page.locator('#issue-map-view-table').count(), 0);
});

Then('removed Countermeasure fields are not displayed', async function () {
  const table = this.page.locator('#issue-map-view-table');
  for (const label of ['Status', 'Owner', 'Deadline']) {
    assert.equal(await table.getByRole('columnheader', { name: label, exact: true }).count(), 0);
  }
});

Then('pull request {int} is shown once for Failure Analysis {int} and once for Failure Analysis {int}', async function (pullRequestNumber, firstAnalysis, secondAnalysis) {
  const rows = this.page.locator('#issue-map-view-table tbody tr').filter({ hasText: `#${pullRequestNumber}` });
  assert.equal(await rows.count(), 2);
  const rowText = await rows.allInnerTexts();
  assert.equal(rowText.filter((text) => text.includes(`Failure mode ${firstAnalysis}`)).length, 1);
  assert.equal(rowText.filter((text) => text.includes(`Failure mode ${secondAnalysis}`)).length, 1);
});

Then('the creation succeeds and the new Countermeasure appears in the map', async function () {
  await this.page.getByRole('link', { name: /#100/ }).waitFor();
  const createdTitle = await this.page.evaluate(
    () => window.__issueMapTestState.countermeasureIssues[0].title
  );
  assert.equal(createdTitle, 'Replace the bearing');
});

Then('the changed issue content appears in the map', async function () {
  await this.page.locator('#issue-map-view-table tbody tr')
    .filter({ hasText: 'Updated failure mode' })
    .waitFor();
  await this.page.locator('#issue-map-view-table a[aria-label*="Updated analysis title"]')
    .waitFor();
});

Then('pull request {int} is shown in the linked issue row', async function (pullRequestNumber) {
  await this.page.locator('#issue-map-view-table tbody tr')
    .filter({ hasText: `#${pullRequestNumber}` })
    .waitFor();
});

Given('the repository has a project {string}', function (title) {
  this.fixtures.projects = [{ id: title, title, closed: false }];
});

Given('the next Projects v2 update fails', function () {
  this.fixtures.failProjectUpdate = true;
});

Given('the repository has Failure Analysis issue {int} and unlinked Countermeasures {int} and {int}', function (analysisNumber, firstCountermeasure, secondCountermeasure) {
  this.setLinkedIssues({ analysisNumbers: [analysisNumber] });
  this.fixtures.pullRequests = [];
  this.fixtures.countermeasureIssues = [firstCountermeasure, secondCountermeasure].map((number) => (
    createIssue(
      number,
      `Countermeasure ${number}`,
      'countermeasure',
      `### countermeasure\n* Content: Countermeasure content ${number}`
    )
  ));
});

Given('linking Countermeasure {int} fails', function (issueNumber) {
  this.fixtures.failLinkingIssueNumber = issueNumber;
});

When('I open the Issues Map while the issue list is still being retrieved', async function () {
  this.fixtures.holdIssueMapFetch = true;
  await this.openIssueMap({ waitForLoad: false });
});

When('the next issue list retrieval is slow', async function () {
  await this.holdIssueMapFetch();
});

When('the issue list retrieval finishes', async function () {
  await this.releaseIssueMapFetch();
});

When('I open issue {int} from its number link', async function (issueNumber) {
  await this.page.locator(`a[aria-label*="(#${issueNumber})"]`).first().click();
  await this.page.getByRole('button', { name: 'Save changes' }).waitFor();
});

When('I change the issue title to {string}', async function (title) {
  await this.page.getByRole('textbox', { name: 'Issue title' }).fill(title);
});

async function selectProjectsAndSave(page, projectIds, expectedStatus) {
  const drawer = page.getByRole('dialog');
  if (projectIds) {
    await drawer.getByRole('listbox', { name: 'Projects v2' }).selectOption(projectIds);
  }
  await drawer.getByRole('button', { name: 'Save changes' }).click();
  await drawer.getByText(expectedStatus).waitFor();
}

When('I select the project {string} and save', async function (title) {
  await selectProjectsAndSave(this.page, [title], 'Changes saved.');
});

When('I select the project {string} and the save fails', async function (title) {
  await selectProjectsAndSave(this.page, [title], 'Could not save changes:');
});

When('I save without changing the projects', async function () {
  await selectProjectsAndSave(this.page, null, 'Changes saved.');
});

When('I clear the projects and save', async function () {
  await selectProjectsAndSave(this.page, [], 'Changes saved.');
});

When('I link Countermeasures {int} and {int} to Failure Analysis {int}', async function (firstCountermeasure, secondCountermeasure, analysisNumber) {
  await this.page.locator('#issue-map-view-table tbody').getByRole('link', { name: 'Link', exact: true }).first().click();
  const drawer = this.page.getByRole('dialog', { name: 'Link countermeasures to a failure analysis' });
  await drawer.getByLabel('Failure Analysis to link').selectOption(String(analysisNumber));
  for (const number of [firstCountermeasure, secondCountermeasure]) {
    await drawer.locator(`input[name="countermeasureIssue"][value="${number}"]`).check();
  }
  await drawer.getByRole('button', { name: 'Link selected countermeasures' }).click();
});

Then('the first header row is {string}', async function (expected) {
  const headings = await this.page.locator('#issue-map-view-table thead tr').first()
    .locator('th').allTextContents();
  assert.equal(headings.join(', '), expected);
});

Then('the number columns are 100 pixels wide', async function () {
  const widths = await this.page.locator('#issue-map-view-table thead tr').first().locator('th')
    .evaluateAll((cells) => [cells[0], cells[2]]
      .map((cell) => Math.round(cell.getBoundingClientRect().width)));
  assert.deepEqual(widths, [100, 100]);
});

Then('the drawer shows these field headings:', async function (table) {
  for (const { heading, 'accessible name': accessibleName } of table.hashes()) {
    const select = this.page.locator(`select[aria-label="${accessibleName}"]`);
    assert.equal(await select.isVisible(), true, `${accessibleName} is not visible`);
    const label = this.page.getByRole('dialog').locator('label').filter({ has: select });
    assert.equal(await label.count(), 1, `${heading} has no visible heading`);
    assert.equal(await label.isVisible(), true);
    assert.equal(await label.evaluate((element) => element.firstChild.textContent), heading);
  }
});

Then('the project IDs sent on each save are:', async function (expected) {
  const projectIds = await this.page.evaluate(
    () => window.__issueMapTestState.issueUpdateMessages.map((message) => message.projectIds)
  );
  assert.deepEqual(projectIds, JSON.parse(expected));
});

Then('the map has finished loading', async function () {
  await this.page.waitForFunction(() => {
    const map = document.getElementById('issue-map-view-table');
    return map.loaded && !map.loading;
  });
});

Then('the map shows an issue titled {string}', async function (title) {
  await this.page.locator(`#issue-map-view-table a[aria-label*="${title}"]`).first().waitFor();
});

Then('the drawer still shows {string}', async function (message) {
  await this.page.getByText(/\d+ failure analyses,/).waitFor();
  assert.equal(await this.page.getByRole('dialog').getByText(message, { exact: true }).isVisible(), true);
});

Then('Countermeasure {int} is shown in the row of Failure Analysis {int}', async function (countermeasureNumber, analysisNumber) {
  await this.page.locator('#issue-map-view-table tbody tr')
    .filter({ has: this.page.locator(`a[aria-label*="(#${analysisNumber})"]`) })
    .filter({ has: this.page.locator(`a[aria-label*="(#${countermeasureNumber})"]`) })
    .waitFor();
});

Then('no drawer is open and the page can scroll', async function () {
  assert.equal(await this.page.getByRole('dialog').count(), 0);
  assert.equal(await this.page.evaluate(() => document.body.style.overflow), '');
});

Then(/^the (Failure Analysis|Countermeasure) numbers are listed as "([^"]*)"$/, async function (issueType, expected) {
  const cellSelector = issueType === 'Countermeasure' ? 'td:nth-child(12)' : 'td:first-child';
  const numbers = await this.page.locator(`#issue-map-view-table tbody tr > ${cellSelector}`)
    .evaluateAll((cells) => cells.map((cell) => cell.querySelector('a')?.textContent ?? ''));
  assert.equal(numbers.join(', '), expected);
});

Given('the repository has rows to review before a design review', function () {
  const analysis = (number, severity) => createIssue(number, `Failure Analysis ${number}`, 'failure_analysis',
    `### failure analysis\n* Failure Mode: Failure mode ${number}\n* Severity: ${severity}\n* Occurrence: 6\n* Detection: 3`);
  const countermeasure = (number, analysisNumber, rpn) => createIssue(number, `Countermeasure ${number}`, 'countermeasure',
    `### countermeasure\n* Content: Content ${number}\n* Effect(Effect): 5\n* Effect(Occurrence): 2\n* Effect(Detection): 2\n* RPN: ${rpn}\n\nRelated failure analysis: #${analysisNumber}`);
  this.fixtures.analysisIssues = [analysis(2, 8), analysis(3, 8), analysis(4, '')];
  this.fixtures.countermeasureIssues = [
    { ...countermeasure(10, 2, 60), state: 'open' },
    { ...countermeasure(11, 3, 20), state: 'closed', state_reason: 'completed' },
  ];
  this.fixtures.pullRequests = [];
});

Then('the RPN cells of Failure Analysis {int} are {string} and {string}', async function (number, before, after) {
  const row = this.page.locator('#issue-map-view-table tbody tr')
    .filter({ has: this.page.getByRole('link', { name: `(#${number})` }) });
  await row.waitFor();
  assert.deepEqual(await row.locator('td').evaluateAll((cells) => [cells[10], cells[16]]
    .map((cell) => cell.textContent)), [before, after]);
});

Then('the filters show {string}', async function (expected) {
  const labels = this.page.getByRole('group', { name: 'Filter Issues Map rows' }).locator('label');
  await labels.first().waitFor();
  assert.equal((await labels.allTextContents()).join(', '), expected);
});

When('I filter by {string}', async function (label) {
  await this.page.getByRole('checkbox', { name: label }).check();
});

When('I enter the filter keyword {string}', async function (keyword) {
  await this.page.getByRole('searchbox', { name: 'Filter by keyword or issue number' }).fill(keyword);
});

Then('the filter result is {string}', async function (expected) {
  await this.page.getByText(expected, { exact: true }).waitFor();
});

Then('the map body shows {string}', async function (expected) {
  assert.equal(await this.page.locator('#issue-map-view-table tbody').textContent(), expected);
});

Given('listing pull requests fails', function () {
  this.fixtures.pullRequestsError = 'Service unavailable';
});

Then('the {string} filter is disabled', async function (label) {
  assert.equal(await this.page.getByRole('checkbox', { name: label }).isDisabled(), true);
});

When('I open the Issues Map without waiting for the summary', async function () {
  await this.openIssueMap({ waitForLoad: false });
});

Given('the repository has no issues in the loaded map', function () {
  this.fixtures.analysisIssues = [];
  this.fixtures.countermeasureIssues = [];
  this.fixtures.pullRequests = [{ number: 20, title: 'Add fuse', body: '', state: 'open', html_url: 'https://github.com/octo-org/demo-repo/pull/20' }];
});

When('a pull request is linked from the empty map', async function () {
  await this.page.evaluate(() => {
    const map = [...document.querySelectorAll('*')].find((element) => element.updatePullRequest);
    map.updatePullRequest(window.__issueMapTestState.pullRequests[0]);
  });
});

Then('the map filters are hidden', async function () {
  assert.equal(await this.page.getByRole('group', { name: 'Filter Issues Map rows' }).count(), 0);
  assert.equal(await this.page.getByText('No rows match the filters.').count(), 0);
});

Given('the repository has Failure Analyses for the product, hardware, and software', function () {
  const analysis = (number, level, cause) => ({
    ...createIssue(number, `昇降台の故障 ${number}`, 'failure_analysis',
      `### failure analysis\n* Level: ${level}\n* Failure Mode: 故障モード ${number}\n* Failure Cause: 原因 ${number}\n* Effect: 影響 ${number}\n* Severity: 9\n* Occurrence: 3\n* Detection: 2${cause ? `\n\nCauses failure analysis: ${cause}` : ''}`),
    state: 'open',
    created_at: '2026-12-01T00:00:00Z',
  });
  this.fixtures.analysisIssues = [
    analysis(1, 'Product'), analysis(2, '製品'), analysis(3, 'hw', '#1'),
    analysis(4, 'HW', '#2'), analysis(5, 'SW (モーター制御)', '#1, #99'), analysis(6, 'SW', '#4'),
  ];
  this.fixtures.countermeasureIssues = [
    {
      ...createIssue(8, '対策 8', 'countermeasure', '### countermeasure\n* Content: =割り込みに移す\n* Verification: Passed (TEST-044, 2027-02-10, https://example.com/TEST-044)\n\nRelated failure analysis: #5'),
      state: 'closed', state_reason: 'not_planned',
    },
    {
      ...createIssue(9, '対策 9', 'countermeasure', '### countermeasure\n* Content: 順序を直す\n* Verification: Failed (TEST-045)\n\nRelated failure analysis: #6'),
      state: 'closed', state_reason: 'completed',
    },
  ];
  this.fixtures.pullRequests = [{
    number: 21, title: '制御を直す', body: 'Related to countermeasure #8', state: 'closed',
    merged_at: '2026-12-20T00:00:00Z', html_url: 'https://github.com/octo-org/demo-repo/pull/21',
  }];
});

Then(/^the (Failure Analysis number|Failure Cause|Effect|Countermeasure number|PR) cell of row (\d+) shows "([^"]*)"$/, async function (name, number, expected) {
  const column = { 'Failure Analysis number': 1, 'Failure Cause': 3, Effect: 7, 'Countermeasure number': 12, PR: 18 }[name];
  const cell = this.page.locator(`#issue-map-view-table tbody tr:nth-child(${number}) > td:nth-child(${column})`);
  await cell.waitFor();
  const parts = await cell.evaluate((element) => [...element.children].map((child) => child.textContent));
  assert.equal(parts.join(' | '), expected);
});

When('I follow the link {string} in the Effect of row {int}', async function (text, number) {
  await this.page.locator(`#issue-map-view-table tbody tr:nth-child(${number}) > td:nth-child(7)`)
    .getByText(text, { exact: true }).click();
  await this.page.getByRole('button', { name: 'Save changes' }).waitFor();
});

Then('the open issue title is {string}', async function (expected) {
  assert.equal(await this.page.getByRole('textbox', { name: 'Issue title' }).inputValue(), expected);
});

When('I select the level {string}', async function (level) {
  await this.page.getByRole('combobox', { name: 'Filter by level' }).selectOption({ label: level });
});

Then('the verification record links to {string}', async function (url) {
  const link = this.page.locator(`#issue-map-view-table a[href="${url}"]`);
  assert.equal(await link.getAttribute('target'), '_blank');
  assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
});

Then('exporting saves {int} row(s) containing {string}', async function (count, expected) {
  const [download] = await Promise.all([
    this.page.waitForEvent('download'),
    this.page.getByRole('button', { name: 'Export CSV' }).click(),
  ]);
  assert.match(download.suggestedFilename(), /^issue-map-octo-org-demo-repo-\d{4}-\d{2}-\d{2}\.csv$/);
  const content = await readFile(await download.path(), 'utf8');
  assert.equal(content.charCodeAt(0), 0xfeff);
  assert.equal(content.trimEnd().split('\r\n').length, count + 1);
  assert.ok(content.includes(expected), content);
});

Then('the map cannot be exported', async function () {
  assert.equal(await this.page.getByRole('button', { name: 'Export CSV' }).isDisabled(), true);
});
