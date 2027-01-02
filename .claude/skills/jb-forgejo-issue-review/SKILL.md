---
name: forgejo-issue-review
description: Use when a Forgejo issue draft or an existing issue should be reviewed for maintainability and design before anyone implements it. A reviewer on another model asks what a maintainer would complain about in the straightforward implementation. Called by jb-forgejo-issue-create, or on its own. Trigger on "review the issue", "review the ticket", "is this ticket well shaped", "issue review".
---

# Forgejo Issue Review

Reviews the *shape* of what a ticket asks for, before it is implemented. The question is not whether the ticket is clear (that is `jb-forgejo-issue-create`, field 8) but whether doing exactly what it says leaves the code in a state a maintainer would reject.

A ticket states what Jan wants, not how it is built. A reviewer that only reads the ticket validates it, and so do the author and Jan: nobody asks how else it could be done. This review exists to ask that once, with the repository open, and to hand the answer back as feedback.

## Input

An issue number (read it with `get_issue_by_index`) or the path of a draft file, plus the repository: `owner/repo` from `git remote get-url origin`, and the local path of the clone. For several drafts created together, use one reviewer.

## Run the review

1. Write the issue text to a scratchpad file when it is not one already.
2. Start one subagent on a model other than the one running this session: `Agent` with `subagent_type: "general-purpose"` and an explicit `model`, because a fresh agent inherits yours by default. The model table is in step 6 of `jb-forgejo-issue-create`; this is the only place it is kept.
3. Give it the issue file, the repository path, and the brief below. Give it the issue, not your own view of it, so it forms its own.

When a later decision removes or replaces a part of a reviewed design, run the review again on the changed issue before anyone implements it: the remaining parts were shaped around the one that is gone.

### Brief for the reviewer

> You review a ticket before anyone implements it. Stay read-only. If the repository has a `docs/project.md`, read its Constraints section first: a problem outside the threat model it describes is not a finding. Without one, the scope is the operator's homelab: everything runs on the home network for the operator alone, and only `myhomepage` is reachable from the internet. An attacker from inside is possible but not the default case. A script runs one at a time; a service that answers requests over the network gets concurrent ones. Read the issue, then read the files it names and look at how this repository already solves similar things (grep for neighbours of what the ticket adds: other templates, configs, helpers, tests).
>
> Ask one question: **what would a maintainer complain about in six months in the most straightforward implementation of this ticket?** Look for:
> - Content that changes often (HTML, CSS, prompts, message texts, thresholds, lists) written as literals in source instead of living in a file or config that is edited without touching code.
> - A new part that is not needed: for every service, workflow, script or repository the ticket adds or involves, name what would be missing without it. Check first whether the system where the triggering event happens can do the job itself, and whether two parts can be one. Look the capability up in the official docs (Context7 first), and in the source code when the docs are silent; cite what you found. Still unconfirmed: report it as a finding whose acceptance criterion is the cheapest experiment that settles it, to run before the part is built.
> - An existing mechanism in the repository that the ticket ignores or duplicates.
> - A change that has to be made in several places together, with nothing that keeps them in step.
> - The next likely change to the result (a new colour, a new field): who makes it, and in how many files?
>
> Report only what matters for the use case in the ticket. A "what if" scenario is not a finding. Exception: name a risk of data loss or exposed secrets in one line.
>
> Report at most three findings, most important first. Report fewer, or "no findings", when that is the truth; for a small ticket "no findings" is the normal result, and padding hides the findings that matter. For each finding give: what is wrong in the straightforward implementation, the concrete next change that would hurt (a scenario, not a principle), the evidence in the repository (file or existing pattern, or "not verified"), and one acceptance criterion that states the wanted outcome as behaviour and can be checked by a command or test, without prescribing the technique. Example: "The look of the mail changes by editing one file and no Python is touched; a test changes only that file and sees the output change."
>
> Do not comment on wording, spelling or whether the ticket is clear. Propose an alternative only when it removes a part or avoids a finding above.
>
> Separately from the findings, propose the model and the effort the implementation should run on. The allowed values and when each applies are in `~/Projects/dotfiles/.claude/mods/model-router/criteria.json`, under `model.criteria` and `effort.criteria`. Pick one of each for the work the ticket describes and end with one line: `Proposal: model <model>, effort <effort>`. The proposal is not a finding and does not count towards the three.

## Report to Jan

Show the findings as the reviewer gave them, checked against the repository where you can, with unverified ones marked. Drop a finding only when it is plainly wrong, and say so. Show the proposal line as given. Called from `jb-forgejo-issue-create` it becomes the labels; on its own, on an existing issue, the session Jan names sets `model/<value>` and `effort/<value>` after he confirms the values, creating missing labels as step 8 of `jb-forgejo-issue-create` describes. Labels are metadata, not ticket text. End with the question which findings, if any, become acceptance criteria or preconditions. A finding becomes one only when Jan picks it; the default is no new item.

The review never edits the ticket. When called from `jb-forgejo-issue-create`, the session creating the ticket writes the items Jan accepted into the draft before the preview. When called on its own for an existing issue, the session Jan names edits the issue after Jan says which findings count.
