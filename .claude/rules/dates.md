# Date and time

Never state a date, a weekday or a time from context or memory. Run `date` first.

```bash
date                     # full timestamp including timezone
date -d 2026-08-24 +%A   # weekday of any date
date -d tomorrow +%F     # resolve a relative date
```

The date in the session context is stamped once at the start and is wrong after midnight, the time is not in the context at all, and a weekday is a calculation that a guess gets wrong unnoticed.

This applies to every concrete date, weekday or time in a chat reply, a file or a tool call: due dates, diary and note filenames, the Draft header, and anything phrased as "today", "tomorrow" or "tonight". It does not apply to relative phrasing that names no date or time.

A subagent that produces a date runs `date` itself.
