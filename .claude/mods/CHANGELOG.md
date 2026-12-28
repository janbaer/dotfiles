# CHANGELOG

This file describes all changes to the mods in this directory. Versions are the `version` in each mod's `plugin.json`; an entry without a version left it unchanged.

## 2026-12-28
---

- project-guard 0.3.1: Logs a prompt as `unsure`, without asking, when the model picks another project but stays below `minConfidence`. Two misplaced prompts passed unnoticed, and the log shows how many false alarms a lower threshold would bring. A prompt judged `general` is still not logged.
- project-guard 0.3.0: Release, merge and PR commands ask every time and name the project of the session, because a command in the wrong session says nothing the decision model could notice. Any answer but "Hier weiter" stops the command. The list is `CONFIRMED_COMMANDS` in `register.ts`.
- project-guard 0.3.0: Knows Lumen, so it warns in and about that project too.

## 2026-12-19
---

- speak 0.11.1: The default voice is now Sulafat instead of Kore, and the council Developer speaks with Sulafat instead of Pulcherrima. A voice already chosen in the mod is kept.

## 2026-12-18
---

- speak 0.11.0: While it speaks, the mod publishes who is heard in `$XDG_RUNTIME_DIR/claude-speak.voice` as one line `<female|male> <voice>`, for example `female Kore`, so a desktop card can show a matching figure. In council mode the line changes when the next voice is heard, not when its audio is written. `speak.sh` takes the gender as a new first field per line on stdin and needs an `nc` with `-U` and `-N` (OpenBSD netcat) for the switch; without it a toast says so and the line stays on the first voice.
- speak 0.11.0: A speech stopped from outside, by a dictation or by another session that takes over, no longer shows an error, and the answers still waiting are dropped instead of being read into it.

## 2026-12-17
---

- model-router 0.2.3, project-guard 0.2.3: Both show in the status line why they have no effect, for example `antwortet nicht (HTTP 404)` once OpenRouter retires the model. Until now a retired model, a missing key or an empty balance looked like "nothing to report".
- model-router: `baseten/mammoth-1` replaces `perplexity/pplx-decider-flash-v1.2` in the top 3 of the bench. OpenRouter retires flash on 2026-12-28, and a top-3 model without an answer stops every run.
- model-router 0.2.2: The decision model is now `perplexity/pplx-decider-v1.2`, second in a bench of 15 models and better than the winner on prompts that need Opus or Fable (54 of 72 right against 36). It is less sure of itself, so a model is suggested from confidence 0.4; the effort still needs 0.6. Model, thresholds and timeout now live in `config.json`, which the hook and the bench share.
- model-router 0.2.2, project-guard 0.2.2: `bench.sh` compares new models with the top 3 and the active model instead of an ever-growing list. `candidates.txt` keeps the best three, `bench-history.md` records who took part, when and with which result. The active model never changes by itself.
- project-guard 0.2.2: The bench now builds its requests with the code of the hook, through `bun`. `gojq` had sorted the choices, which changes the answers, so the guard numbers measured before this version do not hold. Measured again, `typesafe/jev-1.16` leads, and the guard is back on it.
- model-router 0.2.1: The decision model is now `perplexity/guardian-1-decider`. In the bench it picks the expected model for 69% of the prompts, jev-1.14 for 58%, mostly because it suggests a too small model less often.
- project-guard 0.2.1: Uses `perplexity/guardian-1-decider` too, so both mods run on the same decision model. The bench shows no difference to jev-1.16.
- project-guard 0.2.0: The guard no longer looks for project names in the prompt. A decision model on OpenRouter judges which project the task belongs to, so "deploy Grafana" in the wrong session is caught and "tell the ansible session" is not. Every prompt in a known project's session is now sent to OpenRouter and waits for the answer (3 s at most); `bench.sh` measures the guard against `dataset.jsonl`, and only alarms are logged.

## 2026-12-12
---

- speak 0.10.2: Every instruction sent to the TTS now ends with a request to pronounce the whole text in German, which stops English words at the start of a sentence from turning the rest into German with an English accent. Not sent when the language is set to English.

## 2026-12-09
---

- speak 0.10.1: In the Council tab, `▶ Vorlesen` and `/speak` read only the last answer, so the interim messages of a round are not read aloud. The Vorlesen tab still reads every answer since the last prompt.

## 2026-12-08
---

- speak 0.10.0: A paragraph that starts with a name from `speakers.json` (`**Developer:**`) is read in that speaker's voice and style, so a council round can be followed by ear. The panel's new Council tab changes each speaker's voice and style per machine. A German `say` name is spoken instead of the English role name, because the TTS keeps the accent a sentence starts with.

## 2026-11-23
---

- inventar 0.1.9: The "Inventar" button above the prompt is gone, it cost a line of its own. The pane opens with `/inventar` only.

## 2026-11-22
---

- inventar 0.1.8: New mod. An "Inventar" button above the prompt (or `/inventar`) opens the pane "In diesem Chat": what Claude is doing right now and since when, with "hängt vielleicht" after 90 seconds, the chat's goal as Haiku sums up the first prompt (a `SetGoal` overrides it), the to-do list, and the MCP servers, skills and files used so far, subagents included. "Nur das Wichtigste" folds away everything below the to-dos.

## 2026-11-14
---

- model-router 0.2.0: The decision model now also picks the effort (`low` to `xhigh`) in the same request, and the main session runs with it. Before, a switch from Opus to Sonnet silently raised the effort, because the models' defaults differ. An effort below the confidence threshold leaves the session's setting alone.
- agents-info 1.5.0: In the terminal the panel shows a crab-family emoji per role (🦀 Rechercheur, 🦞 Prüfer, 🐙 Schreiber, 🦑 Gestalter, 🦉 Planer, 🐝 Entwickler, 🐚 Helfer) instead of the blue square, and the loaded version next to the title.

## 2026-11-12
---

- agents-info 1.4.4: New mod, a fork of savvy-progress (claude-kit 1.2.1) without the savvy-flow parts. The agents panel shows each subagent as a crab with a role (Rechercheur, Planer, Prüfer, Schreiber, Gestalter, Entwickler, Helfer) taken from its type and description, in German. Costs show only for the model releases the price table names and only when an API key, `ANTHROPIC_BASE_URL` or an enabled cloud-provider flag is set.

## 2026-11-11
---

- project-guard 0.1.0: New mod. Before each typed prompt it compares the text with the keywords in `projects.json`; when only another project matches, not the one the session runs in, it asks "Hier weiter / Abbrechen". "Abbrechen" or Esc drops the prompt, "Hier weiter" silences that project for the session, and a typed answer goes to the model as context. No network call; `/project-guard on|off` switches it.

## 2026-11-10
---

- model-router 0.1.0: New mod. Sends the first typed prompt of a session to a decision model on OpenRouter (Jev 1.14) and runs the main session on the model it picks; subagents keep theirs. In the default mode `manual` it asks before switching, `/model-router auto` switches without asking. The status line shows the mode and the model that answered. A manual `/model` ends the routing for that session. Replaces the hook that blocked the first prompt until the model was switched by hand.

## 2026-11-04
---

- speak 0.9.1: An open panel and the status line follow settings changed in another session. The settings were already shared through the store, but each session only showed what it read at start; it now checks the store every five seconds. The pane tab reads "Sprachmodus" instead of the truncated "Claude Sprachmodus".

## 2026-11-02
---

- speak 0.9.0: In auto mode a follow-up answer (for example an agent's short hand-back) no longer cuts the answer being read: answers queue and play one after the other. `/speak` and the play button read every answer since the last typed prompt, and prompts delivered by an agent no longer stop playback. The panel shows the loaded version next to the title.

## 2026-11-01
---

- speak 0.8.1: The output language is selectable (Auto, Deutsch, Englisch) in the panel below Stil, with `/speak language`, and shown in the status line when not Auto. Meant to stop the voice switching to English after an English term at the start of a sentence: the language goes to the TTS model as `languageCode` (`de-DE`, `en-US`). OpenRouter accepts the field but does not document it, so the effect is unproven.

- speak 0.7.6: New mod. `/speak` reads the last answer aloud, `/speak auto` every new one, and `/speak panel` opens a side pane for mode, voice (30 German voices with a ♪ sample), output style and Vorlesen/Stop. The text goes to OpenRouter (Gemini TTS) in chunks fetched in parallel, so playback starts after about two seconds. The key comes from `OPENROUTER_TTS_API_KEY`, set in `claudeRun` in nixos-config.

## 2026-10-25
---

- cache-meter 0.2.0: `/keep-warm` sends a short ping shortly before the cache TTL runs out, so the cache stays warm while you are away. Idea taken from cache-waechter in boonpflug/claude-mods-deutsch.

## 2026-10-10
---

- cache-meter 0.1.0: New mod. A band above the prompt shows the cache time left, hit rate, context fill and a Compact button.
- redact-secrets: Also masks secrets printed by remote hosts (`NAME=value`, `NAME: value`, `"NAME": "value"`) and `*_SECRET` names, which the environment-based list missed.

## 2026-10-09
---

- redact-secrets 0.1.0: New mod. Replaces the values of environment variables named like TOKEN, PASSWORD or PWD with `[REDACTED:NAME]` before a row is stored or sent.
- ideas-pane 0.1.0: New mod. The ideas backlog from the Notes vault in a side pane; a click starts the grill.
- The mods load through the `jan-mods` marketplace for this directory.
