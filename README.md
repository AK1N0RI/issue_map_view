# Issue Map View

[![CI status](https://github.com/AK1N0RI/issue_map_view/actions/workflows/ci.yml/badge.svg)](https://github.com/AK1N0RI/issue_map_view/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/AK1N0RI/issue_map_view?display_name=tag)](https://github.com/AK1N0RI/issue_map_view/releases/latest)

**Find the FMEA countermeasures that are not finished yet, without leaving GitHub.** Issue Map View is a free Chrome extension for embedded and hardware teams that track failures in GitHub issues. It adds an **Issues Map** tab to your repository and shows each failure, its countermeasures, and the pull requests that implement them in one FMEA table.

**[Add to Chrome from the Chrome Web Store](https://chromewebstore.google.com/detail/issue-map-view/midmcldedbjafodgepckekebgceohdei)** · [Privacy policy](./PRIVACY.md) · [Report a problem](https://github.com/AK1N0RI/issue_map_view/issues)

![A failure, its ratings, its countermeasure, the test result, and the merged pull request shown in one Issues Map row](./img/issues_map.png)

*The images show the latest release with sample data. The store version can be older until its review is complete.*

## What you can do

- **Find open work before a review.** Filter to failures with no countermeasure or pull request, and to countermeasures that are unfinished or have no passed verification.
- **Trace a failure to its fix.** Each row links the failure, its countermeasures, and the related pull requests, with their GitHub states.
- **Follow a product failure to its HW and SW causes.** Give each failure a level and link it to the higher-level failure it causes.
- **Check the ratings.** RPN is calculated from Severity, Occurrence, and Detection. A countermeasure RPN that does not match its ratings is flagged.
- **Edit in place.** Create, edit, and link issues from the table. New pull requests open on GitHub's own page.
- **Share the table.** Export the displayed rows to a CSV file that opens in Excel.

![Issues Map filtered to the failures that have no countermeasure](./img/image_map2.png)

## Get started

1. **Install** the extension from the [Chrome Web Store](https://chromewebstore.google.com/detail/issue-map-view/midmcldedbjafodgepckekebgceohdei), then reload any GitHub page that was already open.
2. **Create two labels** in your repository: `failure_analysis` and `countermeasure`.
3. **Add a GitHub token.** [Create a fine-grained personal access token](https://github.com/settings/personal-access-tokens/new) limited to your repository, with the permissions [listed below](#token-permissions). Click the extension icon, enter the token, and select **Save token**.
4. **Open the Issues Map tab** in your repository and select **Create new** to add your first failure.

### Example

A Failure Analysis issue, for example `#1`, labeled `failure_analysis`:

```markdown
### failure analysis
* Level: SW (motor control)
* Failure Mode: Stop command is issued too late
* Failure Cause: Communication task delays the overcurrent check
* Failure Classification: Timing
* Preventive Measure: Task priority review
* Detection Method: Overload test
* Effect: Motor keeps running under load
* Severity: 10
* Occurrence: 4
* Detection: 6
```

A Countermeasure issue, for example `#2`, labeled `countermeasure`:

```markdown
### countermeasure
* Content: Move the overcurrent check to an interrupt
* Effect(Effect): 10 - severity is unchanged
* Effect(Occurrence): 2 - runs every 50 us
* Effect(Detection): 2 - covered by TEST-044
* RPN: 40
* Verification: Passed (TEST-044, 2026-12-15)

Related failure analysis: #1
```

The pull request description:

```markdown
Related to failure analysis #1
Related to countermeasure #2
```

The table shows them as one row, with an RPN of 240 before the countermeasure and 40 after it.

## Before you install

| Question | Answer |
| --- | --- |
| Where does it work? | On repositories at `github.com` that show the **Code**, **Issues**, and **Pull requests** tabs. GitHub Enterprise Server and `ghe.com` are not supported. |
| Where does my data go? | Directly between your browser and GitHub. There is no developer-operated server, advertising, or analytics. See the [privacy policy](./PRIVACY.md). |
| How is the token kept? | In `chrome.storage.session`. It is cleared when you close the browser or when the extension is updated or reloaded, so keep a copy in a password manager. |
| Can my organization block it? | Yes. An organization can require approval for fine-grained tokens or disallow them. |
| How current is the table? | Your own edits appear right away. Other people's issue changes can take up to five minutes. |
| Does it certify compliance? | No. It displays what your team writes in GitHub. It does not verify test results or assess conformity to any standard. |
| What does it cost? | The extension is free, and the source is under the [MIT License](./LICENSE). |

### Token permissions

Limit the token to the repository you want to use.

| Permission | Access | Used to |
| --- | --- | --- |
| Issues | Read and write | List, create, update, and link Failure Analysis and Countermeasure issues |
| Pull requests | Read and write | List pull requests and add issue references to their descriptions |
| Projects (optional) | Read and write | View and edit the GitHub Projects v2 membership of an issue |

The table works without the Projects permission. Only the Projects section of an issue is unavailable.

## Issue format

Issue Map View uses GitHub issues as the source of truth:

| GitHub item | Label | Relationship |
| --- | --- | --- |
| Failure Analysis | `failure_analysis` | Identifies the failure mode, cause, risk, and detection information |
| Countermeasure | `countermeasure` | Links to one or more Failure Analyses with `Related failure analysis: #<number>` |
| Pull request | — | Links to issues with `Related to failure analysis #<number>` and `Related to countermeasure #<number>` |

Optional lines add more detail:

| Write in | Line | Meaning |
| --- | --- | --- |
| Failure Analysis | `* Level: SW (motor control)` | The level: `Product`, `HW`, or `SW`, with an optional component name |
| Lower-level Failure Analysis | `Causes failure analysis: #<number>` | The higher-level failure that this failure causes |
| Countermeasure | `* Verification: Passed (TEST-044, 2027-02-10, <URL>)` | The result you recorded: `Passed` or `Failed`, with details |

New issues use the `failure_analysis` label and Failure Analysis terminology. Existing issues using the legacy `analysis_result` label, heading, or relationship syntax continue to be recognized.

For detailed behavior and relationship formats, see [`spec.md`](./spec.md).

## Help and feedback

[Open an issue](https://github.com/AK1N0RI/issue_map_view/issues) to report a problem or describe what your team needs. Issues are public, so do not include tokens, company names, or confidential FMEA content.

## Development

To run the extension from source, clone or download this repository, open `chrome://extensions/` in Chrome, enable **Developer mode**, and select **Load unpacked** to load the `src/` folder.

### Run tests

Run the module, mocked browser, and extension security test suites with:

```sh
npm test
```

Or run an individual suite with `npm run test:module` or `npm run test:e2e`. The mocked E2E suite uses Cucumber, Gherkin, and Playwright; it does not require GitHub login or make live GitHub changes. Test dependencies are installed under `test/node_modules`.

An opt-in live Chrome/GitHub test is available with `npm run test:live`. It uses the dedicated `AK1N0RI/issue_map_test` repository and a temporary Chrome profile. The test creates marked issues and updates a designated pull request; these GitHub changes are not automatically cleaned up. Review [`test/e2etest/README.md`](./test/e2etest/README.md) before running it.

### Releases

When a pull request is merged into `main`/`master`, the **Post-merge release** workflow tests the merged code. If the tests pass, it publishes the submission package on the [Releases page](https://github.com/AK1N0RI/issue_map_view/releases) under the tag `v<version>`.

Each release contains `issue-map-view-v<version>.zip`, ready to upload in the Chrome Web Store Developer Dashboard, and `SHA256SUMS.txt` to verify the package. If the tests fail, nothing is published and an issue labeled `bug` is opened with the cause.

Each merge gets its own release, except that when another commit reaches the base branch before the tests finish, only the newest merge is released. The version is one patch above the latest release tag, such as `1.0.2` after `v1.0.1`. The workflow sets this version in a commit that only the tag points to. It never pushes to the base branch, so branch rules that require pull requests do not block releases, and the version in the base branch does not change.

To raise the major or minor version, change it in both `package.json` and `src/manifest.json` in a pull request; the two must match. The next release uses that version when it is higher than every release tag.

Pull requests and pushes to `main`/`master` run the test suites, extension security checks, and a dependency audit. The security checks reject remotely loaded scripts, inline event handlers, dynamic code evaluation, and overly broad web-accessible resources. They help ensure external scripts or macro-like code cannot be silently injected into the extension package.
