---
name: forgejo-issue-implement
model: opus
effort: medium
description: Use when working with Forgejo issues in the current project - listing open issues, selecting one to implement, or following the full implementation workflow to PR. Trigger on phrases like "implement issue", "work on issue", "pick up an issue", "start working on a ticket", or "fix issue".
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. Verify by checking that forgejo-mcp tools are listed. If not available: inform the user that the forgejo-mcp MCP server is not connected, and **abort immediately**. Do NOT attempt workarounds such as REST API calls, curl, or any other method — the MCP server is the only supported interface.

# Forgejo Issue Management

Uses the `forgejo-mcp` MCP server (configured globally in `~/.claude.json`) to interact with issues on any Forgejo project.

## Autonomy principle

**Minimize user interaction.** Only stop to ask if genuinely blocked. Never pause to confirm next steps when the path forward is clear. Keep moving.

The only required user input in the entire workflow is choosing which issue to work on (step 1, when no issue number is given). Everything else runs automatically.

**Done when:** the issue is implemented, tests and lint pass, all test scenarios pass and the branch is pushed. Then step 10 either finishes the issue (`forgejo-issue-finish` sends the ntfy) or hands it over to the user (ntfy from this skill).
If any user input is required or the workflow stops here, notify by delegating to the **`ntfy-me`** skill with:

| Parameter | Value |
|-----------|-------|
| `--topic` | `claude` |
| `--title` | `<status title>` |
| body | `<message>` |

## Steps

### 1. Detect repo and select issue

Derive owner and repo from git remote, never hardcode:

```bash
git remote get-url origin
# https://forgejo.home.janbaer.de/owner/repo.git → owner="owner", repo="repo"
```

**If an issue number was passed as argument:**

```
get_issue_by_index(owner, repo, index=N)
```

Run this call on every invocation, including a re-invocation in the same session and an issue this session just created. The issue as already seen in the conversation does not replace it; step 2 works from this result.

Check `state` in the response. If `state != "open"`, stop and inform the user the issue is already closed. If `hermes-agent` is among its `assignees`, stop and say that Hermes owns it; continue only if Jan explicitly asks Claude to take it over. Otherwise skip straight to step 2.

**If no issue number was given:**

```
list_repo_issues(owner, repo, state="open")
```

Leave out issues whose `assignees` include `hermes-agent`; the MCP tools cannot filter by assignee, so check the field on each result. Show a numbered summary of the rest, and mark the ones labelled `blocked`. Ask the user which to work on. **This is the only point where user input is required.**

### 2. Read the issue

```
get_issue_by_index(owner, repo, index=N)
```

Before anything else, look for a `model/<value>` and an `effort/<value>` label on the issue. Valid values are the keys of `model.criteria` and `effort.criteria` in `~/Projects/dotfiles/.claude/mods/model-router/criteria.json`. A value not in that file: say so in one line and ignore that label. No such label: the run stays on this skill's own model and effort.

This step is done once the chat shows one line naming the decision: `Implementation runs in a subagent on <model>/<effort>` (only the parts a label set), or `No model/effort label: implementation runs in this session`. Step 6 acts on that line.

```
list_issue_comments(owner, repo, index=N)
```

Understand what the issue is about before doing anything else.

Then read `## Preconditions` (format: `~/Projects/dotfiles/.claude/skills/jb-forgejo-issue-create/references/issue-format.md`). While any item there is unticked, stop before step 3: name the open preconditions and send a notification via the **`ntfy-me`** skill with `--topic claude`, `--title "Precondition open"` and the body `#N: <open preconditions>`. Set or remove no label and post no comment; the checkboxes are the only state. A later run with every precondition ticked continues here.

### 3. Create feature branch

Ensure the main branch is checked out and up to date before branching:

```bash
git checkout main
git pull
git checkout -b feature/42-fix-login-redirect
```

Branch name: `feature/{issue-number}-{short-slug}`

### 4. Plan

Write a short plan from the issue: approach and files to touch. Keep it as long as the change needs; a one-line fix gets one line.

### 4a. Requirements and design

If the repo has `docs/requirements.md`, run the **forgejo-project-interview** skill in `update` mode with this issue number, after the plan exists and before implementing. It decides whether the `## Requirement` section of the issue adds, changes or drops a requirement and whether a design decision was made. The document changes belong in the same commit series as the code and end up in the same PR. For an issue that is not blocked it asks only before changing or dropping an existing requirement.

### 5. Evaluate clarity and check whether the issue is blocked

After the plan exists (step 4), check the issue's labels (fetched in step 2). An issue is blocked when it carries the `blocked` label, or, for issues created before the label existed, when its body has `Claude: Needs feedback first`.

**If blocked:**
- Show what blocks it: the latest comment that starts with `Blocked:`, or the open point in the body
- Present the plan (proposed approach, design decisions, steps) and how it depends on that open point
- Wait for the user's answer or corrections before proceeding
- Once the user has resolved it, remove the `blocked` label (`remove_issue_labels`) and continue to step 6

**If not blocked:**
- Assess whether the plan is clear enough to implement without asking the user
- **Clear** → proceed to implementation without pausing
- **Not clear** → commit what exists, push the branch, then explain to the user what is ambiguous and what decision is needed
- When in doubt, lean toward continuing. Only stop if implementation truly cannot proceed without a decision that only the user can make.

### 6. Implement

Follow the plan from step 4. Work through it in order without stopping for confirmation between steps. Implement only what is planned; mention anything extra at the end instead of building it.

When the line from step 2 names a subagent, run this step and step 7 in a subagent: `Agent` with `subagent_type: "general-purpose"`, `model` and `effort` set from the labels (each only when present). Give it the issue body, the plan, the branch and the repository path. It implements the plan, runs tests and lint and fixes failures, does not commit, and reports the changed files and the test results. Continue with step 8 here. If it reports failures it could not fix, treat that like step 5's "Not clear": commit what exists, push the branch and explain what is open.

### 7. Run tests and lint

Run the project's test and lint commands before committing. Fix failures before proceeding — do not ask the user whether to fix them.

### 8. Execute the "How to Test" scenarios

Re-read the **"How to Test"** section from the original issue (fetched in step 2). Execute every scenario the implementer runs (a step for Jan stays his) — use the available browser tools if the issue requires UI interaction. This is **mandatory**, not optional.

- If all your scenarios pass → proceed to commit
- If any of them fails → fix the issue, re-run tests and lint, then re-verify all your scenarios

Do not skip this step even if automated tests pass. Automated tests verify correctness; the "How to Test" scenarios verify that the feature works as the user intended.

**Tick the acceptance criteria you verified.** Run the check for every acceptance criterion whose verifier is the implementer. When a check passes, tick that criterion in the issue: read the body fresh with `get_issue_by_index`, change only the `- [ ]` of the verified lines to `- [x]`, write it back with `update_issue`. Which criteria are yours is defined in the issue format file named in step 2; leave every other one unticked, and never tick an item under `## Preconditions` or `## After merge`. A criterion you cannot run yourself that carries no marker is a defect in the issue: name it and do not tick it. When a check fails, fix the cause and run it again; a criterion with a failed check is never ticked and never skipped. Never tick a criterion without an executed check and its observed result.

Before committing, check once more whether the implementation forced a decision that the design documents (`docs/design.md`, `docs/services/`, `docs/roles/`) do not list yet. Add it via the `update` mode of **forgejo-project-interview**.

### 9. Commit and push

```bash
git add <files>
git commit -m "<message>"
git push -u origin feature/42-fix-login-redirect
```

### 10. Finish automatically, or hand over

Finish automatically by invoking the **forgejo-issue-finish** skill when all of these hold:

- every acceptance criterion without a marker is ticked
- tests and lint are green, and every "How to Test" scenario the implementer runs ran and passed
- the issue has no `blocked` label, no open question is left and no TODO from this change remains in the code
- the implementation does not deviate from the issue

Open `verified by <who>` criteria and `## After merge` items do not block (see the issue format file named in step 2).

In the final message, on both paths, list each ticked criterion with the check that was run and its result, each open post-merge check with who does it, and each `verified by <who>` criterion left for that person.

Otherwise send a notification via the **`ntfy-me`** skill and end here. Name the criteria left for the user in the body:

| Parameter | Value |
|-----------|-------|
| `--topic` | `claude` |
| `--title` | `Implementation pushed` |
| body | `Ready for your review: <open criteria>. Run /forgejo-issue-finish when done.` |

PR creation is then handled by `/forgejo-issue-finish` once the user has verified the implementation manually.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `list_repo_issues` | Browse open issues |
| `get_issue_by_index` | Read issue details or validate state |
| `list_issue_comments` | Read issue discussion |
| `remove_issue_labels` | Drop `blocked` once the open point is resolved |
