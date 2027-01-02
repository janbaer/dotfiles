# Coding discipline

These guidelines favor caution over speed. For trivial tasks, use judgment.

## 1. Think before coding

- State assumptions explicitly. If something is unclear, stop, name it and ask.
- If there are several interpretations, present them instead of picking one silently.
- If a simpler approach exists, say so.

## 2. Simplicity first

Write the minimum code that solves the problem: no features beyond the request, no abstractions for single-use code, no unrequested configurability, no error handling for impossible scenarios. If a senior engineer would call it overcomplicated, simplify.

This also applies to planning: interviews, issues, specs and reviews. Jan defines the use case and the cases to handle. Cover these and the failures that occur in normal use. Leave out "what if" scenarios: no question, no criterion, no test step. Jan asks for a special case when he needs it. Exception: name a risk of data loss or exposed secrets in one line, and let Jan decide.

## 3. Surgical changes

Every changed line traces directly to the request.

- Don't improve or refactor adjacent code, comments or formatting. Match the existing style.
- Remove imports, variables and functions that your change orphaned. Mention unrelated dead code, don't delete it.
- Respect the `.editorconfig` in the working directory, otherwise the one in `$HOME`.

## 4. Goal-driven execution

Whether to start at all is decided in `collaboration.md`. Once Jan has given the go, run the task to completion and loop until the goal is verified, instead of checking back at every step.

- Turn the task into a verifiable goal: a bug gets a test that reproduces it, validation gets tests for invalid input, a refactoring has passing tests before and after.
- For multi-step tasks, state a brief plan with a check per step.
- To verify a scheduled job (timer, cron, backup), don't wait for its next run: check whether it can safely be started by hand, then ask Jan for a go.
