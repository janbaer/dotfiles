---
name: forgejo-release
model: sonnet
description: Use when releasing what has been merged to main in a Forgejo repository with a CHANGELOG.md, with or without versioning (scripts/bump-version.ts or .release.md). Trigger on phrases like "release", "cut a release", "deploy a new version", "bump the version", "tag a release", "write the changelog". With versioning it bumps the version, writes the changelog entry for every change since the last release and pushes to main, which starts the image build and deploy. Without versioning it writes a dated changelog entry and pushes to main; deploying stays a separate step. With a .release.md it reads the version and sets the release marker, such as a vX.Y.Z git tag, with the commands the file names.
disable-model-invocation: false
---

# Forgejo Release

Releases everything merged to `main` since the last release: one changelog entry, one
push, and with versioning one version bump. Only changes to the product release; tooling
and process changes wait for the next release. **forgejo-pr-merge** calls it after every
merge unless it was told `no-release`; called on its own, it ships whatever was merged
that way.

Three modes, decided by the repository:

| Mode | When | Entry is headed by | Bump |
|---|---|---|---|
| Versioned | `scripts/bump-version.ts` exists | the new version | yes |
| Changelog only | no `scripts/bump-version.ts`, but `CHANGELOG.md` exists | today's date | no |
| Release file | `.release.md` exists (wins over the script) | the new version | as the file says |

Optional argument: `patch` (default), `minor` or `major` for the bump. Ignored in
changelog-only mode.

## `.release.md`

Release rules for a repository that does not follow the `package.json` convention, under
three `##` headings, the only ones the skill knows. Each section names the commands; the
skill runs them as written.

| Section | Says |
|---|---|
| `Version source` | how to read the current version and its commit from origin, and how `patch`, `minor` and `major` derive the next one |
| `Release marker` | what marks a release (e.g. a pushed tag `vX.Y.Z`), how to check on origin whether a version has one, how to find the commit that added a version's changelog entry, and how to set the marker on a commit |
| `What releases` | which paths are product changes |

The file cannot override the clean-tree check, the `--ff-only` pull, the ban on force
pushes, or the changelog entry through **update-changelog**, headed by the new version. An
existing marker is never moved.

## Steps

### 1. Check the repository

`CHANGELOG.md` must exist, otherwise stop: "This repository has no release machinery."
Its presence alone is enough; `scripts/bump-version.ts` only selects the versioned mode.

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

If `.release.md` exists, read it now. Its `##` headings must be exactly `Version source`,
`Release marker` and `What releases`. Any other heading → stop: "`.release.md` has an
unknown section: <heading>. Nothing was released."

### 3. Find what is unreleased

With `.release.md`, check for a release to resume first. Take the version of the top
entry in `CHANGELOG.md` (none there and no marker exists yet → stop and ask for the first
version) and check on origin whether it has a marker, as `Release marker` says. A failed
check → stop.

No marker → find the commit that added that entry, as `Release marker` says. No single
commit, or one that is not on `origin/main` → stop. Otherwise set the marker on it and
stop without a new entry, saying that only a pending marker was set. This resumes a
release that stopped after its push, and it is how the first release goes out (no marker
yet, top entry `1.0.0`). Commits after that commit go out with the next release.

The last release is the last commit that marks one:

```bash
# versioned: the last commit that changed the version in package.json
last=$(git log -1 --format=%H -G'"version"' -- package.json)
# changelog only: the last commit that touched the changelog
last=$(git log -1 --format=%H -- CHANGELOG.md)
# .release.md: the commit of the current version, as Version source says; fails → stop

git log --oneline "$last"..HEAD
```

No output → stop: "Nothing merged since the last release, nothing to release."

Only changes to the product earn an entry. Sort every commit by its diff
(`git show --stat <sha>`), not by its subject:

| Releases | Does not release |
|---|---|
| Behaviour changes and bug fixes: application code (`src/`), content and assets (`content/`, `public/`), runtime dependencies in `package.json` and `bun.lock`, `Dockerfile` | Tooling and process: CI workflows, `renovate.json`, linter and hook config, review rules, `docs/`, devDependencies only |

With `.release.md`, its `What releases` section alone decides, for Renovate PRs too; the
table and the next paragraph do not apply.

A Renovate PR that bumps a runtime dependency releases; one that only touches
devDependencies does not.

No commit in the left column → stop without writing: "Nothing since the last release
changes the product, no release." The commits stay unreleased and go out with the next
release that has one, so the changelog mentions them only if they are worth it there.

### 4. Bump the version

Versioned mode only; skip in changelog-only mode.

```bash
bun run scripts/bump-version.ts <patch|minor|major>   # patch unless the user said otherwise
```

With `.release.md`, run no script and change no file: derive the next version from the
current one as `Version source` says.

### 5. Write the changelog entry

Invoke the **update-changelog** skill: with the new version number in versioned mode, with
today's date in changelog-only mode (take it from `date +%F`, never from context). It
follows the format the changelog already uses, so an existing date-grouped file stays
date-grouped. It reads the commits from step 3 and writes one entry covering all of them.
The squash commits carry the PR titles and numbers; for the motivation behind a change,
read the PR with `get_pull_request_by_index`.

With `.release.md`, pass the new version number as in versioned mode.

A line the caller hands over, such as the security note from **renovate-pr**, goes into
the entry as well.

### 6. Commit

Versioned:

```bash
git add package.json CHANGELOG.md
git commit -m "release 🔧: Releasing <version> with <the reason in a few words>"
```

Changelog only:

```bash
git add CHANGELOG.md
git commit -m "changelog 📝: <the reason in a few words>"
```

With `.release.md`: as versioned, but `git add CHANGELOG.md` only.

### 7. Push

```bash
git push origin main
```

The `pre-push` hook builds and tests. If it fails, or the push is rejected, stop and
report the output; the commit stays local. Do not retry with `--force` and do not push
the commit through a branch or PR instead.

With `.release.md`, set the marker on the release commit once the push went through, as
`Release marker` says. If that fails, stop and report it; the next release resumes from
the changelog.

Changelog-only mode does not deploy. If the project has a manual deploy step, name it in
the final line and leave it to the user.

### 8. Verify the deploy

Versioned mode, and only when `package.json` has a `check:deploy` script: run
`bun run check:deploy` right after the push. It waits up to ten minutes until the live
service reports the new version on the pinned runtime and exits 0. A non-zero exit means
the release is not verified: say so in the final message,
and do not report a successful release.

Without the script, skip this step. With `.release.md`, skip it too.

## Related skills

| Skill | Use case |
|-------|----------|
| `forgejo-pr-merge` | Squash-merge an approved PR, then call this skill |
| `update-changelog` | Write the changelog entry for the new version or date |
