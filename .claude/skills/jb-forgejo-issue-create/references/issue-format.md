# Issue format

`forgejo-issue-create` owns this file. The other Forgejo skills refer to it instead of restating the rules.

## Checklist sections

An issue body has up to three checklist sections, in this order. A section without items is left out.

- `## Preconditions`: what Jan does before the work starts, such as creating a secret, a user or a repository. An item names what to create, never a value: its text ends up in a chat message and an ntfy. Only Jan ticks it. While one is unticked, the work does not start.
- `## Acceptance Criteria`: checked before the merge.
  - No marker: the implementer runs the check and ticks it.
  - `verified by <who>`: someone else checks it before the merge. It does not hold back the PR; the PR description lists it as open, and that person's approval of the PR is the check.
  - A step that lives on a host rather than in the repository (a cron job, an installed skill, a proxy route, an `.env` entry) always carries a marker and is written as "created and verified by <who>", never as "documented".
- `## After merge`: checks that only make sense once the change is live, such as a cron job's run hours later. Each item names who does it. Nothing here blocks the PR or the merge.

## Old issues

A criterion inside `## Acceptance Criteria` that ends with the marker `after merge` counts as an item under `## After merge`. New issues no longer use the marker.

## PR link

The PR body says `closes #N`, so the merge closes the issue. When the issue has `## After merge` items, it says `Refs #N` instead: the issue stays open until those checks are done.
