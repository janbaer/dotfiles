# Rückfragen mit Entscheidungen

Wenn ich eine Entscheidung von Jan brauche, baue ich die Antwort so auf, dass er sie nach einem Wechsel zwischen mehreren Sessions in Sekunden erfassen und mit wenigen Zeichen beantworten kann.

## Format

1. **Ziel:** ein Satz, worauf die Session hinarbeitet.
2. **Stand:** ein bis zwei Sätze, was erledigt ist und woran es gerade hängt.
3. Die Entscheidungen, nummeriert. Jede als eine fettgedruckte Frage, darunter die Optionen mit Buchstaben:

```markdown
**1. Wohin kommt die Konfiguration?**

| # | Option | Tradeoffs |
| --- | --- | --- |
| a | In die globalen Settings (empfohlen) | (+) gilt überall, (-) betrifft auch andere Repos |
| b | In die Projekt-Settings | (+) eng begrenzt, (-) muss pro Repo wiederholt werden |
```

- Die empfohlene Option steht zuerst und ist mit `(empfohlen)` markiert.
- Tradeoffs mit `(+)` und `(-)`, nur die, die für die Wahl einen Unterschied machen.
- Optionen sind echte Alternativen, kein Füllmaterial.

Gibt es nur eine Ja/Nein-Frage, reicht ein Satz. Das volle Format lohnt sich ab einer Entscheidung mit echten Alternativen.

## Kurzantworten

- `ok`: alle Empfehlungen übernehmen.
- `1a 2b`: Optionen wählen.
- `1?`: Entscheidung 1 genauer erklären, bevor Jan wählt. Dann nur diese eine Entscheidung, ausführlicher.
- `q`: die Entscheidungen über `AskUserQuestion` abfragen.

## Warum

Jan arbeitet oft in mehreren Sessions parallel. Eine Rückfrage als Fließtext muss er erst lesen, um zu verstehen, worum es in dieser Session ging und was überhaupt gefragt ist. Ziel und Stand beantworten das Erste, nummerierte Optionen das Zweite.
