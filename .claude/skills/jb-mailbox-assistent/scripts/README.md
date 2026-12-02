# Konfiguration der MCP-Server

Die Serverliste liegt in `~/Projects/nixos-config/modules/home/dev/files/claude/projects.mcp.json`
und wird von home-manager nach `~/Projects/.mcp.json` verlinkt. Benutzername
und Passwörter stehen dort nur als Platzhalter, die Werte legt der Wrapper
`claudeRun` aus `gopass` in die Umgebung.

`caldav-mcp` und `carddav-mcp` laufen aus npm, per `npx` mit festgepinnter
Version (`caldav-mcp@2.0.1`, `carddav-mcp@1.0.1`). Alle eigenen Pull Requests
sind upstream gemergt, die lokalen Klone und der Branch `mailbox` werden nicht
mehr gebraucht. Ein Versionssprung ist eine Änderung in `projects.mcp.json`
und gehört geprüft: 2.x von `caldav-mcp` hat schon einmal das Ausgabeformat
von `list_events` geändert, und die Tool-Namen beider Server sind seit der
Umstellung snake_case (`list_events`, `get_contact`).

Nur `imap-mini-mcp` läuft noch aus einem lokalen Klon:

| Server | Verzeichnis | Grund |
| --- | --- | --- |
| `imap-mini-mcp` | `~/Projects/imap-mini-mcp`, Branch `main` des Originals (`florianbuetow`) | einziger IMAP-Server, der Entwürfe kann und nicht senden kann, nicht auf npm veröffentlicht |

Zum Einrichten oder Aktualisieren gibt es `scripts/setup-mcp-servers.sh`
neben dieser Datei. Es holt das Repository, stellt es auf den richtigen
Branch und baut es. Jan ruft es selbst auf, einmal pro Rechner, du brauchst es
im Gespräch nicht.

Sobald `imap-mini-mcp` auf npm liegt, läuft es auch per `npx`, und dann
können das Skript und dieser Abschnitt weg.
