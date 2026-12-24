---
name: forgejo-pr-feedback
model: sonnet
effort: high
description: Use when reading review comments on a Forgejo pull request to understand received feedback, assess whether each comment is correct, estimate the effort to address it, and post a follow-up comment summarising what was fixed and what was not. Also runs the fix-push-rereview loop with the automated `ai` reviewer until the PR is approved, then waits for Jan's approval and merges. Trigger on phrases like "read PR comments", "check PR feedback", "what feedback did I get", "review comments on my PR", "what do the reviewers say", "assess PR review", "post review response", "reply to review comments", "work through the review", or "iterate until approved".
disable-model-invocation: false
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. Verify by checking that forgejo-mcp tools are listed. If not available: inform the user that the forgejo-mcp MCP server is not connected, and **abort immediately**. Do NOT attempt workarounds such as REST API calls, curl, or any other method — the MCP server is the only supported interface.

# Forgejo PR Feedback Reader

Reads all review comments on a Forgejo PR and helps the PR author understand, evaluate, and prioritize the feedback they received.

Two modes:

- **Assessment** (default) — steps 1–5 once, then step 6 when the user has worked on the feedback.
- **Loop** — used when `forgejo-pr-create` hands over a PR it just opened, or when the user asks to work through the review until it is approved. A PR without an `ai` review yet starts at L6. Otherwise steps 1–4 for the latest review, then the **Loop mode** section below, round after round. It ends with the merge, once `ai` and Jan have both approved.

## Workflow

### 1. Detect repo and select a PR

Derive owner and repo from git remote, never hardcode:

```bash
git remote get-url origin
# https://forgejo.home.janbaer.de/owner/repo.git → owner="owner", repo="repo"
```

List open PRs and ask the user which one to inspect — unless a PR number was given upfront:

```
list_repo_pull_requests(owner, repo, state="open")
```

### 2. Collect all feedback

Fetch every type of comment in parallel:

```
get_pull_request_by_index(owner, repo, index=N)      ← PR metadata + description
list_issue_comments(owner, repo, index=N)             ← general discussion comments
list_pull_reviews(owner, repo, index=N)               ← review summaries
```

For each review returned by `list_pull_reviews`, also fetch its inline comments:

```
list_pull_review_comments(owner, repo, index=N, id=<review_id>)
```

### 3. Get the diff for context

Retrieve the diff so inline comments can be evaluated against the actual code:

```
get_pull_request_diff(owner, repo, index=N)
```

### 4. Assess each comment

For every comment (general, review summary, and inline), produce an assessment with three parts:

**Validity** — Is this comment correct?
- `✅ Valid` — the concern is accurate and the suggestion would improve the code
- `⚠️ Partially valid` — the concern is real but the suggested fix may not be ideal
- `❌ Questionable` — the concern appears incorrect, subjective, or based on a misunderstanding — explain why

**Effort** — How much work would it take to address?
- `XS` — trivial (rename, typo, one-liner)
- `S` — small (< 30 min, isolated change)
- `M` — medium (1–3 hours, touches multiple places)
- `L` — large (> half a day, architectural or widespread change)

**Recommendation** — a one-sentence suggestion: address it, skip it, discuss it, or defer it.

### 5. Present the summary

Group the output into two sections:

**Review Summary**
A brief overview: how many comments were left, by whom, and the overall tone (approving, requesting changes, or mixed).

**Comment Breakdown**
Present each comment in this format:

```
[Reviewer] [file:line if inline]
> <quoted comment text (truncated to 2 lines if long)>
Validity: ✅ Valid | ⚠️ Partially valid | ❌ Questionable
Effort:   XS / S / M / L
→ <one-sentence recommendation>
```

Sort by: blocking issues first, then by effort (small first within each validity group).

End with a **prioritised action list** — a numbered list of the valid comments the user should address, ordered by impact vs effort.

In loop mode, skip this presentation and continue with **Loop mode**.

## Loop mode

The n8n review workflow posts a review as user `ai` when a PR opens and again after every push or comment, 60 s after things settle; a push and a comment within that window yield one review. It reads the PR description, its own latest review with the replies under its inline comments, and every comment or comment review posted since that review, and it weighs a justification in any of them. A comment on an already approved head starts nothing. Every review is binding: `APPROVED` or `REQUEST_CHANGES`, and every point under "Required changes" has to be fixed or convincingly declined.

The workflow also enforces the round limit, so this skill never counts rounds. When the last allowed round ends in `REQUEST_CHANGES`, the workflow posts a PR comment as `ai` starting with `**Review limit reached**` and notifies Jan itself. It posts the same comment again for any push after that. The `Review round N of 5` line in the review body is for humans; do not evaluate it.

Run the rounds below until a stop condition is hit. One round ends in at most one push or one comment, because every push and every comment costs a review round.

### L1. Take the latest `ai` review

The `ai` review with the highest `id` is this round's review; remember its `id` and `n`, the number of reviews on the PR so far (all users, dismissed and stale ones included). Assess it and its inline comments as in step 4, together with any human comments added since the previous round. Earlier `ai` reviews are settled: the latest one already reports on them in its "Previous Findings" section.

Check first whether a comment by `ai` starting with `**Review limit reached**` was created after this review's `submitted_at` (`list_issue_comments` with `since` set to that time). If so, stop and tell Jan in one line that the round limit is reached and the PR is his now, and that a PR comment `/reset-review` from him starts the `ai` reviewer from scratch, after which `/forgejo-pr-feedback <N> loop` picks the PR up again. Do not push and do not send an ntfy; the workflow already notified him.

### L2. On approval, wait for the CI, then hand over to Jan

If its state is `APPROVED`, check the CI of the PR's head commit first; the review is usually done before it. Read the statuses, wait and give up as in step 5 of `../jb-forgejo-pr-merge/SKILL.md` (only the CI part; a stop here never switches or deletes a branch). An empty list needs no second look here, since the review took longer than the statuses need to appear.

- **A job failed:** read its log: `list_workflow_runs(head_sha=<sha>)` for the run ID (the `#` number; the `target_url` holds the run number instead), `list_action_run_jobs` for the job ID, `get_action_job_logs`. If the PR caused it, fix it, push as in L5 and go to L6, because the push starts a new round. If it did not (runner, network, a job already red on the base branch), stop.
- **A job was cancelled, or is still pending after the last wait:** stop.

Each of these stops sends an ntfy (`--title "PR input needed"`, body `#N: CI job <name> <failed, cancelled or pending>`) and says the reason in one line.

With the CI green or absent, send an ntfy (`--title "PR approved by ai"`, body `#N: <PR title> waits for your approval`), say in one line that Jan's turn is next, and go to L7. Remaining nits in an approving review are not worth another round.

### L3. Sort every finding

First hold every "Required change" against the acceptance criteria of the issue the PR refers to (`get_issue_by_index`); a PR without `Refs #N` skips this check. A change that asks for more than a criterion does (a stricter check, more verification evidence, a case no criterion names) and is not a bug in what a criterion asks goes to **Decline**, whatever its validity or effort. The entry in "Deliberate decisions" cites the scope rule from the repository's `.code-review.md` and the criterion it goes beyond. Before the push or comment of L5, tell Jan in one line per point what is declined as out of scope; it becomes a fix only when he says so.

| Bucket | What goes in | Action |
|---|---|---|
| **Fix** | (`✅ Valid` or `⚠️ Partially valid` with an obvious better fix) with effort XS or S | Fix it without asking |
| **Decline** | Goes beyond the issue's acceptance criteria (see above), or contradicts a decision already recorded in the issue or in the PR description's "Deliberate decisions", and the record already says why | Add or sharpen the entry in "Deliberate decisions" without asking |
| **Ask** | `❌ Questionable` where declining is not already backed by a recorded decision; effort M or L; anything that would overturn a decision from the issue; any point where you are unsure which bucket applies | Ask Jan |

Jan wants to be asked only about the **Ask** bucket. Do not ask about fixes that are clearly right or about declines an existing decision already covers.

### L4. Ask once, bundled

If the **Ask** bucket is not empty, collect every item from this round into one question: finding, your assessment, what you would do. Use AskUserQuestion when the options are clear, one question per item, up to four; list any further items in the text. Send an ntfy (`--title "PR input needed"`, body `#N: <count> points to decide`) and wait for the answers before pushing anything. Items Jan decides to leave go into "Deliberate decisions" with his reason.

### L5. Fix, record, push once

1. Make the fixes. Fix only what the findings ask for; mention extras in the final line instead of adding them. Run the project's own tests and linters. Do not rerun `/simplify` and `/review-diff`; they ran before the PR was created.
2. Update the PR description with `update_pull_request`: keep the existing text, and add or update a `## Deliberate decisions` section with one bullet per declined point — the decision in bold, then the reason in a sentence or two. Do this **before** the push or comment, since the reviewer reads the description when it runs. The description is the durable record: a comment is only shown to the next round, so a decline that lives only in a comment can come back one round later.
3. Right before pushing or commenting, check again for a `**Review limit reached**` comment newer than the L1 review: the workflow posts it a few seconds after the review, so L1 may have looked too early. If it is there, stop as in L1 and leave everything unpushed.
4. If something was fixed, commit following the commit rules and push once. If nothing was fixed and only the description changed, do not push an empty commit. Post one PR comment with `create_issue_comment` instead that names each declined point and its reason in a sentence; the comment starts the next round. Do not do both, and do not answer each inline comment separately, since every comment starts its own round.

A commit Jan asks for while a review is running (a rename, a quick change) waits for that review. It goes out in the same push as that review's fixes, because a push in between starts a round that only repeats the running one.

### L6. Wait for the next review

The workflow waits 60 s before it starts and the review takes about as long again, so a review lands two to three minutes after the PR opens or the push. Wait in the background (`sleep 150`, Bash with `run_in_background: true`), then look for an `ai` review with an `id` above the one from L1; on a PR that had no `ai` review yet, any `ai` review counts.

Poll with `list_pull_reviews(limit=1, page=n+1)`, never with the full list: the API returns reviews oldest first, so an empty result means nothing new, and a full list costs thousands of tokens per poll. On a PR without any review yet, `n` starts at 0. Each hit is the next new review: count it into `n` and page on until the result is empty. Only an `ai` review with an `id` above the one from L1 ends the wait; a review by anyone else does not. If there is none, wait 90 s, then 150 s, then 210 s, and check again after each wait. After the fourth miss (about 10 minutes after the PR opened or the push), say in one line that no review arrived and stop.

When a new review is there, go back to L1.

### L7. Wait for Jan's approval

A PR needs both approvals, and Jan reviews in his own time. Wait in the background (`sleep 300`, Bash with `run_in_background: true`), then poll `list_issue_comments` with `since` set to the approved review's `submitted_at` and `list_pull_reviews(limit=1, page=n+1)` as in L6. If neither returns anything new, wait again. Otherwise check, in this order:

1. A `**Review limit reached**` comment by `ai`: stop as in L1.
2. A review by user `jan` with state `REQUEST_CHANGES`: stop and say in one line that Jan requested changes. Jan's changes are his to give; do not start fixing on a hunch.
3. An `ai` review with an `id` above the approved one (Jan pushed or commented, which starts a round): go back to L1.
4. Both approvals are current: the latest review by `ai` is `APPROVED` and its `commit_id` equals the PR's head SHA (`get_pull_request_by_index`, only now), the latest review by `jan` is `APPROVED`, and neither is `stale` or `dismissed`. Check the CI of that SHA once more as in L2, and go to L8 when it is green or absent. An approval from only one of them never merges.

Otherwise wait again. After 24 checks (about two hours), say in one line that Jan's approval is still missing and stop.

### L8. Merge

Invoke the **forgejo-pr-merge** skill for this PR, with the bump type Jan named, `patch` otherwise. Do not ask for confirmation: the two approvals are the confirmation. This automatic merge exists only for a PR whose approvals `ai` and `jan` have both given; when Jan calls the merge skill himself, it merges as he says. If the merge skill stops, relay its one-line reason and stop too.

### Stop conditions

- The PR is merged (L8), or the merge skill stopped (L8).
- A CI job failed for a reason outside the PR, was cancelled or did not finish in time (L2, L7).
- No new review arrived after four waits (L6).
- Jan's approval is still missing after 24 checks, or Jan requested changes (L7).
- A `**Review limit reached**` comment by `ai` newer than the latest review (L1, L5, L7).
- Jan says stop.

Loop mode posts no reply comments beyond the one decline comment in L5. Step 6 is for human reviewers and assessment mode.

### 6. Post a follow-up comment (after the user has worked on the feedback)

Once the user has addressed the items from the action list, offer to post responses that close the loop with the reviewers.

Before posting, ask the user for each item on the prioritised action list:
- Was it **fixed**? If yes, a brief note on what changed is enough.
- Was it **not fixed**? Ask why — common reasons: disagreed with the suggestion, deferred to a follow-up issue, too large in scope, intentional design decision.

**Replying to inline comments**

For each inline comment from a review, post an individual reply using `create_issue_comment`. Quote the original comment so the reviewer sees the context, then give a short response:

```markdown
> [reviewer] on `src/foo.ts` line 12: "This can be null — add a null check."

Fixed: added a null guard in `getUser`. ✅
```

or if not addressed:

```markdown
> [reviewer] on `src/bar.ts` line 34: "Extract this into a named constant."

Deferred: will address in the follow-up refactoring PR. ⏭️
```

Post replies for all inline comments, not just the ones that were fixed — reviewers appreciate knowing what happened to every point they raised.

**Overall summary comment**

After the inline replies, post one final summary comment using `create_issue_comment` with this structure:

```markdown
## Review Response

### ✅ Fixed

- **[short description of point]** — [what was changed / how it was resolved]
- …

### ⏭️ Not addressed

- **[short description of point]** — [reason: e.g. "Deferred — opened issue #N", "Intentional design: …", "Out of scope for this PR"]
- …
```

Only include sections that are relevant — omit "Not addressed" if everything was fixed, or "Fixed" if nothing was.

The goal of this comment is to respect the reviewer's time: it lets them see at a glance what changed and understand the reasoning behind anything that wasn't addressed, so they don't have to re-read the whole diff to figure out what happened.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `list_repo_pull_requests` | List open PRs to select one |
| `get_pull_request_by_index` | Read PR metadata (title, description, branches) |
| `list_issue_comments` | Read general discussion comments |
| `list_pull_reviews` | Read review summaries and their status; poll with `limit=1, page=n+1` |
| `get_issue_by_index` | Read the acceptance criteria of the issue the PR refers to (loop mode) |
| `list_pull_review_comments` | Read inline comments for a specific review |
| `get_pull_request_diff` | Get the diff to evaluate inline comment accuracy |
| `get_commit_statuses` | Check the CI result of the head commit (loop mode) |
| `list_workflow_runs`, `list_action_run_jobs`, `get_action_job_logs` | Find and read the log of a failed CI job (loop mode) |
| `create_issue_comment` | Post the follow-up review response comment |
| `update_pull_request` | Record declined points under "Deliberate decisions" (loop mode) |
