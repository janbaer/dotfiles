---
name: forgejo-issue-finish
model: sonnet
description: Use after a forgejo-issue-implement implementation is verified, by the user or by that skill's own check, to open a Pull Request. Trigger on phrases like "finish the issue", "complete the issue", "finish and create PR", "create PR for the issue", or "open a PR for issue #N".
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. Verify by checking that forgejo-mcp tools are listed. If not available: inform the user that the forgejo-mcp MCP server is not connected, and **abort immediately**.

# Forgejo Finish Issue

Creates a Pull Request once the implementation is verified. This is the second half of the `forgejo-issue-implement` workflow. `forgejo-issue-implement` calls it itself when the gate in its step 10 holds; otherwise the user triggers it after manual testing.

## Workflow

```dot
digraph finish_workflow {
    "Detect repo + branch" [shape=box];
    "On feature/* branch?" [shape=diamond];
    "Stop: not on feature branch" [shape=box];
    "Read issue number from branch" [shape=box];
    "Issue still open?" [shape=diamond];
    "Stop: issue already closed" [shape=box];
    "PR already exists?" [shape=diamond];
    "Show existing PR link" [shape=box];
    "Create PR via forgejo-pr-create skill" [shape=box];

    "Detect repo + branch" -> "On feature/* branch?";
    "On feature/* branch?" -> "Read issue number from branch" [label="yes"];
    "On feature/* branch?" -> "Stop: not on feature branch" [label="no"];
    "Read issue number from branch" -> "Issue still open?";
    "Issue still open?" -> "PR already exists?" [label="yes"];
    "Issue still open?" -> "Stop: issue already closed" [label="no"];
    "PR already exists?" -> "Show existing PR link" [label="yes"];
    "PR already exists?" -> "Create PR via forgejo-pr-create skill" [label="no"];
}
```

## Steps

### 1. Detect repo and branch

```bash
git remote get-url origin
# https://forgejo.home.janbaer.de/owner/repo.git → owner="owner", repo="repo"

git branch --show-current
# must match feature/* pattern
```

If the current branch does not start with `feature/`, stop and inform the user.

### 2. Read issue number from branch

Branch format: `feature/{N}-{slug}` → issue number is `N`.

```bash
git branch --show-current
# feature/42-fix-login-redirect → N=42
```

### 3. Validate issue is still open

```
get_issue_by_index(owner, repo, index=N)
```

Check `state`. If `state != "open"`, stop and inform the user the issue is already closed.

Read the issue title — you'll need it for the PR.

### 3a. Clear stale Open points

A Draft header's `**Open:**` list (see `document-status.md`) stays until someone removes it, and a stale point makes the next session repeat a claim that is no longer true. List the documents the branch touches (`git diff --name-only origin/<base>...HEAD`) plus every document the issue's acceptance criteria name. For each one with an `**Open:**` list, check every point against what the branch and the issue's verified criteria now settle. Remove a settled point, or reword it to what is still open, and commit that on the branch. Done when every remaining point is still open.

### 4. Check for existing PR

```
list_repo_pull_requests(owner, repo, state="open")
```

Filter by `head` branch matching the current feature branch.

- **PR found** → show the user the link, skip creation
- **No PR found** → invoke the **forgejo-pr-create** skill to create the PR; it decides how the PR body links the issue. Never call `create_pull_request` directly from here: that skips the `/simplify` + `/review-diff` pass and the review loop that `forgejo-pr-create` runs.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `get_issue_by_index` | Validate issue state and read title |
| `list_repo_pull_requests` | Check for existing open PR on this branch |
