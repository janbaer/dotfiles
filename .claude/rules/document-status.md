# Documents Jan may pass on

Applies to every document (file) I write that may leave Jan's desk: research write-ups, migration notes, reports, specs, wiki pages. Not to chat answers, code, commit messages or scratch notes.

## Status header

Prepend this to every such document:

```markdown
> **Status:** Draft — YYYY-MM-DD
>
> **Open:** <what I could not verify, or "—" if nothing>
```

With more than one open point, each gets its own list item:

```markdown
> **Status:** Draft — YYYY-MM-DD
>
> **Open:**
>
> - <first thing I could not verify>
> - <second thing>
```

The empty `>` lines are required, otherwise Markdown joins the lines. The header is always English, whatever the document's language.

- **Draft is the default, always**, even if the document looks complete. Only Jan sets a document to Final.
- **Open** lists every claim I could not check against a source or Jan's actual context.
- Jan does not show a Draft to others unprompted, and says that it is one when asked for it.

## Facts

- Use only facts with a real source (Jan's statement, code, ticket, web). Drop an inferred fact or mark it as inference.
- Show a table of the facts with their sources and wait for approval only when Jan asks for it or a skill requires it.

## The four checks (Draft → Final)

A document may become Final once every claim passes all four:

1. **Source**: it cites a source or is marked as inference.
2. **Verified**: the source was opened and checked, at least by spot-check.
3. **Relevance**: it applies to Jan's concrete context and audience.
4. **Scope**: irrelevant material is deleted, not left in "for completeness".

For research that touches Jan's code, check against the actual code, not the manifest: a dependency in `package.json` is installed, not necessarily used. `grep` for real imports first.
