---
name: renovate-pr
description: Use when working through Renovate PRs on a Forgejo repository: list the open ones, pick one, merge it and do the follow-up the repo asks for, such as a backup and a provisioning run. Takes an optional PR number; without one it lists the open Renovate PRs to pick from.
disable-model-invocation: true
---

## Pre-requisites

- forgejo-mcp server must be available and successfully connected. If not: tell the user and **abort immediately**.

# Renovate PR

Takes one Renovate PR through the checks, merges it with a squash commit and then does what the repo's `.renovate-merge.md` says. The checks in steps 3 to 5 are the same everywhere. What happens before and after the merge differs per repo and lives in that file. The conversation with Jan is in German.

Optional argument: the PR number.

## Steps

### 1. Detect repo

```bash
git remote get-url origin
```

Take owner and repo from the URL.

Read `.renovate-merge.md` in the repo root. If it is missing, ask what should happen before and after a merge. Do not guess. The file may add to the checks below, make them stricter, or replace the merge with another outcome. It may not skip a check.

The file has up to three `##` sections: `Before the checks` (do it now), `Before merge` (step 6) and `After merge` (step 8). A missing section means there is nothing to do at that point. Any other `##` heading means the file and this skill have drifted apart: stop and tell Jan.

### 2. Pick the PR

**With a PR number:** `get_pull_request_by_index`. The head branch must start with `renovate/`, otherwise stop: "PR #N is not a Renovate PR."

**Without:** `list_repo_pull_requests(state="open")`, keep only head branches starting with `renovate/`. If the file asks for it, add the entries under "Pending Approval" from the Dependency Dashboard issue. They have no PR yet.

PR bodies carry release notes and can be large, so the result may land in a file. Read only what the list needs from it with a short Python snippet.

- None: say that there are no open Renovate PRs and stop.
- Otherwise show one Markdown table with the columns `#`, `Paket`, `Änderung`, `Typ`, `Status`:
  - `Paket` and `Änderung` come from the update table in the PR body (`old` → `new`), not from the title. A grouped PR shows the number of packages in `Änderung` and the highest type in `Typ`.
  - `Typ` is Patch, Minor or Major. If it cannot be told, show Major.
  - `Status` is `Konflikt` if the PR is not mergeable, otherwise `ok`. A dashboard entry shows `Dashboard`.
  - Sort by type (Patch, Minor, Major), then oldest first.
- The user answers with the number. Conflicting PRs stay selectable.
- Exactly one: do not take it automatically, ask for a short confirmation.

### 3. Conflict test and merge result

This step pushes nothing. If the repo file asks for a rebase of the branch, it happens in `Before merge`; the branch is then foreign to Renovate, which stops maintaining it, so merge it right after the deploy.

```bash
git fetch origin <base> <head>
git merge-tree --write-tree origin/<base> origin/<head>
```

Exit code 1 means a conflict. Stop: "PR #N conflicts with <base>. Renovate has to rebase it." Never resolve it.

Exit code 0 prints the tree of the merge result on its first line. Every test the file's `Before merge` section asks for runs on that merge result, not on the PR head: the head is based on the `<base>` of Renovate's last rebase, and only the merge result shows the update together with the current `<base>`. Turn the tree into a throwaway commit and check it out detached, with a clean working tree:

```bash
c=$(git commit-tree <tree> -p origin/<base> -p origin/<head> -m "renovate merge result")
git checkout --detach "$c"
```

Return to the previous branch after the tests. The squash merge in step 7 still goes through Forgejo; the throwaway commit is never pushed.

### 4. CI

`list_workflow_runs(head_sha=<PR head sha>)`. No runs: continue. Any run that is not `success`: stop and name it.

### 5. Release notes

- **Patch:** continue.
- **Minor:** read the release notes in the PR body, or on the project's release page if the body has none. Stop only if they name a breaking change or a config change that needs work here, and show it.
- **Major:** read them the same way, summarise the breaking changes and always ask before merging.

### 6. Before the merge

Do what the `Before merge` section of the file says, literally. It may deploy the PR before the merge. If it ends with a verdict other than going on to the merge, follow that and stop here.

### 7. Merge

```
merge_pull_request(
  owner, repo, index=N,
  style="squash",
  title="<component> 🔧: Bumping <image> to <version> (#N)",
  delete_branch_after_merge=true
)
```

The component is the directory name under `services/` that `list_pull_request_files` shows. For changes outside `services/` it is `renovate`. If it is not clear, ask. No release.

No `CHANGELOG.md` entry for a routine bump. A security fix always gets one, also when the affected feature is not used here: one line under the repo's existing format naming the package, the new version and the CVE or advisory IDs from the release notes. Commit it on `<base>` after step 8 as `<component> 📝: Recording the <package> security release in the changelog` and push. The repo file can add entries for other bumps, but it cannot drop this one. If its `After merge` section runs a release, hand the line to the release so its changelog entry carries it, and commit no separate one. If the release stops with "no release" because nothing changes the product, or only sets a pending marker whose entry does not carry the line yet, commit the line as above; if it stops for any other reason, report that and commit nothing.

If Forgejo refuses the merge, report the reason and stop. Do not use `force_merge`.

Then update the local checkout: if the current branch is `<base>`, run `git pull --ff-only`.

### 8. After the merge

Do what the `After merge` section of the file says, literally. If a command asks for a confirmation first, ask. If a command fails and the file names no recovery, stop, show the error and do not retry.

End with one line: PR number, what was merged, what ran afterwards.

## MCP Tools Reference

| Tool | Use case |
|------|----------|
| `list_repo_pull_requests` | List open PRs when none is given |
| `get_pull_request_by_index` | Read head, base, mergeable, body |
| `list_pull_request_files` | Find the service for the commit title |
| `list_workflow_runs` | CI state of the PR head |
| `merge_pull_request` | Squash-merge |
