Feature: Extension popup
  The popup acts on the GitHub repository shown in the active tab.

  Scenario Outline: Open the issue list of the active repository
    Given the popup is open on "<url>"
    When I select "Link" for Failure Analyses in the popup
    Then the popup requests the issue list of "octo/demo"
    And the popup message is ""

    Examples:
      | url                                             |
      | https://github.com/octo/demo                    |
      | https://github.com/octo/demo#issue-map-view     |
      | https://github.com/octo/demo?tab=readme         |
      | https://github.com/octo/demo/issues/2?a=b#note  |

  Scenario Outline: Explain why the popup cannot act outside a repository
    Given the popup is open on "<url>"
    When I select "<button>" for Failure Analyses in the popup
    Then the popup sends no repository request
    And the popup message is "Open a GitHub repository page first."

    Examples:
      | url                                         | button     |
      | https://github.com/octo                     | Link       |
      | https://github.com/settings/profile         | Link       |
      | https://example.com/github.com/octo/demo    | Link       |
      | https://github.com.example.com/octo/demo    | Create new |
      | chrome://extensions                         | Create new |
