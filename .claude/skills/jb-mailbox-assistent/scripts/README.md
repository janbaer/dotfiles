# Konfiguration der MCP-Server

Die Serverliste liegt in `~/Projects/nixos-config/modules/home/dev/files/claude/projects.mcp.json`
und wird von home-manager nach `~/Projects/.mcp.json` verlinkt. Benutzername
und Passwörter stehen dort nur als Platzhalter, die Werte legt der Wrapper
`claudeRun` aus `gopass` in die Umgebung.

Alle drei Server laufen aus npm, per `npx` mit festgepinnter Version
(`imap-mcp@5.0.2`, `caldav-mcp@2.0.1`, `carddav-mcp@1.0.1`). Alle eigenen Pull Requests
sind upstream gemergt, die lokalen Klone und der Branch `mailbox` werden nicht
mehr gebraucht. Ein Versionssprung ist eine Änderung in `projects.mcp.json`
und gehört geprüft: 2.x von `caldav-mcp` hat schon einmal das Ausgabeformat
von `list_events` geändert, und die Tool-Namen beider DAV-Server sind seit der
Umstellung snake_case (`list_events`, `get_contact`).

`imap-mcp` muss mit `--access no-send` starten. Ohne die Option gilt
`everything`, und der Server bietet auch die Sendewerkzeuge an.
