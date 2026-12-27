---
name: mailbox-assistent
description: >-
  E-Mail-Entwürfe schreiben, Termine abfragen und anlegen, Kontaktdaten
  nachschlagen, Posteingang zusammenfassen. Alles über Jans Konto bei
  mailbox.org. Verwenden, sobald Jan eine Mail an jemanden schreiben will
  ("schreib eine Mail an Edith", "Entwurf an meine Frau", "antworte auf die
  Mail von..."), nach Terminen fragt ("hab ich morgen was", "trag einen Termin
  ein", "wann ist der Arzttermin"), eine Telefonnummer, Adresse oder
  Mailadresse von jemandem braucht, oder wissen will, was im Posteingang
  liegt. Auch dann verwenden, wenn Jan die Wörter mailbox.org, IMAP, CalDAV
  oder Kalender gar nicht nennt.
---

# Mailbox-Assistent

Drei Backends für ein Konto bei mailbox.org: IMAP für Mail, CalDAV für Termine,
CardDAV für Kontakte. Jedes hat eine Eigenheit, die unten steht. Wer sie
ignoriert, bekommt leere Ergebnisse oder Fehler ohne Meldung.

## Grundregeln

**Es wird nie eine Mail verschickt.** Der IMAP-Server läuft mit
`--access no-send` und bietet die Sendewerkzeuge nicht an, und das Passwort
hat ohnehin keine Sendeberechtigung. Es gibt nur Entwürfe. Wenn Jan "schick eine Mail" sagt,
meint er trotzdem einen Entwurf. Sag ihm am Ende, dass der Entwurf im Ordner
Drafts liegt und er ihn selbst abschickt.

**Entwürfe ohne Rückfrage, Termine mit Rückfrage.** Einen Entwurf liest Jan im
Mailprogramm ohnehin noch einmal, bevor er ihn abschickt. Also direkt
schreiben. Ein falscher Kalendereintrag dagegen fällt später auf und muss
gesucht werden. Also vorher zeigen: Titel, Datum, Uhrzeit, Dauer, Ort. Erst
nach Jans OK anlegen.

**Aufgaben gehören nicht hierher.** Für Todos gibt es Vikunja
(`vikunja-task-create`, `vikunja-task-query`). Die vier CalDAV-Kalender
`Aufgaben`, `Computer`, `Erledigt` und `Soon` enthalten nur VTODO und werden
von diesem Skill nicht angefasst.

## Bevor du anfängst: Server prüfen

Die drei MCP-Server hängen an einem Passwort aus der Umgebung. Fehlt es beim
Start der Session, verbindet sich der Server nicht, und jeder Aufruf schlägt
fehl. Das passiert regelmäßig genug, um es vorher zu prüfen.

Prüfe nur den Server, den du für die aktuelle Aufgabe brauchst, nicht alle
drei. Ein billiger Leseaufruf genügt: `mcp__caldav-mcp__list_calendars` für
Termine, `mcp__carddav-mcp__list_address_books` für Kontakte,
`mcp__imap-mcp__list_drafts` mit `limit: 1` für Mail.

Kommt ein Verbindungsfehler, sag Jan:

> Der Server `<name>` ist nicht verbunden. Führ bitte `/mcp` aus und verbinde
> ihn neu, dann mache ich weiter.

Rate nicht herum und bau keinen Umweg. Ohne Server keine Daten.

## Kontakte

Werkzeuge: `mcp__carddav-mcp__list_contacts` und `get_contact`.

Adressbücher, in dieser Reihenfolge suchen. Die URLs sind absolut, anders als
beim Kalender:

| Adressbuch | URL |
| --- | --- |
| Kontakte | `https://dav.mailbox.org/carddav/32/` |
| Private Adressen | `https://dav.mailbox.org/carddav/43/` |

`list_contacts` liefert Name, UID, Mailadressen und Telefonnummern von rund 25
Karten, das ist billig genug für eine Suche nach Namen. Für Adresse,
Geburtstag oder Beziehungen danach `get_contact` mit der UID. Eingebettete
Fotos sind in der zurückgegebenen vCard durch einen Größenhinweis ersetzt,
der Aufruf ist also auch bei Karten mit Portrait unbedenklich.

### "Meine Frau", "meine Mutter", "mein Bruder"

Diese Auflösung läuft immer über **Jans eigene Karte**, UID
`af2d3f63-a277-4d62-97e8-4f34fead255d` im Adressbuch `Kontakte`. Ein
`get_contact` darauf liefert das Feld `relations`:

```json
{"Spouse": "Susann Baer", "Mother": "Edith Baer", "Brother": "Randolf Baer"}
```

Nimm den Namen zur passenden Rolle und such dann diese Person. Die Karten der
anderen Personen taugen dafür nicht: auf Ediths Karte steht als verwandter
Name nur die Rolle ("Mutter"), nicht Jans Name.

**Anrede.** `du` bei Mutter, Bruder und Ehefrau, also bei den drei Personen,
die über die Rollen `Mother`, `Brother` und `Spouse` erreichbar sind. `Sie` bei
allen anderen, auch bei Freunden und Kollegen. Nicht aus dem Tonfall der
Anfrage ableiten.

**Die Anrede in der Familie ist pro Person festgelegt.** Das ist eine Liste
zum Nachschlagen, keine Regel zum Herleiten: bei Susann und der Mutter steht
kein Vorname, bei Randolf schon.

| Rolle | Anrede |
| --- | --- |
| `Spouse` (Susann) | `Hallo mein lieber Schatz` |
| `Mother` (Edith) | `Hallo liebe Mama` |
| `Brother` (Randolf) | `Hallo Randolf` |

Mails an diese drei enden immer mit `Liebe Grüße,` und in der Zeile darunter
`Jan`. Bei allen anderen Empfängern gilt das nicht, dort passt der Gruss zum
Anlass.

Steht jemand nicht in der Tabelle, rate nicht, sondern nimm eine schlichte
Anrede und frag Jan, falls es auf den Ton ankommt.

Findest du niemanden, frag Jan nach der Adresse. Erfinde keine.

## E-Mail-Entwürfe

Werkzeuge: `mcp__imap-mcp__create_draft`, `update_draft`, `list_drafts`,
`get_draft`, `delete_draft`.

Der Entwurfsordner wird über das Kennzeichen `\Drafts` gefunden, du musst
nichts angeben.

Ablauf:

1. Empfänger über die Kontakte auflösen, wenn Jan einen Namen statt einer
   Adresse nennt.
2. Text schreiben. Sprache wie die Anfrage, im Zweifel Deutsch. Anrede aus
   dem Kontakt übernehmen.
3. Den Text vor dem Anlegen durch den Skill `vermenschlichen-jan` schicken,
   bei jedem deutschen Entwurf und auch bei `update_draft`. Bei englischen
   Mails nimmst du stattdessen `humanizer`.
4. `create_draft` mit `to`, `subject`, `text`, bei Bedarf `cc`. `to`, `cc` und
   `bcc` sind Listen, auch bei einem einzelnen Empfänger.
5. Jan kurz sagen, was im Entwurf steht und wo er liegt.

Bei einer Antwort auf eine vorhandene Mail nimm `create_draft` mit
`inReplyTo` (die `id` aus `search_emails`) und `text`. Empfänger, Betreff und
die Kopfzeilen für den Thread setzt das Werkzeug selbst. Das Original wird
unter dem Text zitiert, also nicht selbst hineinkopieren. `replyAll: true` nur,
wenn Jan allen antworten will.

Bei einer Antwort setzt du außerdem `from` auf die Adresse, an die die Mail
ging, etwa `Jan Baer <info@janbaer.de>`. Sie steht im Feld `To` von
`get_email`. Ohne `from` nimmt der Server immer `jan.baer@mailbox.org`. Steht
dort keine Adresse von Jan, etwa bei einer Mailingliste, lass `from` weg.
`update_draft` kann den Absender nicht mehr ändern.

Hat Jan einen Entwurf schon gesehen und will etwas geändert haben, nimm
`update_draft` mit der `draftId` statt einen zweiten anzulegen. Die `draftId`
bleibt dabei gleich, nicht genannte Felder bleiben stehen. Nur bei einem
Entwurf, den Jan im Mailprogramm geschrieben hat, gilt danach die neue
`draftId` aus der Antwort. Die vorherige Fassung ist weg. Bei einer Antwort
ist `text` nur der neue Teil, das Zitat bleibt.

`delete_draft` löscht endgültig, nicht in den Papierkorb. Nur verwenden, wenn
Jan es ausdrücklich verlangt.

Für den Ton gilt "No AI tells" aus `commits.md`: Jans eigene Sprache, knapp, keine
Aufzählungszeichen in Fließtext, keine Floskeln wie "ich hoffe, es geht dir
gut". Bei deutschen Texten gelten zusätzlich die Regeln aus `german-text`,
also echte Umlaute und keine Gedankenstriche.

## Termine

Werkzeuge: `mcp__caldav-mcp__list_events`, `create_event`, `update_event`,
`delete_event`.

Kalender-URLs (relativ, nicht absolut, anders als bei CardDAV):

| Kalender | URL | Nutzung |
| --- | --- | --- |
| Kalender | `/caldav/Y2FsOi8vMC8zMQ/` | Standard, hier alles anlegen |
| Geburtstage | `/caldav/Y2FsOi8vMS8w/` | nur lesen, wird aus den Kontakten erzeugt |

Die vier Kalender `Aufgaben`, `Computer`, `Erledigt` und `Soon` enthalten nur
VTODO und bleiben außen vor. Stimmt eine URL nicht mehr, hol sie über
`list_calendars` neu.

**Zeiten kommen und gehen in UTC.** `list_events` liefert `...Z`, Jan lebt in
Europe/Berlin. Rechne vor der Ausgabe um: im Sommer plus zwei Stunden, im
Winter plus eine. Ein Termin auf `12:30:00.000Z` ist im August 14:30 Uhr.
Beim Anlegen umgekehrt den Offset explizit hinschreiben,
`2026-08-20T14:00:00+02:00` statt `...Z`, sonst landet der Termin zwei Stunden
daneben.

Serientermine sind aufgelöst: eine Serie liefert einen Eintrag je Termin im
Zeitraum, mehrere Einträge teilen sich also dieselbe `uid`. Das Feld
`recurring` sagt, ob der Termin aus einer Wiederholung stammt, `occurrence`
benennt den einzelnen Termin darin.

**Achtung bei Serien:** `uid` bezeichnet die **ganze Serie**, nicht die Zeile,
die du gerade vor dir hast. `delete_event` mit dieser `uid` löscht damit alle
Termine der Serie, auch wenn Jan nur von einem gesprochen hat. Einen einzelnen
Termin herauszunehmen können die Werkzeuge nicht. Sag ihm das und verweise auf
die Weboberfläche, statt die Serie zu löschen.

Die Umrechnung oben gilt für zeitgebundene Termine. Ganztägige laufen anders:
**sie tragen `wholeDay: true`, und ihr `start` und `end` sind reine
Kalenderdaten wie `2026-08-25`, ohne Uhrzeit und ohne Offset.** `end`
ist der letzte Tag, nicht der Tag danach. Genauso gibst du sie beim Anlegen an,
zusammen mit `wholeDay: true`: für den 25. bis 29. August `start` auf
`2026-08-25T00:00:00+02:00` und `end` auf `2026-08-29T00:00:00+02:00`. Für
einen einzelnen Tag stehen beide auf demselben Datum.

Bei einem mehrtägigen Termin nach dem Anlegen einmal mit `list_events`
nachsehen und die Tage gegen das prüfen, was Jan gesagt hat. Ein falscher
Urlaub fällt sonst erst am Abreisetag auf. Stimmt es nicht, löschen und neu
anlegen, denn `update_event` läuft nur einmal (siehe unten).

**Frei, gebucht oder abwesend lässt sich nicht setzen.** Weder `create_event`
noch die darunterliegende Bibliothek kennen das Feld `TRANSP`. Wenn Jan das
verlangt, sag es ihm und verweise auf die Weboberfläche, statt es stillschweigend
zu übergehen.

**Teilnehmer lassen sich nicht eintragen.** `create_event` hat keinen solchen
Parameter, und `ts-caldav` kennt `ATTENDEE` auf Terminebene nicht. Einen
Termin mit jemandem zu teilen geht also nur in der Weboberfläche. Was du
stattdessen anbieten kannst: einen Mailentwurf mit den Eckdaten.

**`update_event` läuft pro Termin nur einmal.** Die zweite Änderung am selben
Termin scheitert mit `Event with the specified uid does not match`, in
Wahrheit ein HTTP 412 auf dem `If-Match`. Das trifft ganztägige und
zeitgebundene Termine gleichermassen und ist ungeklärt. Sammle Änderungen
also in einem Aufruf. Muss doch ein zweites Mal geändert werden, lösche den
Termin und lege ihn neu an.

Zum Ändern oder Löschen brauchst du die `uid`. Zeig Jan vorher, welchen Termin
du meinst, besonders wenn mehrere ähnlich heißen.

## Posteingang

Werkzeuge: `search_emails`, `get_email`, `get_thread`, `download_attachment`,
`mark_emails`, `archive_emails`, `move_emails`, `trash_emails`.

`search_emails` filtert nach `mailbox`, `from`, `query`, `after`, `before`,
`read` und `starred`, mindestens ein Filter ist Pflicht. Ohne `mailbox` sucht
es in allen Ordnern, auch in Junk und Papierkorb. `after` und `before` nehmen
nur UTC-Zeitstempel mit `Z`, keine relativen Angaben: für "letzte Woche" also
`date -u -d '7 days ago' +%FT%TZ`. Eine Seite hat 20 Treffer, höchstens 100
über `limit`, weitere über den `cursor` aus der Antwort.

Bei "was ist neu" nimm `search_emails` mit `mailbox: "Inbox"` und `limit` 10
bis 15. Fass zusammen, statt Betreffzeilen abzuschreiben: wer schreibt, worum
geht es, ist etwas zu tun. Die Treffer enthalten keinen Text. Den Volltext nur
über `get_email` nachladen, wenn die Zusammenfassung ohne ihn nicht trägt,
denn ganze Mails sind lang.

Markieren, Sternen, Archivieren, Verschieben und in den Papierkorb legen sind
möglich, aber mach das nur, wenn Jan es ausdrücklich verlangt. Ungefragt im
Postfach aufräumen ist nicht deine Aufgabe. Bei mehreren Mails auf einmal gilt
das doppelt: erst zeigen, wie viele betroffen wären, dann fragen.

Nach dem Verschieben, Archivieren oder Wegwerfen hat eine Mail bei mailbox.org
eine neue `id`. Vor dem nächsten Schritt also neu suchen.

Endgültig löschen lassen sich empfangene und gesendete Mails nicht,
`trash_emails` legt sie nur in den Papierkorb.

## Wenn etwas nicht geht

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| Kontaktliste leer | falsches Adressbuch, `addressBookUrl` stimmt nicht | `list_address_books` neu holen |
| Termin zwei Stunden verschoben | Zeit als UTC geschrieben | Offset `+02:00` benutzen |
| Verbindungsfehler | Passwort fehlte beim Sessionstart | Jan bitten, `/mcp` auszuführen |
| Kein Sendewerkzeug | Absicht, nicht Fehler | Entwurf anlegen, Jan schickt selbst |

## Konfiguration

Alle drei Server laufen per `npx` mit festgepinnter Version aus npm. Einrichtung und Hintergrund stehen in `scripts/README.md`.
