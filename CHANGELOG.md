# CHANGELOG

This file describes all changes in the project.

## 2027-01-01
---

- Add `diary-yearly-review`, started only by hand, so the yearly review and the goals for the new year don't have to be worked out from scratch every December
- Check the yearly goals in the last `diary-weekly-review` of each month, because goals were written down in January and not looked at again

## 2026-12-29
---

- Hand changes in another project to that project's session, because sessions changed other projects without Jan noticing. `/accept-from` lets a session take such tasks without a further go

## 2026-12-28
---

- Let the `project-guard` mod ask before every typed release, merge or PR command and name the project of the session, because a release meant for Lumen was started in the ansible-homelab session. The mod now knows Lumen too (#42)
- Wait for the CI before a Forgejo PR is merged, because a PR could be approved and merged before a job failed
- Stop `renovate-pr` when a repo's `.renovate-merge.md` has unknown sections, because renamed ones were skipped unnoticed
- Take the date in date-dependent skills when they are called, so the date from the session start cannot leak in, and set due dates in Vikunja with the right UTC offset across the clock change
- Start `appointment-import`, `dream` and `project-handover` only by hand, because `appointment-import` uploads events and deletes the source files, and phrases like "Übergabe" triggered the others by accident
- Keep the fixed Claude settings in `nixos-config` instead of here, so switching the model no longer shows up as a change in git
- Let "das Thema parken" trigger the park mode of `handoff`
- Drop the `/reload` command, which `/restart` replaces

## 2026-12-18
---

- Let the `speak` mod tell which voice is heard, so the speech card on the desktop can show a male or female figure and follow the speakers of a council answer (#41)
- Stop a running speech without an error when a dictation starts, and drop the answers still waiting, because they would be read into the recording (#41)
- Keep two speeches from playing at the same time when `speak` is started again in quick succession (#41)

## 2026-12-17
---

- Adapt the mail skills to `imap-mcp` from npm, which replaces the local `imap-mini-mcp` clone and has different tool names. The new server is able to send mail, so it has to keep running with `--access no-send`
- Send replies from the address the mail was sent to, because the server otherwise always uses the mailbox.org login
- Let `mailbox-assistent` run `vermenschlichen-jan` on German drafts again, which `disable-model-invocation` had blocked
- Let the `project-guard` mod judge the task instead of project names, because it stopped messages to other sessions and missed tasks that name no project. Every prompt in a known project's session now goes to OpenRouter
- Compare new decision models for the `model-router` and `project-guard` mods with the best three only, because the list and the cost of a bench run kept growing. The router moves to `pplx-decider-v1.2`, which recognizes hard prompts more often (#39)
- Show in the status line when the `model-router` or `project-guard` mod has no effect and why, because OpenRouter retires decision models and a dead one went unnoticed (#40)

## 2026-12-16
---

- Add the `forgejo-issue-team` skill: a Coder and a QA subagent work out an issue from requirements or a discussion without asking back, so a good issue no longer needs an interview field by field. It stays `blocked` until Jan has settled the open decisions through `forgejo-issue-summarize` and released it (#37)
- Let the issue review ask whether each new part is needed at all, after an n8n trigger passed that Forgejo could have replaced itself
- Always ask about learning and reading in the diary skills, so these habits do not slip when a dictation is complete, and archive old handoff topics because the file is read every morning
- Import appointments from the ICS files in Downloads without typing a path
- Keep the frontmatter of ideas readable when the title contains a colon
- Review functionality before it is committed to a default branch, so a failure in the target environment shows up before the push

## 2026-12-13
---

- Let `forgejo-release` release repositories without `package.json`, such as meross-exporter, through a `.release.md` that names how to read the version and set the release tag, so their version and tag no longer have to be set by hand
- Remind me of the `/reset-review` PR comment when the `ai` reviewer hits its round limit, so a PR does not get stuck there
- Keep German speech in the `speak` mod free of an English accent after English words
- Size a follow-up before suggesting an issue for it, so one-line changes go straight to `main`

## 2026-12-09
---

- Fetch the issue on every `forgejo-issue-implement` run, so its `model/` and `effort/` labels also apply when it runs right after the issue was created
- Run sessions without the experimental code mode again
- Have council roles answer in the first person, so the read-aloud voices do not say "he recommends", and read only the last answer in the Council tab of the `speak` mod

## 2026-12-08
---

- Add the `council` skill: five roles (Developer, Security, Operations, Prioritizer, Challenger) weigh a question or a Forgejo issue in up to two rounds, so a decision does not rest on one view
- Read a council round aloud with one voice per role in the `speak` mod, with German role names and a Council tab in the panel to try other voices
- Park work in handoffs to pick up later, get the gist of long Forgejo issues, import ICS events with reminders, and give squash merges the commit format
- Ask decisions through selection boxes, keep the "du", put the hostname into context, and cut wasted `ai` review rounds by sizing issues to the homelab
- Pin newer archify, retro and mattpocock skills, run the CalDAV/CardDAV MCP from npm, and start Claude Code in the fullscreen TUI with code mode
- Split Forgejo issue checks into Preconditions, Acceptance Criteria and After merge, so a setup step Jan has to do first is visible and stops the implementation before it starts, and a post-merge check keeps the issue open with `Refs #N`
- Give the `ai` PR reviewer the project context and review rules of this repo, and limit the explicit commit go to pairing

## 2026-11-22
---

- Add the `inventar` mod so what Claude is doing right now, its to-dos and the MCP servers, skills and files it used can be seen beside the chat without scrolling
- Make the Forgejo issue, merge and release skills quieter with fewer ntfy messages, and let the release skill verify the live deploy instead of leaving it to Jan
- Keep AI tells out of mail drafts, show the session effort in the statusline, and let `jb-renovate-pr` follow a repository's rebase step
- Cover the middle tiers in the `model-router` dataset and keep session messages out of its log

## 2026-11-17
---

- Add the `dream` skill so project memory stays current from recent chats without unreviewed writes: agents only stage changes, and nothing reaches memory or the rules until it is ticked in a local report
- Let issues and PRs finish without manual steps: issues close once Claude verified every criterion, PRs merge once `ai` and Jan approved, and implementation starts on the model the issue asks for
- Route the effort together with the model in `model-router`, and tell subagents apart at a glance in `agents-info`
- Require an explicit commit go, keep Claude from overreaching on checks and diary entries, and make the NixOS shebang and `gojq` rules global
- Remove `.zshrc.secrets` from the repo and stop the MCP setup from building stale code after a force-push

## 2026-11-13
---

- Add the `agents-info` mod: subagents show by role in their own panel, with costs only for known prices and API billing. It replaces `savvy-progress`, which must be uninstalled on machines that still have it
- Add skills for Forgejo issue review, Renovate PR merges, runbooks, project handover, Hermes tasks and homelab questions; PR, merge and release now run without manual steps
- Add mods for reading answers aloud (speak), cache expiry (cache-meter), prompt routing to the right project (project-guard) and secret redaction; switch the default style to Concise
- Add rules for dates from `date`, sourced facts before prose, English-only commit history and infra root-causing; drop OpenSpec for linked requirements and design docs

## 2026-08-01
---

- Remove configs that home-manager already owns or that nothing reads anymore (nushell, stylua, eslintrc, codespellignore, empty gitattributes)
- Update CLAUDE.md accordingly

## 2026-07-17
---

- Remove the Neovim config — it now lives in its own dedicated repo
- Remove obsolete files no longer in use (ctags, moc, pylintrc, dev tmux config, and several one-off `bin/` scripts)
- Update CLAUDE.md to drop references to the removed Neovim and desktop setup

## 2025-10-26
---

- Remove no longer needed configuration folders and files (48 files cleanup)
  - Removed old ackrc, TabNine, and dunst configurations
  - Cleaned up Hyprland config files (hypridle, hyprlock, hyprpaper, keybindings, windowrules)
  - Removed Hyprland helper scripts (cliphist, xdg)
  - Deleted duplicate rofi configurations and themes
  - Removed kitty theme and configuration
  - Cleaned up libinput-gestures, nsxiv, swappy configs
  - Removed notification daemon (swaync) configuration
  - Deleted waybar configuration and scripts
  - Removed wlogout configuration and icons
  - Cleaned up zathura configuration
  - Removed wallpaper file and sync script cleanup

