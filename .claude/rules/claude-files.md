# Claude config files

## Where they live

Skills, commands, agents, rules, output styles and hook scripts belong under `~/Projects/dotfiles/.claude/` (`skills/<name>/`, `commands/<name>.md`, `agents/<name>.md`, `rules/<name>.md`, `output-styles/<name>.md`, `hooks/<name>.sh`), never directly under `~/.claude/`. The folders there are home-manager symlinks back to dotfiles, so an edit is live immediately.

- **Settings are not in dotfiles.** The fixed settings, including permissions, live in `nixos-config` (`claude-settings.json`) and are passed with `--settings` by the launch wrappers. `~/.claude/settings.json` is untracked and holds only what Claude Code writes itself.
- Never create a `settings.json` inside `dotfiles/.claude/`: Claude Code would read it as project settings in this repo.
- A hook script only runs when it is registered under an event in `claude-settings.json`.
- Values that differ per machine go to `~/.claude/settings.local.json`. OAuth tokens, MCP credentials, history and telemetry also stay in `~/.claude/`.

## Language of skills, commands and agents

- **Git, code tooling and generic developer workflows:** English.
- **Personal workflows with German output** (Vikunja, Obsidian diary): German.

One language per file, including the frontmatter description and inline examples; code blocks and shell commands stay literal. When unsure, ask before drafting.

## Before adding a rule

Every rule loads into every session. A new one has to pass all three:

1. The mistake has happened more than once.
2. It does not fit as a line in an existing rule.
3. It applies beyond one kind of task. Otherwise it belongs in the skill for that task.
