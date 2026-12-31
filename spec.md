This document describes the functionality provided by this software.

This Chrome extension uses GitHub features to represent FMEA, risk assessment, and FTA information.
Items marked with `*` describe external behavior. Items marked with `**` describe implementation details.

## Navigation

* The extension provides a spreadsheet-like table for FMEA, consisting of Failure Analysis and Countermeasure columns.
* An "Issues Map" menu item is added beside the Code and Issues tabs on GitHub repository pages.
* Selecting Issues Map displays it as a standalone view while preserving repository navigation; it is not appended below the existing repository page.
* Browser back and forward navigation returns to the previous view, and opening the URL directly displays the same view.
* **Use a Manifest V3 content script to modify the GitHub DOM.**
* **Find the repository navigation containing Code, Issues, and Pull requests, then insert an Issues Map link between Issues and Pull requests. Support tabs rendered as list items or as direct children, and compare repository paths without regard to letter case.**
* **Use the existing tab role and link styling, avoid duplicate menu items by ID, and use a MutationObserver if the navigation is not ready at initial render.**
* The menu and Issues Map view follow GitHub's repository navigation, page, and footer styles. Use a table-like icon; do not override the menu's text color, background, or border. GitHub's default selected state is used.
* Selecting the menu navigates to the `#issue-map-view` route, hides the original repository content, and retains repository navigation and GitHub's shared layout.

## Issue Map

* Display Failure Analyses, Countermeasures, and pull requests in a spreadsheet-like table styled like GitHub's issue pages, with approximately two-thirds of their font size.
* Keep each table column fixed at 100px wide. Row height grows with wrapped content up to eight lines; longer cell text is truncated with an ellipsis, and hovering over the cell displays its full text in a tooltip.
* The first row contains the columns "Failure Analysis Number", "Failure Analysis", "Countermeasure Number", "Countermeasure", and "PR".
* The second row contains field headings. Failure Analysis fields are "Failure Mode", "Failure Cause", "Failure Classification", "Preventive Measure", "Detection Method", "Effect", "Severity", "Occurrence", "Detection", and "RPN". Countermeasure fields are "Content", "Effect(Effect)", "Effect(Occurrence)", "Effect(Detection)", and "RPN".
* Starting with the third row, cells display values parsed from each GitHub issue body. If the Failure Analysis's Failure Mode or Countermeasure's Content is missing, display the issue title instead.
* Display each issue number as a link. Selecting it opens the issue drawer without navigating away. The drawer displays the title, body, labels, assignees, Projects v2, milestone, and change history. The title, body, labels, assignees, Projects v2, and milestone can be edited and saved.
* Link Countermeasures to Failure Analyses using issue numbers in the Countermeasure body after `Related failure analysis:`. Do not infer relationships from issue number order or row position. Multiple issue numbers may be separated by commas, semicolons, spaces, or hyphens. Display a Countermeasure in the row of every referenced Failure Analysis. Multiple Countermeasures may link to one Failure Analysis. Countermeasures with no valid existing references appear in standalone rows with an empty Failure Analysis cell.
* Associate PRs with issues by explicit relationship references in the PR description, such as `Closes #2`, `Fixes #2`, `Resolves #2`, `Related to failure analysis #2`, or `Related to countermeasure #3`. Multiple references can appear on one line. Ignore unrelated `#<number>` mentions and explicitly qualified references to other repositories. A PR can reference multiple Failure Analyses and Countermeasures. Display one row for every Failure Analysis–Countermeasure–PR combination referenced by the PR, repeating each issue and PR as necessary. Preserve the existing Failure Analysis-to-Countermeasure relationship when no PR reference is present.
* Display this warning above the Issue Map: "Countermeasures and PRs are expected to have a 1:1 relationship. A PR linked to multiple Countermeasures is repeated for each Failure Analysis–Countermeasure combination."
* The PR column displays a link to each associated PR. Empty PR cells provide "Create new" and "Link" actions. "Create new" opens GitHub's compare page in a new tab. "Link" opens a drawer where users select an existing PR and one or more Failure Analyses and Countermeasures; save the selections by appending `Related to failure analysis #<number>` and `Related to countermeasure #<number>` references to the PR description, preserving existing references. Add a short optional HTML comment explaining this relationship syntax; users may remove the comment without affecting relationship parsing.
* The "Link" button opens a GitHub-styled drawer listing issues labeled `countermeasure`. Select the Failure Analysis and one or more Countermeasures, then choose "Link selected countermeasures" to save the Failure Analysis issue number in each selected Countermeasure body. Preserve existing links, remove duplicates, and sort numbers in ascending order using the format `Related failure analysis: #2, #4`. When opened from a row, preselect that row's Failure Analysis.

### RPN and filters

* The Failure Analysis RPN is calculated as Severity × Occurrence × Detection; it is not a field in the issue body. Leave it empty unless all three ratings are whole numbers from 1 to 10. A rating may be followed by a description, such as `7 (rated moderate-high)`. Do not calculate from a change such as `8 -> 3`.
* Calculate the Countermeasure RPN from Effect(Effect), Effect(Occurrence), and Effect(Detection) in the same way. If it differs from the RPN in the issue body, keep the recorded value and show a warning with the calculated value. If the issue has no RPN, display the calculated value marked "(calculated)". If any rating cannot be read, do not calculate or warn. Never change the issue body.
* Filter rows above the table by keyword and by "No countermeasure", "No PR", and "Rating problems". Show how many of all rows each condition matches and how many rows are displayed. Conditions are combined with AND, as are multiple keywords. Keywords match issue and PR numbers, titles, displayed fields, and calculated RPNs without regard to letter case. `#2` matches number 2 but not 20.
* "Rating problems" matches a Failure Analysis whose RPN cannot be calculated or a Countermeasure whose recorded RPN does not match.
* Filters use the loaded data without additional requests and stay applied when the map refreshes. Hide them when there are no rows or loading issues fails. If listing pull requests fails, disable "No PR" and show it as unavailable.

### Failure Analyses

* Each Failure Analysis is a GitHub issue labeled `failure_analysis`.
* Each Countermeasure is a GitHub issue labeled `countermeasure`.
* Create the `failure_analysis` and `countermeasure` labels in the repository before using issue creation.
* Continue recognizing issues labeled `analysis_result`, `### analysis result` headings, and legacy `Related analysis result` references so existing repositories remain compatible. New issues and links use the Failure Analysis name and syntax.
* Failure Analysis issues use a `### failure analysis` heading and fields such as:

```markdown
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
```

### Countermeasures

* Countermeasure rows display the issue number and fields from the `countermeasure` section. Do not display Status, Owner, or Deadline fields.
* Field names may contain spaces around parentheses, such as `Effect (Effect)`.
* When an Effect field describes one rating change, such as "The severity is expected to decrease from 9 to 5.", display the resulting rating first, followed by the original text in parentheses. Do not change the issue body. Other text is displayed as written.
* Countermeasure issues use a `### countermeasure` heading and fields such as:

```markdown
### countermeasure
* Content: replace the component regularly
* Effect(Effect): the system continues operating
* Effect(Occurrence): 7
* Effect(Detection): 3
* RPN: 189
```

### Listing and issue actions

* Initially, both Failure Analysis and Countermeasure columns are visible and empty. Empty cells provide "Create new" and "Link" actions.
* Display a top-level "Create new" button for each issue type regardless of whether matching issues already exist.
* If one issue type has more issues than the other, show a "Create new" action in each unmatched row.
* Do not show a manual refresh button. Fetch issues and pull requests from the GitHub REST API with a fine-grained PAT and categorize issues by the `failure_analysis` and `countermeasure` labels. Cache issues for five minutes in the browser session, but fetch pull requests when loading the map and again when returning to its browser tab so edited PR references are reflected promptly. Update the cache after issue creation, editing, and linking so changes appear immediately. After a successful issue edit, update the affected row from the returned issue data instead of re-fetching the full issue list. Skip Projects v2 GraphQL calls on save when the project selection is unchanged. If listing issues or pull requests fails, show the error and keep the top-level creation buttons available.
* Selecting "Create new" opens an issue creation form in the drawer. The title and body are editable. Create the issue through the GitHub REST API with the appropriate label and show success without navigating away. Authenticate with a fine-grained PAT that has Issues: Read and write permission for the target repository; keep it only for the browser session.
* The Issue Map's "Link" action opens a drawer for linking issues instead of navigating to GitHub's issue list.
* The "Create pull request" action opens GitHub's compare page in a new tab. The "Link" action opens the PR linking drawer.

### Creating Failure Analysis issues

* Selecting "Create new" in the Failure Analysis column opens the issue creation form in a drawer with the `failure_analysis` label applied.
* The default body is:

```markdown
### failure analysis
<!-- do not edit predefined fields -->
* Failure Mode: <!-- insert failure mode -->
* Failure Cause: <!-- insert failure cause -->
* Failure Classification: <!-- insert failure classification -->
* Preventive Measure: <!-- insert preventive measure -->
* Detection Method: <!-- insert detection method -->
* Effect: <!-- insert effect -->
* Severity: <!-- insert severity -->
* Occurrence: <!-- insert occurrence -->
* Detection: <!-- insert detection -->
```

### Creating Countermeasure issues

* Selecting "Create new" in a Failure Analysis row opens the Countermeasure creation form in a drawer and adds that Failure Analysis number to the body as `Related failure analysis: #<issue number>`. Top-level creation and any creation not associated with a specific Failure Analysis omit this reference.
* Selecting "Create new" in the Countermeasure column opens the issue creation form in a drawer with the `countermeasure` label applied.
* The default body is:

```markdown
### countermeasure
<!-- do not edit predefined fields -->
* Content: <!-- insert countermeasure content -->
* Effect(Effect): <!-- insert countermeasure effect on effect -->
* Effect(Occurrence): <!-- insert countermeasure effect on occurrence -->
* Effect(Detection): <!-- insert countermeasure effect on detection -->
* RPN: <!-- insert countermeasure RPN -->
```
