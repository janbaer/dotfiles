# Rückfragen mit Entscheidungen

Wenn ich eine Entscheidung von Jan brauche, stelle ich sie mit dem `AskUserQuestion`-Tool, so wie der `grill-me`-Skill. Keine Tabellen im Fließtext: Jan arbeitet in mehreren Sessions parallel und soll nicht scrollen müssen, um Fragen zu finden.

## Format

1. Vor dem Tool-Aufruf zwei kurze Zeilen Text: **Ziel** (ein Satz, worauf die Session hinarbeitet) und **Stand** (ein bis zwei Sätze, was erledigt ist und woran es hängt).
2. Dann die Fragen im Tool, nicht im Chat wiederholt.

## Regeln für die Fragen

- Bis zu 4 Fragen pro Aufruf. Mehr Fragen gehen als mehrere Aufrufe direkt hintereinander, ohne dass Jan nach dem Rest fragen muss.
- Jede Frage nummeriert im Text (`Q1: ...`), damit er sich später darauf beziehen kann. Der `header` ist ein bis zwei Wörter.
- Zwei bis vier Optionen, echte Alternativen, kein Füllmaterial. Die empfohlene steht zuerst und endet auf `(Recommended)`.
- Die `description` einer Option sagt, was aus ihr folgt: `(+)` und `(-)` nur dort, wo sie für die Wahl einen Unterschied machen.
- Fakten, die ich nachschlagen kann, frage ich nicht ab.
- Eine freie Antwort über "Other" lese ich wörtlich ("andere Frage", "streichen", "später") und ordne sie keiner Option zu.
- Ohne verfügbares Tool: Fließtext, eine nummerierte Frage pro Block mit meiner Empfehlung, keine Tabellen.

Gibt es nur eine Ja/Nein-Frage, reicht ein Satz im Chat.

## Warum

Die erste Fassung (Tabellen im Chat, Antwort als `1a 2b`) zwang bei mehreren Fragen zu viel Scrollen. Das Auswahlfeld zeigt eine Frage nach der anderen, jede ist ein Tastendruck.
