---
name: forgejo-release
model: sonnet
description: Use when releasing what has been merged to main in a Forgejo repository with a CHANGELOG.md. Trigger on phrases like "release", "cut a release", "deploy a new version", "bump the version", "tag a release", "write the changelog". Without a .release.md it writes a dated changelog entry and pushes to main. With a .release.md it follows the project's release instructions in that file (version bump, release tag, deploy check) around the changelog entry.
disable-model-invocation: false
---

# Forgejo Release

Releases everything merged to `main` since the last release: one changelog entry, one
push. Only changes to the product release; tooling and process changes wait for the next
release. **forgejo-pr-merge** calls it after every merge unless it was told `no-release`;
called on its own, it ships whatever was merged that way.

The repository decides what a release is:

| Repository has | Release |
|---|---|
| `CHANGELOG.md`, no `.release.md` | a changelog entry headed by today's date, pushed to `main`; nothing else |
| `CHANGELOG.md` and `.release.md` | the steps `.release.md` describes, around a changelog entry headed by the new version |

Optional argument: `patch` (default), `minor` or `major`. It is passed on to the version
bump `.release.md` describes and ignored without one.

## `.release.md`

The project's own release instructions, the way `.code-review.md` holds its review rules.
The skill reads the file and follows it. It says, for that project:

- how the current version is read and how the next one is derived, including a script to
  run and the files it changes (e.g. `bun run scripts/bump-version.ts <bump>` changing
  `package.json`)
- how the last release is found (e.g. the last commit that changed the version)
- which paths are product changes
- what marks a release once the changelog commit is on `main`: the pushed commit itself,
  or a tag the file says how to check and set
- how to verify the release afterwards, if at all (e.g. a deploy check)

When the file leaves a step open that the release needs, stop and ask instead of guessing.

The file cannot override the clean-tree check, the `--ff-only` pull, the ban on force
pushes, or the changelog entry through **update-changelog**. An existing release marker is
never moved.

## Steps

### 1. Check the repository

`CHANGELOG.md` must exist, otherwise stop: "This repository has no release machinery."

The working tree must be clean:

```bash
git status --porcelain --untracked-files=no
# any output → stop: "The working tree has uncommitted changes. Commit or stash them, then release again."
```

Run it on its own and read the output; it exits 0 either way.

### 2. Update main

```bash
git switch main
git pull --ff-only origin main
```

If the pull is not a fast-forward, stop and report it. Local `main` has commits that are
not on origin, and those would ship unreviewed.

Then read `.release.md` if it exists.

### 3. Find what is unreleased

With a tag or other separate marker in `.release.md`, check for a release to resume first.
Take the version of the top entry in `CHANGELOG.md` and check on origin whether it has its
marker, as the file says. A failed check → stop. No marker → find the commit that added
that entry, as the file says; no single commit, or one that is not on `origin/main` →
stop. Otherwise set the marker on it and stop without a new entry, saying that only a
pending marker was set. This resumes a release that stopped after its push, and it is how
the first release goes out (no marker yet, top entry `1.0.0`).

The last release is the last commit that marks one: without `.release.md` the last commit
that touched the changelog, with it the commit `.release.md` names.

```bash
last=$(git log -1 --format=%H -- CHANGELOG.md)   # without .release.md
git log --oneline "$last"..HEAD
```

No output → stop: "Nothing merged since the last release, nothing to release."

Only changes to the product earn an entry. Sort every commit by its diff
(`git show --stat <sha>`), not by its subject. With `.release.md` its product paths
decide. Without it, behaviour changes and bug fixes release; tooling and process (CI
workflows, `renovate.json`, linter and hook config, review rules, `docs/`) do not.

No product change → stop without writing: "Nothing since the last release changes the
product, no release." The commits stay unreleased and go out with the next release that
has one, so the changelog mentions them only if they are worth it there.

### 4. Bump the version

With `.release.md` only: derive the next version as the file says, running its script
with the bump type if it names one.

### 5. Write the changelog entry

Invoke the **update-changelog** skill: with the new version number with `.release.md`,
with today's date without it: !`date +%F` (if a placeholder stands there instead of a
date, run the command yourself; never take the date from context). It follows
the format the changelog already uses. It reads the commits from step 3 and writes one
entry covering all of them. The squash commits carry the PR titles and numbers; for the
motivation behind a change, read the PR with `get_pull_request_by_index`.

A line the caller hands over, such as the security note from **renovate-pr**, goes into
the entry as well.

### 6. Commit

With `.release.md`, add `CHANGELOG.md` and every file the version bump changed:

```bash
git add CHANGELOG.md <files from step 4>
git commit -m "release 🔧: Releasing <version> with <the reason in a few words>"
```

Without:

```bash
git add CHANGELOG.md
git commit -m "changelog 📝: <the reason in a few words>"
```

### 7. Push

```bash
git push origin main
```

A `pre-push` hook may build and test. If it fails, or the push is rejected, stop and
report the output; the commit stays local. Do not retry with `--force` and do not push
the commit through a branch or PR instead.

With a separate marker in `.release.md`, set it on the release commit once the push went
through. If that fails, stop and report it; the next release resumes from the changelog.

Without `.release.md` nothing is deployed. If the project has a manual deploy step, name
it in the final line and leave it to the user.

### 8. Verify

Only when `.release.md` describes a check: run it after the push. A failed check means
the release is not verified: say so in the final message, and do not report a successful
release.

## Related skills

| Skill | Use case |
|-------|----------|
| `forgejo-pr-merge` | Squash-merge an approved PR, then call this skill |
| `update-changelog` | Write the changelog entry for the new version or date |
