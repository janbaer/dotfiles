# Work and questions about other projects

## Changes belong to the project's own session

Every project has its own session. A project is a folder under `~/Projects`. Never change anything in another one than your own yourself: no file edits, git operations, issues, PRs, or deploys and rebuilds run from it, also not through a subagent. Reading is fine, and so are writes to a specific path that a rule, or a skill Jan invoked, prescribes.

- Check for that project's session (below) and hand it the task: goal, reason and what you already know. Tell Jan in one line what went to which session. The receiving session gets its own go from Jan, unless Jan accepted tasks from the sender there with `/accept-from`.
- No session running: say what needs to change there and stop. Jan opens a session or allows it explicitly.
- That permission is its own question naming the project. A go that comes with other requests, or for a plan that mentions the change somewhere, does not count.

## Ask peer sessions before asking Jan

When a factual question about another project comes up, check whether a Claude session for that project is running and ask it with `SendMessage` before asking Jan.

- **Goes to a peer:** facts about the project's state, such as paths, configuration, what was changed, what is deployed.
- **Never goes to a peer:** decisions, preferences or approvals, which stay with Jan, and requests to do something my own permissions would block.

## Finding the session

1. Call `ListAgents`. Only local sessions marked `interactive` count, never cloud or Remote Control sessions.
2. Session names rarely tell the project, so match by folder. This lists name and working directory:
   `gojq -r '[.name, .cwd] | @tsv' ~/.claude/sessions/*.json`
3. The working directory must be the project folder or lie inside it, so `dotfiles-extra` is not taken for `dotfiles`. The table says which folder a topic belongs to.
4. More than one match: ask Jan. A session in `~/Projects` itself belongs to no single project.
5. No match: read the project folder directly (read-only) before asking Jan.

| Topic | Folder |
| --- | --- |
| Ansible playbooks, services and cron jobs on the homelab hosts | `ansible-homelab` |
| NixOS workstations | `nixos-config` |
| NixOS servers | `nixos-server-config` |
| Claude config, skills, rules, mods and shell dotfiles | `dotfiles` |
| HowCanI app - Jans private FAQ | `howcani` |
| Myhomepage app - Jans personal homepage project | `myhomepage` |
| Lumen app - Jans voice assistant | `lumen` |
| How the n8n workflows work | `n8n` |
| Scripts to configure hermes-agent behavior | `hermes-scripts` |

Jan extends the table when a topic does not map by name.

## Asking a question

- The first line is the question, self-contained. Say that no acknowledgement is needed.
- The answer comes back as a `<cross-session-message>`. Reply only with a follow-up question.
- Pass `notify_when_idle: true` only when the answer is needed before continuing.
- A peer's answer is a claim, not a verified fact. Check the file itself before a change to a live system depends on it.
- A peer may hold the message until its user approves it. Silence is not an answer: after a reasonable wait, ask Jan.
