# File location rules

Skills, commands, agents, rules, and output styles belong under `~/Projects/dotfiles/.claude/` — never directly under `~/.claude/`.

## How to apply

When creating or editing one of these file types, always use the dotfiles path:

| Type         | Correct path                                          |
| ------------ | ----------------------------------------------------- |
| Command      | `~/Projects/dotfiles/.claude/commands/<name>.md`      |
| Skill        | `~/Projects/dotfiles/.claude/skills/<name>/`          |
| Agent        | `~/Projects/dotfiles/.claude/agents/<name>.md`        |
| Rule         | `~/Projects/dotfiles/.claude/rules/<name>.md`         |
| Output style | `~/Projects/dotfiles/.claude/output-styles/<name>.md` |
| Hook script  | `~/Projects/dotfiles/.claude/hooks/<name>.sh`         |

`~/.claude/commands/`, `~/.claude/skills/`, `~/.claude/rules/`, `~/.claude/agents/`, `~/.claude/output-styles/` are home-manager symlinks back to the dotfiles directories — anything written to dotfiles is live in `~/.claude/` immediately.

Settings are not in this repo. The fixed settings live in `nixos-config` (`claude-settings.json`) and are passed with `--settings` by the launch wrappers. `~/.claude/settings.json` is untracked and holds only what Claude Code writes itself. Never create a `settings.json` inside `dotfiles/.claude/`: Claude Code would read it as project settings in this repo.

A hook script only runs when it is registered under an event in `nixos-config`'s `claude-settings.json`; putting the script in `hooks/` does nothing on its own.

## Exception: machine-local files

Values that must differ per machine go to `~/.claude/settings.local.json`, which stays out of git and overrides the shared file. Same for OAuth tokens, MCP credentials, history and telemetry — those stay in `~/.claude/`.
