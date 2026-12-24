---
name: forgejo-pr-merge
model: sonnet
description: Use when merging (closing) a Pull Request on a Forgejo repository via squash commit. Trigger on phrases like "merge this PR", "merge a PR", "close this PR", "close the PR", "merge PR #N", "squash and merge", or "land this PR". Always use this skill when the user wants to merge or close a PR — even if they don't explicitly say "squash".
disable-model-invocation: false
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. Verify by checking that forgejo-mcp tools are listed. If not available: inform the user that the forgejo-mcp MCP server is not connected, and **abort immediately**.

# Forgejo PR Merge

Merges a Pull Request using a squash commit, cleans up the branch locally and then
releases it with the **forgejo-release** skill, which alone owns the version bump and the
changelog, and deploys the changed parts where the project says how. This skill never
touches `CHANGELOG.md`. The release is skipped with
`no-release`, so several PRs can land before one deploy.

Optional arguments: the PR number, `patch` (default), `minor` or `major` for the bump,
and `no-release`.

## Steps

### 1. Detect repo

```bash
git remote get-url origin
# https://forgejo.example.com/owner/repo.git → owner="owner", repo="repo"
```

### 2. Determine which PR to merge

**If a PR number was passed as an argument** — use it directly.

**If on a feature branch** — check whether a PR exists for the current branch:

```bash
git branch --show-current
```

```
list_repo_pull_requests(owner, repo, state="open")
```

Look for a PR whose `head` matches the current branch. If found, use it.

**If no PR can be determined from context** — list open PRs and ask the user to pick one:

```
list_repo_pull_requests(owner, repo, state="open")
```

Show: `#N — <title> (<head> → <base>)` and wait for selection.

### 3. Read PR details

```
get_pull_request_by_index(owner, repo, index=N)
```

Note the **base branch** — this is where the squash commit will land. It is usually `main` or `master`, but may be another feature branch. Confirm with the user if it looks unexpected (e.g. not `main`/`master`).

Show the user a short summary:

```
PR #N: <title>
<head> → <base>
<PR URL>
```

**Ask for confirmation only if the PR is ambiguous.** Do not ask if the user passed a PR number, selected one from the list, or if the current branch matches exactly one open PR. Ask if several open PRs could be meant, for example when the branch matches none and the user named none. If asking: "Merge this PR?" and wait for confirmation. The merge method is fixed (squash), so never ask about it.

### 4. Test the PR on top of the base

Other PRs may have landed on the base since this branch was created. A local rebase
puts the branch on top of them, so the tests run on the code that will actually land.
The rebased branch is **never pushed**: a push changes the PR head, the approval goes
stale and Forgejo refuses the merge, and the review workflow starts another round.

The working tree must be clean, since the head branch gets checked out here:

```bash
git status --porcelain --untracked-files=no
# any output → stop: "The working tree has uncommitted changes. Commit or stash them, then merge again."
```

Run this on its own and read the output. It exits 0 either way, so chaining it with
`&&` never stops anything. Untracked files are ignored: they survive the checkout and
the rebase untouched.

The head branch may not exist locally (a PR from another author), so check it out from origin:

```bash
git fetch origin <base-branch> <head-branch>
git log --oneline origin/<head-branch>..<head-branch> 2>/dev/null
# any output → stop: "The local <head-branch> has commits that are not on origin. Push them and wait for the review, or drop them, then merge again."
git switch <head-branch>
git reset --hard origin/<head-branch>
git rebase origin/<base-branch>
```

The reset aligns a stale local copy with the PR as it was reviewed. When the branch does
not exist locally, `git switch` creates it from origin and the `git log` check prints nothing.

**On a conflict, never resolve it.** Run `git rebase --abort`, switch back to the base
branch and stop: "PR #N conflicts with <base>. Rebase it on the branch, then merge again."
The conflict goes back to whoever wrote the PR.

```bash
git rev-parse HEAD origin/<head-branch>
# same SHA → the rebase changed nothing, skip the tests
```

Otherwise take the test command from the project: its `CLAUDE.md`, or the `test` script
in `package.json` (for howcani: `bun test --isolate`). If they fail, switch back to the
base branch and stop: "PR #N fails its tests after rebasing onto <base>." No merge.

When this step stops after the reset, also run `git branch -D <head-branch>` after
switching back. The local branch then only holds the throwaway rebase, and the check above
would otherwise trip over it on the next run. A stop before the reset (dirty tree, commits
not on origin) never deletes the branch: it may hold the only copy of that work.

A project without tests is fine: skip this step and mention it in the final summary.

### 5. Check the CI and the approval

CI first: waiting for it takes minutes, and the approval has to be current after that.

```
get_commit_statuses(owner, repo, sha=<full head SHA of the PR>, limit=50)
```

Use the head SHA from Forgejo, not the local rebase. The list is newest first with several
entries per `context`, so only the first entry of each `context` counts. Ignore contexts
whose `target_url` is not an Actions run (`renovate/stability-days`).

| Result | Action |
|---|---|
| All `success` or `skipped` | Go on |
| Any `failure` or `error` | Stop and name the job. The description "Has been cancelled" means the run was cancelled, not that the job failed; say so. |
| Any `pending`, none failed | Wait in the background (`sleep 120`, Bash with `run_in_background: true`) and check again, at most 10 times. Then stop and name the jobs still pending. |
| No statuses | Right after a push they may not exist yet: wait 30 s and check once more. Still none means the repo has no CI for this PR. Go on and mention it in the final summary. |

```
list_pull_reviews(owner, repo, index=N)
```

At least one review must be `APPROVED`, neither `stale` nor `dismissed`, no matter who
gave it: `ai` reviews most PRs, but skips Renovate's, which Jan approves himself. No
reviewer's latest review may be `REQUEST_CHANGES`.

Otherwise stop and say what is missing: no approval yet, or the branch moved after it.
Do not push, comment or retry the merge to get past it.

When this step stops and step 4 checked out the head branch, switch back to the base
branch and run `git branch -D <head-branch>`. If step 4 was skipped, leave the branch
alone: nobody checked it for unpushed commits.

### 6. Merge with squash commit

```
merge_pull_request(
  owner, repo,
  index=N,
  style="squash",
  title="<title> (#N)",
  delete_branch_after_merge=true
)
```

The squash commit lands on the base branch, so its title follows the commit format of
`commits.md`: `{component} {emoji}: {message} (#N)`. When the PR title already has that
shape, use it as is. Otherwise prefix it: the component is the top-level area of the
changed files (`git diff --name-only` of the PR; in dotfiles `.claude/` is `claude`), the
emoji the type of the change. A PR title written from an issue title usually lacks both.

Passing `delete_branch_after_merge=true` lets Forgejo delete the remote branch server-side. Forgejo also closes the PR and, if the PR body carries a closing keyword for it, the linked issue.

### 7. Clean up local branch

Switch to the base branch and delete the feature branch locally:

```bash
git checkout <base-branch>
git pull
git branch -D <head-branch>
```

Force-delete (`-D`) is used because the squash commit rewrites history and git won't consider the local branch "fully merged".

### 8. Release

Only when the base branch is `main` or `master` and `CHANGELOG.md` exists. Invoke the
**forgejo-release** skill with the bump type (`patch` unless the user said otherwise).
It follows the project's `.release.md` if there is one, and releases everything merged
since the last release, so a PR merged earlier with `no-release` goes out with this one.

With `no-release`, skip this and end with one line that the change is merged but not
released, and that `/forgejo-release` deploys it.

### 9. Deploy what the merge changed

Only when the project's `CLAUDE.md` or `README.md` says how a merged change reaches its
hosts (in `ansible-homelab`: a `provision.sh` run per changed service). Derive the parts
to deploy from `git diff --name-only <merge-sha>^ <merge-sha>`, deploy each of them and
check that it works, the way the project's own rules ask for. No confirmation: a deploy
that verifies the merged change is part of the work. End with one line per deployed part
and its result. A part that cannot be deployed now (host down, a step only Jan can do) is
named in that list as open, never left out.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `list_repo_pull_requests` | List open PRs when none is specified |
| `get_pull_request_by_index` | Read PR details (title, head, base, body) |
| `get_commit_statuses` | Check the CI result of the head commit |
| `list_pull_reviews` | Check the approval is not stale |
| `merge_pull_request` | Squash-merge the PR |

## Related skills

| Skill | Use case |
|-------|----------|
| `forgejo-release` | Bump the version (if versioned), write the changelog and push to `main` |
