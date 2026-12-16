# Staged review before committing functionality

Any commit on a default branch that adds or changes functionality (code, scripts, roles, CI jobs, workflows) goes through staging and `/review-staged` before the commit. Pushing follows the commit go.

Documentation-only commits (docs, comments, CHANGELOG, memory files) are exempt.

## How to apply

1. Stage the change: `git add` only the files of the change.
2. Run `/review-staged` on the staged set and act on blockers. Fixes are re-staged and reviewed again if they change behaviour.
3. Where feasible, run the change in its real target environment before committing: the container image for CI, the host or service for a role. A test that passes on the workstation does not prove it passes in the CI image (BusyBox vs. GNU tools, a missing package such as `gojq`).
4. Commit only after Jan's go. Push only after the commit go.

## Why

On 2026-12-16 a CI job was staged, committed and pushed without a run in its target image. Its shell tests needed GNU `touch` and `sed` and a missing `gojq`, which the Alpine image lacks. The review found `gojq`; the GNU-tools problem only appeared when the steps ran inside the container. Staging and reviewing first turns that into one fix before the push instead of a red CI run afterwards.

## Scope

Applies to every repository. Does not replace a project's own tests or linters, which still run.
