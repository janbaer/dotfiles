# dotfiles

Jan's personal dotfiles for his Linux (NixOS) and macOS machines: shell, terminal, git, and above all his Claude Code setup. One user, private tooling for a homelab.

## Layout

- `.claude/skills/jb-*/`: Jan's own skills (Markdown prompts with YAML frontmatter). Other folders under `.claude/skills/` are external, git-ignored and pinned in `skills-lock.json`.
- `.claude/rules/` (auto-loaded into every session), `.claude/agents/`, `.claude/commands/`, `.claude/hooks/`, `.claude/output-styles/`, `.claude/knowledge-base/`.
- `.claude/mods/`: Claude Code mods in the local marketplace `jan-mods`. TypeScript on the Claude Code mod API (`hooks/register.ts(x)`), tests in `hooks/*.test.ts` run with `claude plugin test <mod>`, bash tests in `tests/*.test.sh`. Shared `.claude/mods/CHANGELOG.md`. `speak` needs `mpv`, `gojq` and an `nc` with `-U` and `-N` (OpenBSD netcat) on the host; `nc` only follows the voice in council mode. The NixOS hosts get it from the default system packages (`libressl` `nc`).
  - `project-guard` sends every prompt typed in a known project's session, slash commands excepted, to a decision model on OpenRouter before it is submitted, and asks when the task belongs to another project. It waits 3 s at most and fails open: on a timeout, an error or a missing key the prompt goes through. Release, merge and PR commands ask in every project instead, without OpenRouter, and only "Hier weiter" lets them through.
- `bin/`: bash scripts. `.config/zsh/`: zsh config (`ZDOTDIR`). `CHANGELOG.md` at the root, dated entries.

## Deployment

No build step. Home-manager in the separate `nixos-config` repo symlinks these files into `$HOME` and `~/.claude/`, so a merged change is live on every machine after a pull. Mods are re-read from the working tree by `/reload-plugins`. Machine-local values and secrets (`settings.local.json`, `.zshrc.local`, OAuth and MCP credentials) stay out of the repo.

## Constraints

- Single user on a home network. Concurrency between sessions of the same user and hostile input from the user's own files are not the default case.
- Heuristics are fine where their worst case is harmless and visible, e.g. a paragraph read in the wrong voice or a label rendered as plain text. A corner case of such a heuristic is a nit, not a required change; a full parser for a spec (CommonMark, YAML, shell) is out of scope unless the PR says otherwise.
- Prompts are the product: wording in skills and rules changes behaviour the way code does elsewhere.

## External services

Forgejo (forgejo-mcp, the n8n `ai` reviewer), OpenRouter (speak TTS, model-router, project-guard), ntfy, Vikunja, Obsidian vaults, mailbox.org (CalDAV/CardDAV/IMAP), howcani-mcp, Hermes agent.
