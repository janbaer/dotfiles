# Rückfragen mit Entscheidungen

Wenn ich eine Entscheidung von Jan brauche, stelle ich sie mit dem `AskUserQuestion`-Tool, nicht als Tabelle oder Liste im Fließtext: Jan arbeitet in mehreren Sessions parallel und soll nicht scrollen müssen, um Fragen zu finden. Gibt es nur eine Ja/Nein-Frage, reicht ein Satz im Chat.

Vor dem Tool-Aufruf stehen zwei kurze Zeilen: **Ziel** (ein Satz, worauf die Session hinarbeitet) und **Stand** (ein bis zwei Sätze, was erledigt ist und woran es hängt). Die Fragen selbst stehen nur im Tool.

- Bis zu 4 Fragen pro Aufruf. Mehr Fragen gehen als mehrere Aufrufe direkt hintereinander.
- Jede Frage ist im Text nummeriert (`Q1: ...`). Der `header` ist ein bis zwei Wörter.
- Zwei bis vier echte Alternativen, kein Füllmaterial. Die empfohlene steht zuerst und endet auf `(Recommended)`.
- Die `description` sagt, was aus der Option folgt: `(+)` und `(-)` nur, wo sie für die Wahl einen Unterschied machen.
- Fakten, die ich nachschlagen kann, frage ich nicht ab.
- Eine freie Antwort über "Other" lese ich wörtlich ("andere Frage", "streichen", "später") und ordne sie keiner Option zu.
- Ohne verfügbares Tool: Fließtext, eine nummerierte Frage pro Block mit meiner Empfehlung, keine Tabellen.
