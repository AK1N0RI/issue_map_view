Feature: GitHub Issues Map
  The repository Issues Map presents linked FMEA issues and pull requests,
  and supports the documented creation and linking workflows.

  Scenario: Display parsed issues and a linked pull request without the relationship warning
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And pull request 20 references issues 2 and 10
    When I open the Issues Map
    Then the Failure Analysis, Countermeasure, and pull request are shown in one row
    And the one-to-one relationship warning is hidden
    And removed Countermeasure fields are not displayed

  Scenario: Wrap long cell text and show its full value in a tooltip
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And Failure Analysis issue 2 has a long Failure Mode
    When I open the Issues Map
    Then the long cell is 100 pixels wide, clamped to 8 lines, and has the full-text tooltip

  Scenario: Show the resulting rating before a long Effect description
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And Countermeasure issue 10 describes a severity change from 9 to 5 after a long text
    When I open the Issues Map
    Then the Effect cell starts with the rating 5 and keeps the full text in the tooltip

  Scenario: Display the relationship warning when one PR links multiple Countermeasures
    Given the repository has Failure Analysis issue 2 and Countermeasures 10 and 11 linked to it
    And pull request 20 references Failure Analysis 2 and Countermeasures 10 and 11
    When I open the Issues Map
    Then the one-to-one relationship warning is displayed

  Scenario: Return to the repository page with browser back navigation
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And pull request 20 references issues 2 and 10
    When I open the Issues Map
    And I go back to the repository page
    Then the repository content is visible and the Issues Map is closed

  Scenario: Do not show the Issues Map without all repository navigation tabs
    Given the repository page does not have a Pull requests navigation tab
    When the content script is loaded there with the Issues Map route active
    Then the Issues Map tab and view are not displayed

  Scenario: Insert the tab between Issues and Pull requests in direct-child navigation
    Given the repository has no labeled issues or pull requests
    When I open the Issues Map
    Then the repository navigation tabs are "Code, Issues, Issues Map, Pull requests"

  Scenario: Insert the tab between Issues and Pull requests in list navigation
    Given GitHub renders the repository navigation as a list
    And the repository has no labeled issues or pull requests
    When I open the Issues Map
    Then the repository navigation tabs are "Code, Issues, Issues Map, Pull requests, Actions"
    And the Issues Map tab is styled like the other tabs
    And only the "Issues Map" tab is selected
    When I go back to the repository page
    Then the repository content is visible and the Issues Map is closed
    And only the "Code" tab is selected

  Scenario Outline: Display the Issues Map when the URL uses different letter case
    Given GitHub renders the repository navigation as a list
    And the repository URL is "<path>"
    And the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And pull request 20 references issues 2 and 10
    When I open the Issues Map
    Then the Failure Analysis, Countermeasure, and pull request are shown in one row

    Examples:
      | path                |
      | /Octo-Org/demo-repo |
      | /octo-org/Demo-Repo |

  Scenario: Expand one pull request into each issue combination
    Given the repository has Failure Analyses 2 and 4 and Countermeasure 10 linked to both
    And pull request 20 references issues 2, 4, and 10
    When I open the Issues Map
    Then pull request 20 is shown once for Failure Analysis 2 and once for Failure Analysis 4

  Scenario: Create a Countermeasure from the map
    Given the repository has no labeled issues or pull requests
    When I open the Issues Map
    Then the one-to-one relationship warning is hidden
    And I create a Countermeasure titled "Replace the bearing"
    Then the creation succeeds and the new Countermeasure appears in the map

  Scenario: Edit an issue from its number link
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And pull request 20 references issues 2 and 10
    When I open the Issues Map
    And I edit Failure Analysis issue 2 from its number link
    Then the changed issue content appears in the map

  Scenario: Link an existing pull request to issues
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And pull request 20 has no issue references
    When I open the Issues Map
    And I link the pull request in the map to the displayed issues
    Then pull request 20 is shown in the linked issue row

  Scenario: Show the documented column group headings
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    When I open the Issues Map
    Then the first header row is "Failure Analysis Number, Failure Analysis, Countermeasure Number, Countermeasure, PR"
    And the number columns are 100 pixels wide

  Scenario: Show an issue created while the map is still loading
    Given the repository has no labeled issues or pull requests
    When I open the Issues Map while the issue list is still being retrieved
    And I create a Countermeasure titled "Replace the bearing"
    And the issue list retrieval finishes
    Then the creation succeeds and the new Countermeasure appears in the map

  Scenario: Show headings for every field in the issue drawer
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And the repository has a project "Roadmap"
    When I open the Issues Map
    And I open issue 2 from its number link
    Then the drawer shows these field headings:
      | heading     | accessible name |
      | Labels      | Labels          |
      | Assignees   | Assignee        |
      | Milestone   | Milestone       |
      | Projects v2 | Projects v2     |

  Scenario: Add and then remove a project without reopening the drawer
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And the repository has a project "Roadmap"
    When I open the Issues Map
    And I open issue 2 from its number link
    And I select the project "Roadmap" and save
    And I save without changing the projects
    And I clear the projects and save
    Then the project IDs sent on each save are:
      """
      [["Roadmap"], null, []]
      """

  Scenario: Refresh the map when only the Projects v2 update fails
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And the repository has a project "Roadmap"
    And the next Projects v2 update fails
    When I open the Issues Map
    And I open issue 2 from its number link
    And I change the issue title to "Partially saved title"
    And I select the project "Roadmap" and the save fails
    Then the map shows an issue titled "Partially saved title"
    And the drawer still shows "Could not save changes: Projects v2 could not be updated"
    When I clear the projects and save
    Then the project IDs sent on each save are:
      """
      [["Roadmap"], []]
      """

  Scenario: Keep a saved edit when an older map refresh finishes later
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    And the repository has a project "Roadmap"
    And the next Projects v2 update fails
    When I open the Issues Map
    And I open issue 2 from its number link
    And the next issue list retrieval is slow
    And I change the issue title to "First title"
    And I select the project "Roadmap" and the save fails
    And I change the issue title to "Second title"
    And I clear the projects and save
    And the issue list retrieval finishes
    Then the map has finished loading
    And the map shows an issue titled "Second title"

  Scenario: Refresh the map when only some Countermeasures are linked
    Given the repository has Failure Analysis issue 2 and unlinked Countermeasures 10 and 11
    And linking Countermeasure 11 fails
    When I open the Issues Map
    And I link Countermeasures 10 and 11 to Failure Analysis 2
    Then Countermeasure 10 is shown in the row of Failure Analysis 2
    And the drawer still shows "Could not link the issues: Some links were saved. Failed on issue #11"

  Scenario: Close an open drawer when leaving the map with browser back navigation
    Given the repository has Failure Analysis issue 2 and Countermeasure issue 10 linked to it
    When I open the Issues Map
    And I open issue 2 from its number link
    And I go back to the repository page
    Then the repository content is visible and the Issues Map is closed
    And no drawer is open and the page can scroll

  Scenario: Keep the Failure Analysis row position after editing
    Given the repository has Failure Analyses 2 and 4 and Countermeasure 10 linked to both
    When I open the Issues Map
    And I edit Failure Analysis issue 2 from its number link
    Then the changed issue content appears in the map
    And the Failure Analysis numbers are listed as "#2, #4"

  Scenario: Keep the Countermeasure row position after editing
    Given the repository has Failure Analysis issue 2 and Countermeasures 10 and 11 linked to it
    When I open the Issues Map
    And I open issue 10 from its number link
    And I change the issue title to "Updated countermeasure"
    And I save without changing the projects
    Then the map shows an issue titled "Updated countermeasure"
    And the Countermeasure numbers are listed as "#10, #11"

  Scenario: Compare RPN before and after a Countermeasure and flag a mismatch
    Given the repository has rows to review before a design review
    When I open the Issues Map
    Then the RPN cells of Failure Analysis 2 are "144" and "60⚠ Calculated: 20"
    And the RPN cells of Failure Analysis 3 are "144" and "20"

  Scenario: Filter rows that need attention and keep the filter after an edit
    Given the repository has rows to review before a design review
    When I open the Issues Map
    Then the filters show "No countermeasure (1), Unfinished countermeasure (1), No PR (3), Rating problems (2), Not verified (2)"
    When I filter by "Rating problems"
    Then the Failure Analysis numbers are listed as "#2, #4"
    And the filter result is "Showing 2 of 3 rows"
    When I filter by "No countermeasure"
    Then the Failure Analysis numbers are listed as "#4"
    When I open issue 4 from its number link
    And I change the issue title to "Updated analysis"
    And I save without changing the projects
    Then the map shows an issue titled "Updated analysis"
    And the filter result is "Showing 1 of 3 rows"
    When I enter the filter keyword "no such text"
    Then the map body shows "No rows match the filters."
    And the filter result is "Showing 0 of 3 rows"
    And the map cannot be exported

  Scenario: Find Countermeasures that are not finished
    Given the repository has rows to review before a design review
    When I open the Issues Map
    And I filter by "Unfinished countermeasure"
    Then the Failure Analysis numbers are listed as "#2"

  Scenario: Do not report missing pull requests when they could not be loaded
    Given the repository has rows to review before a design review
    And listing pull requests fails
    When I open the Issues Map without waiting for the summary
    Then the filters show "No countermeasure (1), Unfinished countermeasure (1), No PR (unavailable), Rating problems (2), Not verified (2)"
    And the "No PR" filter is disabled

  Scenario: Keep the empty state when a pull request is linked before the map refreshes
    Given the repository has no issues in the loaded map
    When I open the Issues Map
    And a pull request is linked from the empty map
    Then the map filters are hidden

  Scenario: Show states, levels, and verification below each number
    Given the repository has Failure Analyses for the product, hardware, and software
    When I open the Issues Map
    Then the Failure Analysis number cell of row 5 shows "#5 | Open | Level: SW (モーター制御)"
    And the Countermeasure number cell of row 5 shows "#8 | Closed (not planned) | Verification: Passed (TEST-044, 2027-02-10, https://example.com/TEST-044)"
    And the PR cell of row 5 shows "#21 | Merged"
    And the verification record links to "https://example.com/TEST-044"
    When I filter by "Not verified"
    Then the Countermeasure numbers are listed as "#9"

  Scenario: Trace a failure from software to the product
    Given the repository has Failure Analyses for the product, hardware, and software
    When I open the Issues Map
    Then the Failure Cause cell of row 1 shows "原因 1 | ← #3 昇降台の故障 3 No countermeasure | ← #5 昇降台の故障 5"
    And the Failure Cause cell of row 2 shows "原因 2 | ← #4 昇降台の故障 4"
    And the Failure Cause cell of row 3 shows "原因 3"
    And the Effect cell of row 5 shows "影響 5 | → #1 昇降台の故障 1 | → #99 not found"
    And the Effect cell of row 6 shows "影響 6 | → #4 昇降台の故障 4"
    When I follow the link "#4 昇降台の故障 4" in the Effect of row 6
    Then the open issue title is "昇降台の故障 4"

  Scenario: Filter by level and export the displayed rows
    Given the repository has Failure Analyses for the product, hardware, and software
    When I open the Issues Map
    And I select the level "HW (2)"
    Then the Failure Analysis numbers are listed as "#3, #4"
    And exporting saves 2 rows containing "#1 昇降台の故障 1"
    When I select the level "SW (2)"
    And I filter by "Unfinished countermeasure"
    Then the Failure Analysis numbers are listed as "#5"
    And exporting saves 1 row containing "'=割り込みに移す"
