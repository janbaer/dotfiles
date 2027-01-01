---
name: diary-yearly-review
description: "Jahresreview und Jahresvorschau in Jans Tagebuch: wertet die Wochenberichte aus, interviewt Jan und schreibt den Rückblick auf das alte Jahr und die Ziele für das neue."
argument-hint: "[rückblick | vorschau]"
disable-model-invocation: true
---

# Jahresreview und Jahresvorschau

Zwei Teile, meist an zwei Tagen: der **Rückblick** (um den 31.12.) und die **Vorschau** mit den Zielen (um den 01.01.). Gespräch und Texte sind auf Deutsch.

Datum beim Aufruf: !`date '+%F, %H:%M'`. Steht dort ein Platzhalter, führe `date` selbst aus. Das Reviewjahr ist im Dezember das laufende, im Januar das vergangene. Im Folgenden ist `JJJJ` das Reviewjahr und `NNNN` das Jahr danach.

Ohne Argument: Gibt es für `JJJJ` noch keinen Rückblick, beginne mit Teil 1, sonst mit Teil 2. Liegt ein offener Handoff zum Jahresreview vor, mach dort weiter.

## Dateien

Alles liegt in der Vault **Notes**. Den Pfad liefert der `obsidian`-Skill, gelesen und geschrieben wird direkt im Dateisystem.

| Was | Wo |
| --- | --- |
| Rückblick | `Weekly/YYYYMMDD - Jahresreview JJJJ.md` |
| Vorschau | `Weekly/YYYYMMDD - Vorschau Jahresziele NNNN.md` |
| Fakten und Antworten | `Handoffs/jahresreview-JJJJ-fakten.md` |
| Stand zwischen den Sessions | `Handoffs/handoff-jahresreview-JJJJ.md` (`status: open`, am Ende `done`) |
| Wochenberichte | `Weekly/` oder, falls schon archiviert, `Weekly/Archiv/JJJJ/` |
| Lebenskontext | `Handoffs/handoff-tagebuch-kontext.md` |

`YYYYMMDD` ist das Erstelldatum aus `date`. Im selben Ordner wie die Wochenberichte liegen auch die Sonderbeiträge des Jahres (Geburtstag, Rückblicke). Lies sie mit, dazu das letzte Review und die letzte Vorschau.

## Teil 1: Rückblick

### 1. Fakten sammeln

Subagents lesen die Wochenberichte in etwa fünf Blöcken und liefern alle dasselbe, jeweils mit KW: Ereignisse, Fortschritt bei den Zielen, Käufe, Energiewerte, wörtliche Zitate, konkrete Szenen. Daraus entstehen in der Faktendatei:

- eine Chronik nach Monaten
- der Abgleich mit jedem einzelnen Ziel aus der letzten Vorschau: erreicht, teilweise, nicht erreicht, überholt, nicht belegt
- Käufe, Energieverlauf, Zitate, Szenen

Prüfe Zitate und Datumsangaben gegen den Wochenbericht, bevor du sie verwendest.

### 2. Mit dem Vorjahr vergleichen

Vergleiche die Wochenberichte beider Jahre: Aufbau der Einträge, Umfang, Themen pro Quartal. Gesucht ist, was Jan heute anders macht. Schleichende Änderungen fallen ihm selbst nicht ein. Lies zu jedem Kandidaten die Stellen nach, denn auch ein neuer Abschnitt in der Vorlage verschiebt die Zahlen. Die Funde kommen in die Faktendatei und dienen im Interview zum Nachhaken.

### 3. Korrektur

Zeig Jan Chronik und Zielabgleich. Er korrigiert und beantwortet, was nicht belegt ist.

### 4. Interview

Sieben bis acht Fragen, **eine pro Nachricht**, Jan diktiert die Antworten. Frag nach dem, was nicht im Tagebuch steht, und häng jede Frage an etwas Konkretes aus dem Jahr. Reagiere kurz auf die Antwort, bevor die nächste kommt. Keine Doppelfragen, sonst bleibt eine Hälfte offen.

Der Katalog, an das Jahr angepasst:

1. Welcher Moment fällt dir in zehn Jahren als Erstes ein?
2. Zur größten Entscheidung oder Veränderung des Jahres: Warum gerade jetzt und nicht früher?
3. Was war richtig schön?
4. Was machst du heute anders als vor einem Jahr (Arbeitsweise, Werkzeuge, Gewohnheiten)? Danach die Funde aus Schritt 2 nennen, die er ausgelassen hat.
5. Zum prägenden Thema des Jahres: Was hat es dir gegeben, was hat es dich gekostet?
6. Warum sind die Ziele liegen geblieben, die nicht geklappt haben?
7. Wie geht es dir heute, körperlich und im Kopf?
8. Worauf bist du stolz, und welche Überschrift bekommt das Jahr?

Sichere jede Antwort sofort in der Faktendatei, in Jans Worten und nur leicht bereinigt.

### 5. Entwurf

- Rund 1.000 Wörter Fließtext nach Themen. Käufe als Liste mit 👍, 👉 oder 👎.
- Ein Abschnitt dazu, was er anders macht als im Vorjahr.
- Anhang: Zielabgleich als kompakte Liste, danach ein kurzes AI-Review, klar als Text von Claude gekennzeichnet. Es sagt auch Unbequemes.
- Eine Schlusszeile, dass der Text mit Claude entstanden ist.

## Teil 2: Vorschau

Lies den Rückblick und den Handoff. Die Faktendatei nur bei Bedarf, die Wochenberichte nicht noch einmal.

### 1. Interview

Wieder einzeln, Antworten sofort sichern:

1. Zeig die nicht erreichten Ziele als nummerierte Liste. Welche davon würden ihm Ende des neuen Jahres wirklich fehlen? Streichkandidaten nennst du gleich dazu.
2. Was steht im neuen Jahr fest an und prägt es (Job, Familie, Gesundheit)? Das bekommt einen eigenen Abschnitt.
3. Zu jedem Ziel, das bleibt: **Erst fragen, wie der Alltag an dieser Stelle aussieht**, dann einen Platz dafür vorschlagen. Uhrzeiten, Wege und Reihenfolgen nicht raten.
4. Welchen Fehler aus dem alten Jahr will er nicht wiederholen, und woran merkt er ihn früh?

Such vor jedem Vorschlag in den Wochenberichten, ob es das schon einmal gab und woran es gescheitert ist.

### 2. Ziele formulieren

- Drei bis fünf Ziele, nicht mehr. Jedes hat einen Platz im Alltag (Uhrzeit, Ort oder Auslöser), einen **ersten Schritt** und, wo es passt, einen Punkt zum **Prüfen**.
- Was nur nicht vergessen werden soll, steht unter „Irgendwann“, ohne Verpflichtung. Was er gar nicht ändern will, wird gestrichen.
- Jan hält nichts von Zwang. Besser eine feste Zeit oder etwas Reibung als ein Verbot.
- Kein Ziel, das erst durch etwas Trauriges möglich wird.

## Freigabe

Für beide Teile gleich:

1. Den Entwurf mit dem `vermenschlichen`- und dem `vermenschlichen-jan`-Skill prüfen.
2. Den ganzen Text im Chat als Codeblock zeigen. Davor steht, was von dir stammt und nicht von Jan, und was er noch nicht bestätigt hat.
3. Erst nach seiner Freigabe speichern. Spätere Änderungen genauso: neue Fassung des Absatzes zeigen, dann ersetzen.
4. Den Stand im Handoff abhaken.

## Stil

- Jans Ton, konkrete Szenen und die Gründe hinter den Dingen. Fehler korrigieren, nicht polieren.
- Durchgehend „ich“. Nur das AI-Review spricht Jan mit „du“ an.
- Nichts glätten, bis die Geschichte weg ist. Ein Konflikt bleibt ein Konflikt.
- Keine Küchenpsychologie, keine langen Tipplisten.
- Was schon in einem eigenen Rückblick steht, nur verlinken.
- Privates über Familie und Gesundheit vor dem Speichern eigens ansprechen: Soll das drinbleiben?

## Abschluss

Frag nach Teil 2, was am Ablauf gefehlt oder gestört hat, und schlag die Änderung an diesem Skill vor. Setz danach Handoff und Faktendatei auf `status: done` und verschieb beide nach `Handoffs/Archive/`.
