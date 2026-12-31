import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';

const getRepositoryMessages = (page) => page.evaluate(
  () => window.__popupMessages.filter((message) => message.type !== 'CHECK_GITHUB_PAT')
);

Given('the popup is open on {string}', async function (url) {
  await this.openPopup(url);
});

When('I select {string} for Failure Analyses in the popup', async function (buttonName) {
  await this.page.getByRole('button', { name: buttonName, exact: true }).first().click();
});

Then('the popup requests the issue list of {string}', async function (repository) {
  const messages = await getRepositoryMessages(this.page);
  assert.deepEqual(
    messages.map(({ type, owner, repo }) => ({ type, repository: `${owner}/${repo}` })),
    [{ type: 'OPEN_ISSUE_LIST', repository }]
  );
});

Then('the popup sends no repository request', async function () {
  assert.deepEqual(await getRepositoryMessages(this.page), []);
});

Then('the popup message is {string}', async function (message) {
  assert.equal(await this.page.locator('#issue-create-status').textContent(), message);
});
