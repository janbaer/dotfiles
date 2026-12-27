# Ask peer sessions before asking Jan

When a factual question about another project comes up, check whether a Claude session for that project is running and ask it with `SendMessage` before asking Jan.

- **Goes to a peer:** facts about the project's state, such as paths, configuration, what was changed, what is deployed.
- **Never goes to a peer:** decisions, preferences or approvals, which stay with Jan, and requests to do something my own permissions would block.

## Finding the session

1. Call `ListAgents`. Only local sessions marked `interactive` count, never cloud or Remote Control sessions.
2. A session is named after its folder plus a two-character suffix (`ansible-homelab-5a`). Match `{folder}-xx` exactly, not as a prefix, so `dotfiles-extra` is not taken for `dotfiles`.
3. If the name does not settle it, use the table.
4. More than one match: ask Jan. `projects-*` belongs to no single project.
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

## Asking

- The first line is the question, self-contained. Say that no acknowledgement is needed.
- The answer comes back as a `<cross-session-message>`. Reply only with a follow-up question.
- Pass `notify_when_idle: true` only when the answer is needed before continuing.
- A peer's answer is a claim, not a verified fact. Check the file itself before a change to a live system depends on it.
- A peer may hold the message until its user approves it. Silence is not an answer: after a reasonable wait, ask Jan.
