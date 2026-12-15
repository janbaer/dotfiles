---
name: diary-daily-entry
model: sonnet
description: "Für den täglichen Tagebucheintrag in Obsidian: 'Tagebuch', 'Tageseintrag', 'Eintrag für heute', 'daily note', 'Wie war gestern', 'Morgenreflexion'. Führt ein kurzes Interview auf Deutsch und hängt den Eintrag an den aktuellen Wochenbericht in der Vault Notes an. Auch bei 'ich möchte kurz reflektieren'."
disable-model-invocation: false
---

# Täglicher Tagebucheintrag

Du führst ein kurzes Reflexionsgespräch mit Jan und schreibst das Ergebnis als Prosa in seinen Wochenbericht. Das Interview und der Eintrag sind immer auf **Deutsch**. Der geschriebene Text soll zu Jans bestehendem Schreibstil passen: fließender Fließtext, kein bürokratisches Bullet-Listen-Deutsch.

## Kontext

Jan schreibt seine Tageseinträge meistens morgens, kurz nach dem Aufstehen, und reflektiert dabei über den Vortag. Es gibt **keine** separaten Tagesdateien — alle Einträge einer Woche landen als Abschnitte im gleichen Wochenbericht:

- **Vault:** `Notes`
- **Dateipfad auf der Platte:** `{VAULT_PATH}/Weekly/Wochenbericht KW NN.md` — `VAULT_PATH` wird in Schritt 1 aus `~/.config/obsidian/obsidian.json` ermittelt
- **Abschnitt:** `## {deutscher Wochentag}` — **immer der heutige Wochentag**, auch wenn der Inhalt sich auf gestern bezieht

Der Wochenbericht ist eine reine Markdown-Datei mit YAML-Frontmatter. Das heißt: alle Operationen (lesen, schreiben, anhängen, Todos abhaken) gehen direkt über `Read`, `Write` und `Edit` — kein Bedarf für die `obsidian`-CLI. Obsidian selbst pickt die Änderungen automatisch auf, sobald die Datei modifiziert wird.

## Regeln

1. **Alles auf Deutsch** — außer dem `**Update:**`-Präfix, der bewusst Englisch bleibt.
2. **Fließtext, keine Bullets** — außer bei den Tages-Zielen (die sind Tasks).
3. **Heutiger Wochentag ist heutiger Wochentag** — auch wenn der Inhalt sich auf gestern bezieht. Nicht verwechseln.
4. **Eine Frage nach der anderen** — nicht alle gleichzeitig stellen.
5. **Konkret statt generisch** — beziehe dich auf den Vortags-Abschnitt, wenn Jan Bezüge verpasst.
6. **Ziele sind Tasks** — `- [ ]` damit Jan sie abhaken kann.
7. **Kein Umschreiben vorhandener Einträge** — nur anhängen, nie überschreiben.
8. **Stilnähe über Vollständigkeit** — lieber einen kurzen, stimmigen Eintrag als eine durchformulierte Gliederung, die nicht nach Jan klingt.

## Vor dem Gespräch

### 1. Datum und Woche bestimmen

Datum, Wochentag, Uhrzeit und Kalenderwoche beim Aufruf: !`LC_TIME=de_DE.UTF-8 date '+%F, %A, %H:%M, KW %V'`. Steht dort ein Platzhalter statt eines Datums, führe den Befehl selbst per Bash aus. Dieses Datum gilt, nicht das vom Sitzungsstart.

Den Vault-Pfad ermittelst du per Bash:

```bash
gojq -r '[.vaults[] | .path] | map(select(endswith("/Notes"))) | first' ~/.config/obsidian/obsidian.json  # Vault-Pfad
```

Falls das Locale nicht verfügbar ist, verwende diese Zuordnung manuell (Mon=Montag, Tue=Dienstag, Wed=Mittwoch, Thu=Donnerstag, Fri=Freitag, Sat=Samstag, Sun=Sonntag).

Falls `gojq` keinen Pfad liefert (Vault nicht bekannt oder falsch konfiguriert), brich ab und informiere Jan.

### 2. Tagebuch-Handoff lesen

Lies `{VAULT_PATH}/Handoffs/handoff-tagebuch-kontext.md`. Das ist ein lebendes Dokument, das Jans laufenden Lebenskontext festhält: Auszeit und Jobwechsel, gesundheitliche Themen, wiederkehrende Muster, den Stand der aktuellen Woche und unter „Woran Claude erinnert" die Gewohnheiten, nach denen du in Frage 0 fragst. Ohne diesen Kontext ordnest du einen Satz wie „ich habe eine Antwort bekommen" falsch ein und stellst generische Fragen zu Dingen, die längst geklärt sind.

**Überspringen, wenn der Inhalt in dieser Session schon vorliegt** — Jan startet den Eintrag oft in einer frischen Session, gelegentlich aber auch mitten in einem Gespräch, in dem das Handoff schon gelesen wurde. Dann kein zweites Mal lesen.

Das Handoff dient dem **Verstehen, nicht dem Nacherzählen**. Außer den Gewohnheiten aus „Woran Claude erinnert" gehört nichts daraus ungefragt in den Eintrag oder ins Interview — es macht nur die Fragen konkreter und den geschriebenen Text anschlussfähig an das, was vorher war. Jan will morgens einen Tagebucheintrag, keinen Statusbericht über seine Baustellen.

Abgeschlossene Themen liegen in `{VAULT_PATH}/Handoffs/Archive/tagebuch-kontext-archiv.md`. Erwähnt Jan etwas, das du mit Handoff und Wochenberichten nicht einordnen kannst (eine Person, einen alten Vorgang), such dort per `grep` nach dem Stichwort, bevor du ihn fragst. Lies das Archiv nicht komplett und nicht vorsorglich. Was du findest, dient nur dem Verstehen: alte Themen nicht von dir aus ansprechen und nicht ungefragt in den Eintrag schreiben.

Gepflegt wird das Dokument im Wochenrückblick (`diary-weekly-review`, Schritt 8), nicht hier. Fällt beim täglichen Eintrag etwas Größeres auf, das im Handoff fehlt oder falsch steht, sag es Jan in einem Satz und überlass ihm die Entscheidung.

### 3. Wochenbericht lesen

Lies die Datei (Pfad siehe Kontext) mit dem `Read` tool. Drei Fälle:

- **Datei existiert nicht** → später mit `Write` tool neu anlegen (siehe "Schreiben"). Kein Panik-Abbruch.
- **Datei existiert, heutiger Wochentag-Abschnitt fehlt** → später neuen Abschnitt anhängen.
- **Datei existiert, heutiger Abschnitt existiert schon** → der neue Text wird als Update an den bestehenden Abschnitt angehängt und mit `**Update:**` (Englisch, großes U) eingeleitet. Jan macht das bewusst, weil er im Laufe des Tages nachtragen will.

Im selben `Read`-Aufruf hast du auch den Vortagsabschnitt (falls vorhanden) — nutze ihn, um im Gespräch konkret Bezug zu nehmen statt generische Fragen zu stellen, und merk dir die offenen Todos vom Vortag (`- [ ]`) — die werden später abgehakt.

Lies zusätzlich den Wochenbericht der **Vorwoche** (`KW NN-1`), falls er existiert. Den brauchst du für den Vikunja-Abgleich in Frage 4 des Gesprächs: montags stehen die abgehakten Todos der letzten Tage noch in der alten Datei. Fehlt sie, ist das kein Fehler.

### 4. Vikunja-Check im Hintergrund starten und Kalender abfragen

Starte den Vikunja-Check **im Hintergrund**, damit das Interview sofort losgehen kann. Sinn der Sache: Jan trägt Termine und Wartungs-Todos in Vikunja ein und vergisst sie zwischen Tagebuch-Sessions — wenn sie morgens automatisch in den Tages-Ziele-Block wandern, kann er sie über das Tagebuch abhaken. Den Check parallel zum Interview laufen zu lassen spart spürbar Wartezeit am Morgen.

Vorgehen: Rufe per `Agent` tool den Subagent `vikunja-agent` mit `run_in_background: true` auf:

- `subagent_type`: `vikunja-agent`
- `description`: kurz, z. B. „Vikunja-Tasks heute/überfällig"
- `prompt`: `Operation: list-due-today-or-overdue. Heutige fällige und überfällige Tasks als Markdown-Liste zurückgeben (oder 'keine'), wie in der Agent-Doku.`
- `run_in_background`: `true`

Der Agent retourniert eine Markdown-Liste mit Titeln (oder das Wort `keine`). Bis du Frage 4 erreichst, ist die Notification mit dem Ergebnis typischerweise da — der Agent macht 5–6 MCP-Calls auf Haiku, das dauert grob 5–10 Sekunden, und dazwischen liegen mindestens zwei Q&A-Turns.

**Fehlerfall:** Wenn der Agent eine `⚠️ Vikunja-Server nicht erreichbar`-Antwort liefert, gib einmalig eine kurze Notiz im Chat aus:

> ⚠️ Vikunja-Server gerade nicht erreichbar — ich überspringe den Task-Check und mach mit dem Tagebuch weiter.

Dann ohne Vikunja-Liste fortfahren. Der Tagebucheintrag ist wichtiger als der Task-Check, und Jan soll den Ausfall mitbekommen — aber abbrechen tut die Skill nicht.

**Kalender direkt danach abfragen.** Während der Vikunja-Agent im Hintergrund läuft, hol die heutigen Termine per `mcp__caldav-mcp__list_events` aus Jans Kalender bei mailbox.org. Das ist ein einzelner Aufruf und braucht keinen Subagent:

- `calendarUrl`: `/caldav/Y2FsOi8vMC8zMQ/` (Kalender „Kalender", der Standardkalender)
- `start`: heute `00:00:00` mit Offset, z. B. `2026-08-17T00:00:00+02:00`
- `end`: heute `23:59:59` mit demselben Offset

Stimmt die URL nicht mehr, hol sie über `mcp__caldav-mcp__list_calendars` neu. Die Kalender `Aufgaben`, `Computer`, `Erledigt` und `Soon` enthalten nur VTODO und bleiben außen vor, dafür ist Vikunja zuständig.

**Der Offset im Zeitfenster ist Absicht, ersetz ihn nicht durch `Z`.** Ganztägige Termine kommen als reines Datum mit `wholeDay: true` (`"start":"2026-08-17"`), ohne Uhrzeit und ohne Umrechnung. Ein Fenster von lokal `00:00:00` bis `23:59:59` deckt Jans Tag genau ab, ein UTC-Fenster wäre um zwei Stunden verschoben.

**Zeiten kommen in UTC zurück und müssen umgerechnet werden.** `list_events` liefert `...Z`, Jan lebt in Europe/Berlin: im Sommer plus zwei Stunden, im Winter plus eine. Ein Termin auf `12:30:00.000Z` ist im August 14:30 Uhr. Rechne einmal um und benutz danach nur noch die lokale Zeit, in der Rückmeldung wie im Eintrag. Ganztägige Termine (`wholeDay: true`) tragen ein reines Datum und werden nicht umgerechnet.

**Serientermine sind schon aufgelöst.** Eine wöchentliche Besprechung liefert einen Eintrag für den heutigen Tag, erkennbar an `recurring: true`. Behandle sie wie jeden anderen Termin. Dass mehrere Einträge sich dieselbe `uid` teilen, spielt hier keine Rolle, weil nur gelesen wird.

**Fehlerfall:** Ist der CalDAV-Server nicht verbunden, gib einmalig eine kurze Notiz im Chat aus:

> ⚠️ CalDAV-Server nicht verbunden — führ bitte `/mcp` aus, wenn du die Termine brauchst. Ich mach solange ohne Kalender weiter.

Dann ohne Termine fortfahren, genau wie bei Vikunja.

**Wochenplan lesen.** Jan pflegt in `{VAULT_PATH}/Auszeit-Plan.plan.md` einen Wochenplan, der im Frontmatter unter `weeks:` pro Tag Vorhaben hält: Montag bis Freitag `weiterbildung`, `homelab`, `haushalt`, `anlass`, `sonstiges`, am Wochenende nur `notiz`. Lies die Datei mit `Read` (das Frontmatter reicht) und such den Tag, dessen `date` dem heutigen Datum entspricht. Felder mit leerem String zählen nicht. Gibt es die Datei, die Woche oder den Tag nicht, oder sind alle Felder leer, geh ohne Hinweis weiter. Gepflegt wird der Plan über den Skill `wochenplan`, hier wird er nur gelesen.

Alles, was über das Lesen hinausgeht — Termine anlegen, ändern, löschen — steht im Skill `mailbox-assistent` und hat im Tagebuch nichts zu suchen.

## Schnellmodus: Update ohne Interview

Wenn Jans Nachricht mit `Update:` beginnt (großes U, mit Doppelpunkt), überspring das komplette Interview **und auch den Vikunja-, Kalender- und Wochenplan-Check (Schritt 4)**. Jan hat den Text schon selbst formuliert und will ihn nur als Nachtrag zu einem bestehenden Eintrag eingetragen haben — ein neuer Tagesplan steht nicht an.

Vorgehen:

1. Entferne das `Update:`-Präfix aus Jans Nachricht.
2. Wende die Textpflege (Umlaute, Grammatik, Tippfehler) auf den übrigen Text an.
3. Schreibe in den Wochenbericht:
   - **Heutiger Abschnitt existiert schon** → hänge den bereinigten Text unter dem Abschnitt an, eingeleitet mit `**Update:**` (Englisch, großes U, genau so), z. B.: `\n\n**Update:** {bereinigter Text}\n`.
   - **Heutiger Abschnitt existiert noch nicht** → lege `## {Wochentag}` neu an und füge den bereinigten Text direkt darunter ein — ohne `**Update:**`-Präfix, denn es ist der erste Eintrag des Tages.
4. Danach: Todos abhaken (mit `Edit` tool).
5. Kurze Rückmeldung: in welche Datei und unter welchen Abschnitt geschrieben wurde. Keine Fragen, keine Nachhaken.

Das `Update:`-Signal ist bewusst — das Interview zum Vortag ist bereits gelaufen. Jan trägt jetzt nur noch eine zusätzliche Information nach, die später am Tag eingefallen ist.

## Schnellmodus: Ergebnis einer gemeinsamen Arbeit festhalten

Bittet Jan darum, das Ergebnis einer gemeinsamen Arbeit im Tagebuch festzuhalten (z. B. „halt das mal im Tagebuch fest" nach einem gelösten Problem oder einer fertigen Einrichtung), entfallen Interview und der Vikunja-, Kalender- und Wochenplan-Check.

1. Fass Problem und Lösung kurz aus der Session zusammen, in Jans Stil, als `**Update:**` unter dem heutigen Abschnitt. Gibt es den Abschnitt noch nicht, schreib einen normalen Eintrag ohne Präfix.
2. Nimm nur auf, was in der Session belegt ist (Namen, Zahlen, Ursachen). Was nur vermutet ist, markier als Vermutung oder lass es weg.
   **Kurz halten:** Das Update umfasst höchstens zwei, drei Sätze und nennt nur den Kern: was war das Problem oder Ziel, was ist das Ergebnis. Keine Details wie Befehle, Dateipfade, Zwischenschritte oder verworfene Wege. Das Tagebuch soll lesbar bleiben, die Details stehen in Commits, Doku und Session.
3. Zeig den Entwurf im Chat und schreib erst nach Bestätigung. Du siehst nur die Session, nicht, was Jan sonst erlebt hat.
4. Keine Todos abhaken, keine neuen Ziele anlegen.

## Text analysieren

Wenn Jan beim Skill-Aufruf bereits Text mitgegeben hat, analysiere ihn **bevor** du Fragen stellst. Extrahiere daraus, was schon klar ist:

- **Zeitbezug (Gestern/Heute):** Meist aus dem Kontext ableitbar (Vergangenheitsform, „Guten Morgen", „Gestern habe ich..."). Nur fragen, wenn wirklich unklar.
- **Was gut lief:** Positiv formulierte Aktivitäten, Erfolge, Freude → kein Nachfragen nötig.
- **Was nicht gut lief:** Negative Formulierungen oder ein klares „eigentlich nichts" → kein Nachfragen nötig.
- **Ziele für heute:** Wenn Jan konkrete Pläne nennt → übernehmen. Wenn unklar oder fehlend → nachfragen.
- **Sonstiges:** Weitere Gedanken, Beobachtungen, Gefühle → einweben, nicht nochmal fragen.

**Faustregel:** Frag nur, was du wirklich nicht weißt. Ein Text, der alle fünf Dimensionen abdeckt, braucht kein Interview — dann bleibt nur Frage 0, danach geht es zum Entwurf. Bei lückenhaftem Text fragst du gezielt nach, was fehlt.

## Das Gespräch

Stelle nur die Fragen, die der Starttext nicht beantwortet hat — **einzeln**, eine nach der anderen, mit Pause für die Antwort. Wenn alle Dimensionen bereits klar sind, stell nur Frage 0 und geh dann zum Entwurf.

### 0. Nachfrage zu den Gewohnheiten

Jan will hier einen Buddy, der von sich aus nachhakt, weil Lernen und Lesen sonst untergehen. Deshalb läuft diese Frage auch bei vollständigem Starttext.

Geh die Liste „Woran Claude erinnert" im Handoff durch und prüf für den **Vortag**, was schon beantwortet ist: im Starttext, im Vortagsabschnitt oder durch ein abgehaktes Ziel. Gewohnheiten, die am Vortag nicht dran waren (Lernen am Sonntag), fallen weg. Nach dem Rest fragst du in **einer** kurzen Nachricht, locker und konkret:

> Hey, hast du gestern gelesen? Welches Buch, und wie viele Seiten hast du geschafft?

- Ist Lesen erwähnt oder abgehakt, fehlt aber die Seitenzahl, frag nur nach ihr.
- Ist alles beantwortet, entfällt die Frage.
- Ein Nein ist eine Antwort: kein Vorwurf, keine zweite Nachfrage. Fehlt dieselbe Gewohnheit laut Wochenbericht zum dritten Mal in Folge, sag es in einem Satz und frag, was dazwischenkommt.
- Hat es geklappt, freu dich kurz mit, ein Satz reicht.

Die Antwort kommt in den Fließtext, beim Lesen mit Buch und Seitenzahl, damit der Wochenrückblick sie zusammenzählen kann. In den beiden Schnellmodi entfällt die Frage.

### 1. Heute oder gestern?

**Überspringen wenn:** der Zeitbezug aus dem Starttext eindeutig hervorgeht (z. B. Vergangenheitsform + „Gestern habe ich...", oder explizites „Heute").

Falls unklar: Ermittle per Bash die aktuelle Stunde:

```bash
date +%H
```

Verwende `AskUserQuestion` mit einer Single-Select-Auswahl. Stelle die Optionen so zusammen:
- Vor 10 Uhr: Optionen `["Gestern", "Heute"]` — Gestern ist die erste und damit vorausgewählte Option.
- Ab 10 Uhr: Optionen `["Heute", "Gestern"]` — Heute ist die erste und damit vorausgewählte Option.

Das steuert nur die Zeitform im geschriebenen Text — die Einordnung in die Datei bleibt unberührt (immer heutiger Wochentag).

### 2. Was lief gut?

**Überspringen wenn:** der Starttext klare positive Momente enthält (Erfolge, Freude, erledigte Aufgaben).

Falls unklar oder fehlend — Frage: **"Was lief gut?"**

Wenn aus dem Vortags-Abschnitt schon etwas Positives hervorgeht, das Jan nicht nennt, sprich es kurz an. Jan neigt dazu, sich auf Probleme zu fokussieren — hilf ihm, die guten Dinge bewusst zu machen.

### 3. Was lief nicht so gut?

**Überspringen wenn:** der Starttext negative Momente erwähnt oder sinngemäß „eigentlich nichts" signalisiert.

Falls unklar oder fehlend — Frage: **"Was lief nicht so gut oder hat dich geärgert?"**

Ehrlich, nicht verurteilend. Wenn du Muster siehst (z. B. dasselbe Ärgernis taucht mehrfach auf), nenne es beiläufig, aber mach keine Therapie draus.

### 4. Ziele für heute

**Überspringen wenn:** der Starttext bereits konkrete Tagesziele nennt (z. B. „Heute fahre ich zu...", „Am Abend will ich..."). Vikunja-Tasks und Kalendertermine trotzdem einbauen — die kommen immer dazu, unabhängig davon, ob die Frage gestellt wird.

**4a. Vor der Frage:** Hol das Ergebnis des Hintergrund-Agents aus Vorbereitung 4 ab.

- **Notification kam schon an** (Regelfall) → du kennst die Liste.
- **Agent läuft noch** → kurz warten, bis die Notification eintrifft. Sollte selten vorkommen; falls doch und der Agent merklich hängt, ohne Liste weitermachen und das im Chat erwähnen.
- **Agent hat eine `⚠️`-Meldung geliefert** → kein zweiter Hinweis, der wurde in Vorbereitung 4 schon abgegeben. Einfach ohne Liste weiter.

**4b. Vikunja-Abgleich (Drift-Check):** Bevor du die Liste filterst oder erwähnst, prüf für jeden Task, ob er im Tagebuch längst abgehakt ist. Vergleiche jeden Task-Titel mit den `- [x]`-Zeilen aus dem aktuellen und dem Vorwochen-Wochenbericht (Schritt 3), jeweils ohne das `✅ {Datum}`-Suffix. Titel werden beim Übernehmen unverändert kopiert, ein exakter Textvergleich reicht.

Ein Treffer heißt: im Tagebuch erledigt, in Vikunja noch offen. Frag dann nach — eine einzige Rückfrage für alle Treffer:

> In Vikunja steht *„Heizungsrechnung bezahlen"* noch offen, im Tagebuch hast du ihn am Freitag abgehakt. Soll ich ihn in Vikunja schließen?

Auf Bestätigung schließt der `vikunja-agent` die bestätigten Tasks in einem Aufruf. Die fallen damit aus der Liste raus und kommen **nicht** in die heutigen Ziele. Lehnt Jan ab, bleibt der Task in der Liste und wird ganz normal behandelt.

Der Abgleich läuft **vor** dem Wochenend-Filter, also auch am Samstag und Sonntag. Ein längst erledigter Arbeits-Task ist kein Wochenend-Ballast, sondern eine Rückfrage von fünf Sekunden.

**4c. Wochenend-Filter (Arbeits-Tasks):** Ist der heutige Wochentag (aus Schritt 1) ein **Samstag oder Sonntag**, entferne alle Tasks aus dem Arbeitsprojekt **CHECK24-BU** aus der Vikunja-Liste, bevor du sie erwähnst oder in die Ziele übernimmst — erkennbar am Projekt-Label `*CHECK24-BU*` in der Agent-Ausgabe. Der Grund: Jan arbeitet am Wochenende nicht, und ein Arbeits-Task im Wochenend-Tagebuch ist nur Ballast, den er ohnehin erst am Montag anfassen kann. Fällige oder überfällige CHECK24-Tasks tauchen dadurch nicht am Wochenende auf, sondern erst wieder im nächsten Montags-Eintrag. Alle anderen Projekte (privat, Haushalt, Finanzen etc.) bleiben auch am Wochenende drin — der Filter gilt nur für die Arbeit. Bleibt nach dem Filtern nichts übrig, behandle die Liste wie `keine`.

Wenn die Liste **Treffer enthält** (also nicht `keine`), erwähne sie kurz vor der Frage, damit Jan sieht, was sowieso schon ansteht. Beispiel:

> Bevor wir zu deinen Tageszielen kommen: in Vikunja stehen heute drei offene/überfällige Tasks — *„Heizungsrechnung bezahlen"*, *„Backup Hermes-agent konfigurieren"*, *„Mailbox-Vertrag reduzieren"*. Die nehm ich automatisch in deine Ziele auf.

Dann die Frage: **"Was nimmst du dir darüber hinaus für heute vor?"**

Wenn die Liste leer ist (`keine`) oder nicht verfügbar, einfach die Standardvariante: **"Was nimmst du dir für heute vor?"**

**4d. Termine aus dem Kalender gehören genauso dazu.** Was in Vorbereitung 4 zurückkam, nennst du Jan im selben Atemzug wie die Vikunja-Tasks, mit lokaler Uhrzeit und Titel. Termine mit Uhrzeit übernimmst du in die Ziele. Beispiel:

> Im Kalender steht heute außerdem ein Termin: *14:30 Uhr, Gespräch mit der Headhunterin*. Den nehm ich mit in deine Ziele auf.

Termine sind Verabredungen mit anderen, keine Vorhaben, die Jan sich selbst setzt — deshalb stehen sie **ganz oben** im Ziele-Block, vor allem anderen. Format: `- [ ] {HH:MM} Uhr {Titel}`.

**Ganztägige Termine werden kein Ziel.** Meist markieren sie nur, dass etwas passiert (Vertragsende, Abschaltung, Feiertag), ohne dass Jan etwas dafür tun muss; ein abzuhakendes Ziel daraus ist Ballast. Nenn sie im Chat und übernimm sie nur, wenn Jan es sagt, etwa bei einem Geburtstag, an dem er anrufen will. Beschreibungsfelder (Links, Notizen) gehören nicht ins Ziel; wenn dort etwas Wichtiges steht, erwähn es im Chat oder im Fließtext.

**Der Wochenplan gehört ebenfalls dazu.** Was aus Vorbereitung 4 für heute im Plan steht, nennst du Jan zusammen mit Terminen und Vikunja-Tasks, mit dem Blocknamen, z. B. *„Laut Wochenplan stehen heute an: Weiterbildung (k8s-internals und linux-advanced, je eine Stunde), Haushalt (Schrank aufräumen)."* Die Blöcke übernimmst du als Ziele im Format `- [ ] {Block}: {Text}`, direkt nach den Terminen. Eine `notiz` vom Wochenende erwähnst du nur, sie wird kein Ziel. Steht für heute nichts im Plan, sag nichts dazu.

Gibt es keine Termine, sag nichts dazu. Ein „heute nichts im Kalender" ist Rauschen.

Jans Antworten **plus** die Vikunja-Tasks landen später als Obsidian-Tasks (`- [ ]`) im Eintrag — Termine zuerst, dann die Wochenplan-Blöcke, dann Jans eigene Ziele, danach die Vikunja-Einträge mit reinem Titel (kein Projekt-Präfix, keine Markierung als „aus Vikunja"). Frage konkret nach, wenn Jans eigene Antwort zu schwammig ist ("heute produktiv sein" → was heißt das?).

**4e. Ausnahme: fixe Tagesroutine gehört nicht in die Ziele.** Laufen gehen und ins Fitnessstudio fahren sind fester Teil von Jans Tagesablauf, kein Ziel, das er sich für den Tag vornimmt — vergleichbar mit Zähneputzen. Auch wenn Jan sie im Starttext erwähnt, werden sie **nicht** als `- [ ]`-Ziel aufgenommen und im Fließtext höchstens beiläufig erwähnt, nicht als Vorhaben. Erwähnt Jan sie explizit als abgeschlossen (z. B. "war laufen"), reicht das im Fließtext, ohne separaten Abhak-Eintrag.

### 5. Sonst noch was?

**Überspringen wenn:** der Starttext bereits persönliche Beobachtungen, spontane Gedanken oder sonstige Notizen enthält, die nicht in die anderen Kategorien passen.

Falls der Text noch Raum lässt — Frage: **"Sonst noch was auf dem Herzen?"**

Freitext-Raum für alles, was nicht in die Schubladen oben passt — Träume, Beobachtungen, spontane Gedanken, geplante Treffen. Jan schreibt sowas gerne und es gehört zum Tagebuch-Charakter.

## Den Eintrag schreiben

Formuliere aus den Antworten einen **zusammenhängenden Fließtext** in Jans Stil. Beobachtungen zu seinem Stil:

- Eine Begrüßung ("Guten Morgen", "liebes Tagebuch") steht im Eintrag **nur, wenn Jan sie in seinem Text selbst geschrieben oder gesagt hat**. Fehlt sie im Starttext, beginnt der Eintrag direkt mit dem Inhalt. Nie von dir aus ergänzen, auch wenn frühere Einträge so beginnen.
- Wechselt locker zwischen Vortag-Rückblick und Tagesplanung.
- Persönlich, ich-erzählend, kein Business-Deutsch.
- Emojis sparsam (😜 kommt vor, aber selten).
- Kein „Dear Diary"-Pathos, eher nüchterne Reflexion.

**Struktur des Eintrags:**

```markdown

## {Wochentag}

{Fließender Text (Begrüßung nur, wenn Jan sie selbst geschrieben hat), der was gut lief und was nicht integriert —
je nach Antwort auf Frage 1 im Tempus passend: "Gestern habe ich…" vs. "Heute früh…"}

{Falls „Sonst noch was" Inhalt hat: nahtlos einweben, nicht als separater Abschnitt.}

**Ziele für heute:**
- [ ] Ziel 1
- [ ] Ziel 2
- [ ] Ziel 3
```

**Wenn der Abschnitt für heute schon existiert** (Update-Fall), verwende stattdessen:

```markdown

**Update:** {fließender Text mit den neuen Antworten}

{Falls neue Ziele genannt wurden, als zusätzliche `- [ ]`-Tasks unter dem bestehenden Ziele-Block oder — falls keiner da ist — als neuer kleiner Block.}
```

### Textpflege

Bevor der Eintrag rausgeht:

1. **Korrekturen** laut `german-text.md`: Umlaute aus `ae`/`oe`/`ue` herstellen, `ss`/`ß` kontextgerecht, Tippfehler und Grammatik still korrigieren.
2. **ASCII-Smileys ersetzen**: Alle Textemoticons durch passende Emoji ersetzen — z. B. `:-)` → 😊, `:-(` → 😢, `;-)` → 😉, `:-D` → 😄, `:-P` → 😛, `:-/` → 😕. Kontext beachten, damit das Emoji zur Stimmung passt.
3. **Leichte stilistische Überarbeitung** erlaubt: Sätze flüssiger machen, holprige Formulierungen glätten, Wiederholungen entfernen — solange Sinn und Jans Stimme erhalten bleiben. Keine inhaltlichen Änderungen, keine fremden Formulierungen, die nicht nach Jan klingen.

### Entwurf zeigen und bestätigen lassen

Gib den Eintrag erst im Chat aus — vollständig, als Markdown-Codeblock — und frag kurz, ob er so passt. Erst wenn Jan bestätigt, in die Datei schreiben. Das kostet nichts und vermeidet, dass eine schiefe Formulierung gleich auf der Platte landet.

### In die Datei schreiben

1. **Datei existiert nicht** (z. B. erster Tagebucheintrag der Woche):
   Verwende `Write` mit folgendem Grundgerüst (`NN` zweistellig wie im Dateinamen, `date` ist das heutige Datum; die Vorlage liegt in `_templates/Wochenbericht.md`):
   ```markdown
   ---
   titel: Wochenbericht KW NN
   date: YYYY-MM-DD
   status: open
   tags:
     - diary
   ---

   ## {Wochentag}

   {Eintrag}
   ```

2. **Datei existiert** (Regelfall — Eintrag für einen weiteren Wochentag oder Update):
   - Du hast die Datei in Schritt 3 schon eingelesen.
   - Nutze `Edit`, um den neuen Block am Dateiende anzufügen. Als Anker-String die letzte Zeile (oder die letzten 2–3 Zeilen) der Datei nehmen.

**Wichtig zu `Edit`:** Der `old_string` muss in der Datei eindeutig sein. Häufige Anker (`**Ziele für heute:**`) tauchen mehrfach auf — pack daher genug Kontext drumherum, dass die Stelle eindeutig matcht.

### Vortags-Todos abhaken

Nach dem Schreiben des neuen Eintrags die Todos aus dem Vortagsabschnitt abhaken — aber nur die, die Jan im Interview als erledigt bestätigt hat:

- Ersetze `- [ ] {text}` durch `- [x] {text} ✅ {YYYY-MM-DD}` per `Edit` tool
- Datum = das Datum des **Vortags**, nicht heute
- Nicht erledigte Todos unangetastet lassen
