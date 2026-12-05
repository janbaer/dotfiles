---
name: forgejo-issue-summarize
model: haiku
description: Use when Jan wants a quick German overview of a Forgejo issue in the current repository instead of reading the whole thing - body and comments condensed into what it is about, why, and what has to be done. Without an issue number it lists the open issues so he can pick one. Trigger on phrases like "gib mir eine Zusammenfassung zum Issue", "Zusammenfassung von Issue N", "worum geht es bei Issue N", "worum geht es in dem Issue", "fasse Issue N zusammen", "was steht in Issue N", "Überblick über das Issue", "was will das Ticket", "summarize issue N", or "/forgejo-issue-summarize". Read-only; for working on an issue use forgejo-issue-implement.
argument-hint: "[issue number]"
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. If not: say that the forgejo-mcp MCP server is not connected and **abort**. No REST or curl workarounds.

# Forgejo Issue Summary

Some issues are long: a detailed body, test scenarios, a discussion that changed the scope halfway. Jan wants to know in under a minute what an issue is about, without reading all of it. This skill only reads; it never comments, labels or changes anything.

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

The title stays outside the bold markers: titles often contain `*` or `_` (`DICTATE_*`), which break the Markdown inside `**…**`. Keep technical terms, file paths and identifiers as written in the issue. Do not add an assessment, an estimate or an implementation proposal: Jan asked what the issue says, not what you think of it. If he wants more, he will ask.
