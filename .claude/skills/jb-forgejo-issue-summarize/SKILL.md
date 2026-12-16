---
name: forgejo-issue-summarize
description: Use when Jan wants a quick German overview of a Forgejo issue in the current repository instead of reading the whole thing - body and comments condensed into what it is about, why, and what has to be done. Without an issue number it lists the open issues so he can pick one. For an issue from forgejo-issue-team that waits for his approval, it also goes through the open decisions with Jan, gets the answers worked into the issue and offers to remove `blocked`. Trigger on phrases like "gib mir eine Zusammenfassung zum Issue", "Zusammenfassung von Issue N", "worum geht es bei Issue N", "worum geht es in dem Issue", "fasse Issue N zusammen", "was steht in Issue N", "Überblick über das Issue", "was will das Ticket", "summarize issue N", or "/forgejo-issue-summarize". For implementing an issue use forgejo-issue-implement.
argument-hint: "[issue number]"
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. If not: say that the forgejo-mcp MCP server is not connected and **abort**. No REST or curl workarounds.

# Forgejo Issue Summary

Some issues are long: a detailed body, test scenarios, a discussion that changed the scope halfway. Jan wants to know in under a minute what an issue is about, without reading all of it. Steps 1 to 4 only read. The issue changes only in steps 5 and 6, through answers Jan gives there.

## 1. Detect repo

```bash
git remote get-url origin
# https://forgejo.home.janbaer.de/owner/repo.git → owner="owner", repo="repo"
```

## 2. No issue number given: list and ask

```
list_repo_issues(owner, repo, state="open", type="issues", limit=50)
```

Page on while a page comes back full. Show one line per issue, newest first, and mark `blocked` ones:

```
#42  Backup-Pfad im Container korrigieren  [bug]
#40  Release-Workflow ohne Versionierung   [feature, blocked]
```

Then ask in one sentence which number to summarize and wait for Jan to type it. No issues open: say so and stop.

## 3. Read the issue

```
get_issue_by_index(owner, repo, index=N)
list_issue_comments(owner, repo, index=N, limit=50)
```

Page through the comments while a page comes back full. Comments often carry what the body no longer says: a narrowed scope, a decision, a review result. A later comment that contradicts the body wins, and the summary says so. Skip bot noise that adds nothing (status pings, "LGTM" without content).

The issue may also be closed or a pull request; summarize it anyway and name that in the header line.

## 4. Write the summary

German, plain, no emojis. Aim for something readable in under a minute: the point is to save reading, so a summary nearly as long as the issue has failed. Leave out a section that has nothing to say rather than filling it.

```
**#N** Titel (offen | geschlossen, Labels)

**Worum geht's:** zwei bis drei Sätze, was das Issue will.

**Warum:** ein bis zwei Sätze zur Motivation oder zum Problem.

**Was zu tun ist:**
- höchstens fünf Punkte, die konkreten Änderungen oder Akzeptanzkriterien

**Stand der Diskussion:** nur wenn die Kommentare etwas entschieden oder den Scope geändert haben.

**Offen:** ungeklärte Fragen, Blocker, Abhängigkeiten. Nur wenn es welche gibt.
```

The title stays outside the bold markers: titles often contain `*` or `_` (`DICTATE_*`), which break the Markdown inside `**…**`. Keep technical terms, file paths and identifiers as written in the issue. The summary carries no assessment, estimate or implementation proposal: Jan asked what the issue says, not what you think of it. If he wants more, he will ask.

Steps 5 and 6 are only for an open issue from the team that waits for Jan's approval: it is `blocked`, and its latest comment that starts with `Blocked:` has an **Open decisions** line, also when that says "none". Everything else ends here, including an issue that is `blocked` for another reason.

## 5. Go through the open decisions

The open decisions are in that comment, under **Open decisions**. With "none", go to step 6.

Ask them with `AskUserQuestion`, in German, up to four per call. The question says what depends on the decision, so Jan can answer without opening the issue. Your recommendation comes first, with the reason in its description. The comment's assumption is the starting point; check it against the issue and the repository, and recommend something else when you find a better answer. The other options are the alternatives from the comment, each with what it changes in the issue.

Then run the `forgejo-issue-team` skill with `#N` and the answers. Its second round works them into the issue and posts the new comment. An answer like "später" leaves the decision open. Tell Jan in one or two sentences what changed in the issue. If the round stopped or a write failed, say so and end here: `blocked` stays, and step 6 is not offered.

## 6. Release the issue

Name what is still open, such as a decision, an unticked precondition or another issue it waits for, or say that nothing is. Then ask whether the `blocked` label should be removed. Remove it with `remove_issue_labels` only after a clear yes.
