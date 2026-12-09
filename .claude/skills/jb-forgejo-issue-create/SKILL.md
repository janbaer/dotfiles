---
name: forgejo-issue-create
description: Use when creating a new issue on a Forgejo repository - guiding the user through structured questions about the issue type, severity, motivation, and testing approach before submitting. Trigger on phrases like "create issue", "file an issue", "open a ticket", "report a bug", or "add an issue".
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. Verify by checking that forgejo-mcp tools are listed. If not available: inform the user that the forgejo-mcp MCP server is not connected, and **abort immediately**. Do NOT attempt workarounds such as REST API calls, curl, or any other method — the MCP server is the only supported interface.

# Forgejo Issue Creation

Uses the `forgejo-mcp` MCP server to create issues on any Forgejo project.

## Workflow

### 1. Detect Repo

Derive owner and repo from git remote, never hardcode:

```bash
git remote get-url origin
# https://forgejo.home.janbaer.de/owner/repo.git → owner="owner", repo="repo"
```

### 2. Fetch Available Labels

Before asking any questions, list the repository's labels:

```
list_repo_labels(owner, repo)
```

Collect label names and their numeric IDs. Do not inspect issues for this: their bodies make the result huge.

> **Important:** Labels are passed to Forgejo as **numeric IDs**, not strings. Always resolve label names to IDs before creating the issue.

Every repository has Forgejo's default label set (`bug`, `enhancement`, `question`, …). Map IssueType `Bug` → `bug`, `Improvement` → `enhancement`, `Idea` → `idea`. `Idea`, `Future` and the Severity values get a label only where one with that name exists.

### 3. Explore the Issue with grill-me

When Jan calls the change small ("kleine Änderung", "direkt auf main", "nur schnell"), first name the minimal variant with its real size: the files it touches and the risk that makes it less trivial than it sounds. Anything beyond it is an optional addition with its own cost, never an equal alternative. Then Jan decides whether it needs an issue at all; if it goes directly on main, stop here. Tell grill-me the same: the minimal variant is the default, extras are add-ons with a cost.

If the repository has a `docs/project.md`, read its Constraints section first: it holds the project's threat model and what is out of scope. Without one, the scope is Jan's homelab: everything runs on his home network for him alone, and only `myhomepage` is reachable from the internet. An attacker from inside is possible but not the default case. A script runs one at a time; a service that answers requests over the network gets concurrent ones.

Invoke the `grill-me` skill to deeply explore the topic before collecting the formal fields. Tell it:

> "We are gathering context for a Forgejo issue. Do NOT ask at the end whether to create a Forgejo issue — that will be handled automatically after this interview."

Use the interview to surface the intent, motivation, design decisions, and acceptance criteria. Ask about an edge case only when it is realistic under those constraints, such as an input Jan actually produces or a failure that has happened before. This context will inform the answers to the structured questions below.

### 4. Ask Structured Questions

Use the `AskUserQuestion` tool to collect each field **one at a time**, in the order below. For fields with predefined options, present them as a selection list. For free-text fields, ask an open question.

**Field order:**

1. **Description** *(free text)* — "What is the issue about?" *(the title will be derived from this)*. The body's first sentence states the intent: what Jan wants to achieve, before any detail of how.
2. **IssueType** *(single select)* — `Bug` / `Improvement` / `Idea` / `Future`
3. **Severity** *(single select)* — `Minor` / `Medium` / `High` / `Critical`
4. **Motivation** *(free text)* — "Why does this matter? What problem does it solve?"
5. **Requirement** *(free text)* — only if `docs/requirements.md` exists in the repo, otherwise skip it. "Which requirement does this serve? Give the IDs (R3, R7), `New: <one sentence>` for a requirement that does not exist yet, or `None`." Show the existing requirements as a short list to choose from. Only the reference goes into the issue, never the text of an existing requirement: two copies drift apart.
6. **Preconditions** *(free text)* — "What do you have to do before the work can start?" A secret, a user or a repository to create; `None` when there is nothing.
7. **Acceptance Criteria** *(free text)* — "What checks must be fulfilled before this issue can be accepted? List them one per line. Which checks only make sense once the change is live, and who does them?" The second answer becomes `## After merge`.
   A criterion describes what Jan sees or does, not internal robustness: byte-exact preservation, atomicity, lists of exotic inputs, provoked error paths and extension points stay out unless the constraints call for them. A small change gets about 3 to 5 criteria; more is a sign the issue should be split or trimmed.
   A secret criterion names only the place the service reads the secret from (its vault), never a private store such as Gopass. A criterion about measured values or device data names only what the research has shown to exist, per device type; a value the research did not confirm stays out.
   Which section an item goes to and how its verifier is marked is defined in `references/issue-format.md`.
8. **How to Test** *(free text)* — "How can this be verified once implemented?"
   Split the steps by who runs them (implementer or Jan). Every test, live ones included, passes before the merge, because a fix after the merge needs another PR. A check that can only run after the merge is an item under `## After merge`, not a test step.
9. **Hermes** *(single select)* — `Assign to hermes-agent` (Hermes implements it and opens the PR without asking) / `Leave for Claude`
10. **Ready** *(single select)* — only when the issue is left for Claude. `Ready` (Claude can start right away) / `Blocked` (an answer, a decision or another issue is still open; ask what, in one or two sentences)

**The Ready field (#10) is mandatory for every issue left for Claude.** `Blocked` sets the `blocked` label and posts what is open as a comment; `Ready` sets no label. Nothing goes into the body. An issue assigned to hermes-agent is never blocked: the assignment already means "start now", and an issue Hermes cannot start right away is not assigned to it. To hand an existing blocked issue to Hermes later, remove `blocked` first, then assign it.

Offer `Assign to hermes-agent` only when every check below passes. Otherwise skip #9, leave the issue for Claude, and say in one line which check failed.

- **Clear:** the issue has no open question, and the Requirement field is `None` or a reference to an existing ID (a `New:` requirement needs Jan). Hermes can ask for feedback, but an issue that depends on it is not ready.
- **Testable by Hermes:** every acceptance criterion has a check Hermes can run unattended in its worktree, such as a command, a test, an exit code or an HTTP status, and "How to Test" is a list of such commands. A database or an external service is fine when it can be mocked. A browser, a visual check, a human review, or anything that only exists on a host (a cron job, a proxy route, an `.env` entry, a restart) fails this. Special infrastructure counts as host state.
- **No preconditions:** the Preconditions field is `None`. A step Jan has to do first means Hermes cannot start right away.
- **Agent files:** no acceptance criterion requires editing `CLAUDE.md`, `AGENTS.md` or anything under `.claude/`. Hermes is not allowed to touch them, and without this check it ships the PR with the criterion open. When the change needs such an edit, drop that point from the criteria and tell Jan it gets done at merge time.

The number of files, new dependencies and the like do not matter. A change to Hermes' own scripts or prompts is allowed too: it happens in a worktree and only takes effect after the merge, which needs two approvals.

When a check fails on a criterion Jan wants to keep for Hermes, name it and let him rewrite it, then check again.

### 5. Map Answers to Label IDs

Match the IssueType and Severity answers to numeric label IDs from step 2, and add the ID of `blocked` when field #10 is `Blocked`.

- If a matching label exists → use its numeric ID
- If no matching label exists → skip it (do not invent label names or IDs)

The `model/` and `effort/` labels are mapped in step 8, once the review has proposed them and Jan has confirmed them in the preview.

### 6. Review the Draft with Another Model

Before the preview, hand the drafted issue to a subagent on a model other than the one running this session (the system prompt names it): `Agent` with `subagent_type: "general-purpose"` and an explicit `model`, because a fresh agent inherits yours by default.

| This session runs on | Reviewer `model` |
| --- | --- |
| `sonnet`, `haiku` | `opus` |
| `opus` | `fable` |
| `fable` | `opus` |
| any other (for example a versioned ID) | a model of a different family than your own |

Write the draft body to a scratchpad file and give the subagent that path plus the repository and the files the issue names. Give it the draft, not your reasoning or your conclusion, so it forms its own view. Tell it to stay read-only, to read the Constraints in `docs/project.md` when the file exists, to check the issue's claims against the code, and to report what is wrong, unclear, unverifiable or too large, each with a concrete failure scenario and the file behind it, ranked by severity, with unverified claims marked. It also names criteria that can be dropped because they cost more than they protect in this project.

In the same turn, run the `forgejo-issue-review` skill on the draft; skipping this step skips both reviews. It asks a different question: what a maintainer would complain about in the straightforward implementation, such as content hard-coded in source or an existing mechanism the ticket ignores. The two reviews overlap little. Show Jan its findings and let him pick which become acceptance criteria or preconditions; the default is none. You write the picked ones into the draft, the skill never edits it. Its last line is a model and effort proposal; carry it into the preview.

Weigh the findings yourself: fold in a finding only when it is valid and worth its cost under the project's constraints, apply the proposed drops you agree with, and say in the preview in one line which findings you took and which you did not. Several drafts created together go to one subagent.

A trivial issue skips this step: one file, a few lines, nothing touching auth, deletion or secrets. Propose model and effort yourself from `~/Projects/dotfiles/.claude/mods/model-router/criteria.json` and say in the preview that the review was skipped as trivial. An explicit "review" from Jan runs it anyway, an explicit "skip" omits it for any issue.

### 7. Confirm Before Creating

Before calling `create_issue`, show the user a preview of the issue:

```
**Title:** {derived title}
**Labels:** {IssueType}, {Severity}, {blocked, if field #10 is Blocked}
**Model / Effort:** {model} / {effort} (proposed by the review)
**Assignee:** {hermes-agent | none}
**Body:**
{full rendered body}
```

Ask: "Does this look right? Shall I create the issue?" Jan may change the model or the effort here.

Before every preview, run the Hermes checks of step 4 again on the draft as it stands, since the review or a change Jan asks for can add a precondition. When one fails, drop the assignment, ask field #10 if it has no answer yet, and take the labels from that answer.

Only proceed if the user confirms. If they want changes, update the relevant fields and re-show the preview.

### 8. Create the Issue

Build the issue body using **exactly** this template — do not add extra sections like "Steps to Reproduce" or "Expected Behavior". The checklist sections follow `references/issue-format.md`.

```markdown
## Description

{Description}

## Motivation

{Motivation}

## Requirement

{Requirement — omit this whole section if docs/requirements.md does not exist}

## Preconditions

{Preconditions — markdown checklist, one item per line: `- [ ] item`}

## Acceptance Criteria

{AcceptanceCriteria — formatted as a markdown checklist, one item per line: `- [ ] item`}

## After merge

{post-merge checks — markdown checklist, each naming who does it}

## How to Test

{HowToTest}
```

The model and effort proposal from step 6, as confirmed in step 7, becomes two labels: `model/<value>` and `effort/<value>`. The values come from `~/Projects/dotfiles/.claude/mods/model-router/criteria.json` (`model.criteria`, `effort.criteria`) and are not listed here. These two groups are exempt from step 5's skip rule: create a missing one with `create_repo_label` and `exclusive=true`, so an issue carries at most one value per group. A label that already exists but shows `exclusive: false` in the step 2 listing is set exclusive with `edit_repo_label` before it is used. When Jan skipped the review, there is no proposal: leave out the preview line and both labels.

| Group | Color | Description |
| --- | --- | --- |
| `model/` | `#5319e7` | Model forgejo-issue-implement runs the implementation on |
| `effort/` | `#fbca04` | Effort forgejo-issue-implement runs the implementation with |

Create missing labels first, then the issue with all labels in one call. The assignee is set afterwards on the new issue number:

```
create_repo_label(owner, repo, name="model/<value>", color, description, exclusive=true)   # only if missing, same for effort/
create_issue(
  owner, repo,
  title="{concise title derived from Description}",
  body="<body from template above>",
  labels="<comma-separated IDs from step 5, including model/ and effort/>"
)
create_issue_comment(owner, repo, index=N, body="Blocked: <what is open>")   # only if Blocked
update_issue(owner, repo, index=N, assignee="hermes-agent")   # only if assigned to Hermes
```

The assignment is what triggers Hermes. If `update_issue` fails, tell Jan: the issue exists but Hermes will not pick it up.

### 9. Ask Whether to Implement

If the issue is assigned to `hermes-agent`, stop here: Hermes picks it up. If it is `blocked`, stop here too: it is not ready.

Otherwise, always ask the user:

> "Issue #{N} created. Would you like to implement it now?"

Present two options:
- **Yes** → invoke the `forgejo-issue-implement` skill, passing the issue number
- **No** → stop; the workflow is complete

Do NOT start implementing unless the user explicitly selects Yes.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `create_issue` | Create the new issue |
| `list_repo_labels` | Discover label names and IDs |
| `create_repo_label` | Create a missing `model/` or `effort/` label |
| `edit_repo_label` | Make an existing `model/` or `effort/` label exclusive |
| `create_issue_comment` | Say what blocks a `blocked` issue |
| `update_issue` | Assign `hermes-agent` after creation |
