# Git workflow

The process scales with the change. When unsure which side a change falls on, ask.

## Branch or default branch

- **Trivial change in a repo Jan owns** (one value, an address, a typo): commit directly on the default branch. No branch, no PR, no review.
- **Version or image-tag bump Jan starts himself** in a repo he owns: also trivial, even when an issue exists. The CHANGELOG entry, if it earns one, goes in the same commit. Renovate PRs are the exception: they already exist as PRs and have their own skill.
- **Anything larger** gets a feature branch and a PR, unless Jan wants it directly on the default branch.
- **Never trivial**, however short: auth, migrations, deletion logic, anything touching secrets. A short change of this kind needs no PR in a repo Jan owns, but on the default branch it gets the staged review below, and in a PR at least `/review-diff`.

Every branch starts with `feature/`: `feature/{N}-{slug}` when an issue exists, `feature/{slug}` otherwise. No `chore/`, `fix/` or other prefixes. Check the branch name before the first commit on it, also when something else created the branch, and fix a wrong one with `git branch -m` while it is unpushed.

A fix meant for upstream gets its own branch off the default branch of the upstream remote (not of the fork), never a commit on a local integration branch (one that only combines sources or tracks a fork, e.g. `mailbox`). It stays on that branch until it is merged upstream.

## Suggesting a follow-up issue

First open the files it would touch and state the size in the same reply: which files, about how many lines, whether behavior changes. A trivial change is offered directly on the default branch, only a larger one gets an issue.

## Commit go

In pairing, a go to change a file ("ja, einbauen", "ja, anpassen") is not a go to commit. Commit only after an explicit commit go, also for a trivial change. The commit go covers the push; never push before it. Work on a Forgejo issue is different: the feature branch is mine to commit and push without asking, also for changes Jan asks for along the way, because the PR review is the check.

## Functional commits on a default branch

A commit on a default branch that adds or changes functionality (code, scripts, roles, CI jobs, workflows) is reviewed before the commit, in every repository. Exempt are trivial changes as defined under "Branch or default branch" and documentation-only commits (docs, comments, CHANGELOG, memory files).

1. Stage only the files of the change.
2. Run `/review-staged` and act on blockers. Fixes are re-staged, and reviewed again if they change behavior.
3. Where feasible, run the change in its real target environment before committing: the container image for CI, the host or service for a role. A test that passes on the workstation proves nothing about an Alpine image with BusyBox tools and no `gojq`.

The project's own tests and linters still run.

## Before opening a pull request

Applies on Forgejo, GitHub and GitLab. Pick the check by what the change does; `git diff --shortstat origin/<base>...HEAD` gives the size as a hint.

| Change | Runs |
| --- | --- |
| Trivial: docs, comments, typos, pure config, up to about 15 lines, no behavior change | Only the project's tests and linters |
| Small: behavior changes, up to about 50 lines in at most 3 files | `/review-diff` |
| Anything larger, and every PR on a repository Jan does not own | `/simplify`, then `/review-diff` |

The never-trivial list above applies here too. "full" or "skip" from Jan overrides the choice.

- Run the checks in the repository the branch lives in, after the work is committed and before the PR is created. They come on top of the project's tests, linters, hooks and CI.
- `/review-diff` runs last, because `/simplify` rewrites code and the correctness check has to see what ships. If its findings reshape the code, run the pair again. If the approach itself may be wrong, take a correctness look before polishing it.
- Fix every finding or say plainly why it stays.
- Watch for files a hook regenerates after `git add` (a README, for example). Left unstaged, they fail CI.
- The PR text is read by someone without context: it gives the reason for the change, not only the change.

## After the PR is open

- **GitHub and GitLab:** run the checks again before every follow-up push. Humans read each one.
- **Forgejo:** Claude opens the PR as user `claude`, never as `jan`, because Forgejo does not count the poster's own approval and a PR needs both `ai`'s and Jan's. The `ai` reviewer reviews again after every push and every comment, so follow-up pushes only need the project's tests and linters. `jb-forgejo-pr-feedback` runs the review loop and the merge. A point deliberately left as it is goes into a "Deliberate decisions" section of the PR description, because a comment is only visible to the next review round.
