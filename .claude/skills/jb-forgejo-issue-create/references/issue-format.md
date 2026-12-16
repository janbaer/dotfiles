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

## Writing criteria and How to Test

A criterion describes what Jan sees or does, not internal robustness: byte-exact preservation, atomicity, lists of exotic inputs, provoked error paths and extension points stay out unless the project's constraints call for them. A small change gets about 3 to 5 criteria; more is a sign the issue should be split or trimmed.

A secret criterion names only the place the service reads the secret from (its vault), never a private store such as Gopass. A criterion about measured values or device data names only what the research has shown to exist, per device type; a value the research did not confirm stays out.

How to Test: split the steps by who runs them (implementer or Jan). Every test, live ones included, passes before the merge, because a fix after the merge needs another PR. A check that can only run after the merge is an item under `## After merge`, not a test step.

## Old issues

A criterion inside `## Acceptance Criteria` that ends with the marker `after merge` counts as an item under `## After merge`. New issues no longer use the marker.

## PR link

The PR body says `closes #N`, so the merge closes the issue. When the issue has `## After merge` items, it says `Refs #N` instead: the issue stays open until those checks are done.
