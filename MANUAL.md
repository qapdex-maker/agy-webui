# Antigravity Studio WebUI (`agy-webui`) — Benutzerhandbuch

> **Gilt für:** `agy-webui` (Expo / React Native Web + Node.js 24 Bridge) unter Termux Native  
> **Stand:** Pilot Phase 0–4

Dieses Handbuch beschreibt Schritt für Schritt, wie Sie **Antigravity Studio WebUI** installieren, starten, absichern und im täglichen Entwicklungs-Workflow einsetzen.

---

## Inhaltsverzeichnis

1. [Überblick & Architektur](#1-überblick--architektur)
2. [Systemvoraussetzungen & Schnellstart](#2-systemvoraussetzungen--schnellstart)
3. [Startoptionen & CLI-Referenz (`agy-webui`)](#3-startoptionen--cli-referenz-agy-webui)
4. [Benutzeroberfläche im Detail](#4-benutzeroberfläche-im-detail)
   - [4.1 Obere Navigationsleiste (Top Bar)](#41-obere-navigationsleiste-top-bar)
   - [4.2 Mission Control (Linkes Panel)](#42-mission-control-linkes-panel)
   - [4.3 Live Agentic Stream & Composer (Mittleres Panel)](#43-live-agentic-stream--composer-mittleres-panel)
   - [4.4 EXPO Preview & Inspektor (Rechtes Panel)](#44-expo-preview--inspektor-rechtes-panel)
5. [Aufgabenbezogene Anleitungen (How-To)](#5-aufgabenbezogene-anleitungen-how-to)
6. [Slash-Commands & Tastenkombinationen](#6-slash-commands--tastenkombinationen)
7. [LAN-Modus, QR-Pairing & Sicherheit](#7-lan-modus-qr-pairing--sicherheit)
8. [HTTP/SSE-API-Referenz](#8-httpsse-api-referenz)
9. [Problembehandlung (Troubleshooting)](#9-problembehandlung-troubleshooting)

---

## 1. Überblick & Architektur

**Antigravity Studio WebUI** erweitert die terminale `agy` CLI um eine lokale, reaktive 3-Spalten-Weboberfläche im Browser (Smartphone, Tablet oder Desktop). Statt für jeden Prompt einen neuen CLI-Prozess zu starten, hält die Node.js-Bridge eine persistente NDJSON-Pipe (`--input-format stream-json --output-format stream-json`) zu `agy` offen.

| Komponente | Aufgabe | Speicherort |
| :--- | :--- | :--- |
| **CLI-Starter** | Prüft Parameter, baut bei Bedarf `dist/`, startet die Bridge für `$PWD` | [webui/bin/agy-webui](bin/agy-webui) |
| **Bridge-Server** | Verwaltet `agy`-Sessions, SSE-Events, Dateien, Git-Diffs & Preview-Proxy | [webui/server/index.mjs](server/index.mjs) |
| **Expo WebUI** | 3-Pane-Oberfläche in React Native Web (Mobile + Desktop) | [webui/App.tsx](App.tsx) |
| **Interaktive Doku** | GitHub-Pages-Doku & eingebettete Präsentation | [webui/docs/index.html](docs/index.html) |

---

## 2. Systemvoraussetzungen & Schnellstart

### Voraussetzungen
* **Termux / Linux** mit `node` (`v24.x`), `npm`, `git` und authentifizierter `agy` CLI.
* `~/.local/bin` im `PATH` (für den globalen Aufruf `agy-webui`).

### So starten Sie die WebUI zum ersten Mal

1. Öffnen Sie ein Terminal in Ihrem gewünschten Projektordner.
2. Führen Sie folgenden Befehl aus:

   ```bash
   agy-webui
   ```

3. Warten Sie auf die Ausgabe `Local URL: http://127.0.0.1:4310/?token=...`.
4. Öffnen Sie diese URL vollständig (inklusive `?token=...`) im Browser. Der Server setzt automatisch ein `HttpOnly`-Cookie und leitet auf `/` weiter.
5. Beenden Sie den Server im Terminal jederzeit mit **`CTRL+C`**.

> [!TIP]
> Sie können diese Dokumentation direkt innerhalb der WebUI im Tab **EXPO** betrachten, indem Sie in die Adresszeile des Viewports `webui/docs/index.html` eingeben.

---

## 3. Startoptionen & CLI-Referenz (`agy-webui`)

### Syntax

```bash
agy-webui [Optionen]
```

### Parameter

| Option | Standardwert | Beschreibung |
| :--- | :--- | :--- |
| `--lan` | Aus (`127.0.0.1`) | Bindet an `0.0.0.0`, erkennt die WLAN-IPv4-Adresse und druckt einen QR-Code im Terminal. |
| `--port <1024-65535>` | `4310` | Legt den HTTP-Port der Bridge fest. |
| `--workspace <pfad>` | `$PWD` | Wählt explizit den Projektordner, auf dem `agy`, Explorer und Git-Diff arbeiten. |
| `--rebuild` | Aus | Erzwingt vor dem Start einen frischen `expo export --platform web` Build. |
| `--no-build` | Aus | Überspringt automatisches Bauen von `dist/`. |
| `-h`, `--help` | — | Zeigt die Befehlsübersicht an. |

### NPM-Skripte (im Ordner `webui/`)

| Befehl | Zweck |
| :--- | :--- |
| `npm run dev` | Startet Bridge (`:4310`) und Expo Metro Dev-Server (`:8081`) parallel mit Live-Reload. |
| `npm run export:web` | Erstellt das produktive Web-Bundle unter `webui/dist/`. |
| `npm run bridge` | Startet nur den Node-24-Bridge-Server. |
| `npm run typecheck` | Führt `tsc --noEmit` aus. |

---

## 4. Benutzeroberfläche im Detail

### 4.1 Obere Navigationsleiste (Top Bar)

* **`☰` (Desktop):** Blendet die linke Sidebar ein oder aus.
* **`Verlauf` / `Chat` / `EXPO` (Mobil < 960 px):** Schaltet zwischen den drei Hauptbereichen um.
* **`QR / LAN`:** Öffnet das Verbindungsfenster mit aktuellem Status (`Localhost` vs. `LAN aktiv`), SVG-QR-Code und **URL kopieren**-Schaltfläche.
* **`Hell` / `Dunkel`:** Wechselt zwischen hellem und dunklem Material-3-Design.

### 4.2 Mission Control (Linkes Panel)

* **`+ Neu`:** Startet sofort eine neue `agy`-Session mit dem aktuell gewählten Modell, Effort-Level und Ausführungsmodus.
* **Workspace-Karte:** Zeigt Ordnername, aktuellen Git-Branch und Anzahl geänderter Dateien.
* **Tab `Verlauf`:**
  * **Aktive Sessions:** Laufende oder bereite Bridge-Prozesse mit Statuspunkt (Gelb = läuft, Türkis = bereit, Grau = beendet).
  * **Konversationen (Resume):** Suchbare Liste lokaler Konversationen (aus `ConversationService` und `conversation_summaries.db`). Ein Klick lädt vergangene Turns aus `transcript.jsonl` und bindet neue Nachrichten über `agy --conversation <id>` an genau diesen Verlauf an.
* **Tab `Dateien`:** Interaktiver Dateibaum des Workspaces. Ein Klick auf eine Datei öffnet sie rechts im Tab **Datei**.

### 4.3 Live Agentic Stream & Composer (Mittleres Panel)

* **Konfigurationsleiste (Chips):**
  * **Modell:** `Gemini 4 Hydrogen`, `Gemini 4 Neon`, `Gemini 4 Carbon`, `Orchestrator (Carbon + Hydrogen)`.
  * **Effort:** `low`, `medium`, `high`, `xhigh`.
  * **Mode:** `default`, `accept-edits`, `plan`, `auto`.
* **Turn-Karten:**
  * **Benutzer-Prompt:** Ihre Eingabe.
  * **Tool-Call-Pills:** Aufklappbare Schritte für Dateizugriffe und Shell-Befehle mit Live-Status (`läuft…`), Laufzeit in Sekunden, Parametern und Ausgabe.
  * **Subagent-Chips:** Zeigen delegierte Subagenten (Rolle / Typ).
  * **Antwortkarte:** Gestreamte Markdown-Antwort mit Telemetrie (`Dauer • Gesamt-Tokens (Thinking-Tokens)`).
* **Composer:**
  * Schaltflächen **`/ Commands`** und **`@ Datei`** öffnen jederzeit die Autocomplete-Menüs.
  * **`Stopp`** (während ein Turn läuft) beendet den aktiven Prozess sauber.

### 4.4 EXPO Preview & Inspektor (Rechtes Panel)

| Tab | Funktion | Besonderheiten |
| :--- | :--- | :--- |
| **`EXPO`** | Live-App- & HTML-Viewport | Geräte-Rahmen (`Full` / `Tab` / `Phone`), Eingabefeld für Workspace-Dateien oder `/preview/local/<port>/`, Auto-Reload bei Dateiänderungen. |
| **`Diffs`** | Git-Änderungen & Turn-Historie | Umschalter **`Live Tree`** sowie **`Turn #1`, `Turn #2`, …**; zeigt berührte Dateien und farbig hervorgehobene Unified-Diffs. |
| **`Artifacts`** | Dokument- & Plan-Viewer | Lädt Dokumente aus `~/.gemini/antigravity-cli/brain/` und rendert Markdown sowie `mermaid`-Codeblöcke als interaktive Diagramme. |
| **`Graph`** | Execution- & Token-Analyse | Balkendiagramm für `Cache`, `Input`, `Thinking` und `Output` inklusive `Cache-Hit %`, Live-Mermaid-Flowchart der Session und Subagenten-Liste. |
| **`Datei`** | Schneller Datei-Inspektor | Zeigt Quellcode; `.md`-Dateien lassen sich zwischen `Vorschau` und `Quellcode` umschalten, `.mmd`-Dateien werden als Diagramm gerendert, `.html`/`.svg` bieten **`Im Viewport öffnen`**. |

---

## 5. Aufgabenbezogene Anleitungen (How-To)

### Live an einer Webseite oder App arbeiten
1. Wählen Sie rechts den Tab **`EXPO`**.
2. Geben Sie in die Adresszeile z. B. `webui/pilot-demo/index.html` (oder `webui/docs/index.html`) ein und drücken Sie `Enter`.
3. Bitten Sie das Modell im Chat (z. B. mit `@webui/pilot-demo/index.html`), Design oder Logik anzupassen.
4. Sobald der File-Watcher die Änderung erkennt, lädt der Viewport automatisch neu.

### Eine frühere Terminal-Konversation im Browser fortsetzen
1. Öffnen Sie links in **Mission Control** den Tab **`Verlauf`**.
2. Filtern Sie bei Bedarf über das Suchfeld **„Verlauf durchsuchen…“**.
3. Klicken Sie auf den gewünschten Eintrag. Die bisherigen Turns werden geladen; jede neue Nachricht setzt die Konversation nahtlos fort.

### Code-Änderungen pro Turn nachvollziehen
1. Wechseln Sie rechts in den Tab **`Diffs`**.
2. Wählen Sie in der oberen Leiste **`Turn #1`** oder **`Turn #2`**, um exakt die berührten Dateien und den Diff-Snapshot dieses Schritts zu prüfen, oder **`Live Tree`** für den aktuellen Git-Stand.

---

## 6. Slash-Commands & Tastenkombinationen

### Slash-Commands im Composer

| Befehl | Wirkung | Ausführung |
| :--- | :--- | :--- |
| `/plan <Aufgabe>` | Erstellt zuerst einen Plan ohne sofortige Code-Änderung | An `agy` gesendet |
| `/grill-me <Thema>` | Stellt gezielte Rückfragen zur Architekturschärfung | An `agy` gesendet |
| `/goal <Ziel>` | Verfolgt ein Ziel autonom bis zur Verifikation | An `agy` gesendet |
| `/compact` | Verdichtet den Gesprächsverlauf | An `agy` gesendet |
| `/btw <Frage>` | Kurze Nebenfrage außerhalb des Hauptflusses | An `agy` gesendet |
| `/effort <low\|medium\|high\|xhigh>` | Setzt das Effort-Level für die nächste/neue Session | Lokal in der UI |
| `/model <id>` | Wechselt das Modell für die nächste/neue Session | Lokal in der UI |
| `/diff` | Öffnet direkt den Tab **Diffs** im EXPO-Panel | Lokal in der UI |
| `/clear` | Startet sofort eine neue frische Session | Lokal in der UI |

### Tastatursteuerung im Composer

| Taste | Aktion |
| :--- | :--- |
| `Enter` | Sendet die Nachricht (bzw. übernimmt den markierten Eintrag, wenn `/` oder `@` geöffnet ist) |
| `Shift + Enter` | Fügt einen Zeilenumbruch ein |
| `↑` / `↓` | Navigiert im offenen `/` oder `@` Autocomplete-Menü |
| `Tab` | Übernimmt den markierten Autocomplete-Vorschlag |
| `Esc` | Schließt das offene Autocomplete-Menü |

---

## 7. LAN-Modus, QR-Pairing & Sicherheit

* **Standardmäßig lokal:** Ohne `--lan` lauscht die Bridge ausschließlich auf `127.0.0.1`.
* **Einmal-Token:** Jeder Start erzeugt ein zufälliges 40-Zeichen-Token (überschreibbar über `ANTIGRAVITY_WEBUI_TOKEN`). Alle `/api/*`- und `/preview/*`-Anfragen ohne gültiges Token oder Cookie werden mit `HTTP 401` abgewiesen.
* **Path-Traversal-Schutz:** Datei- und Preview-Endpunkte prüfen reale Dateipfade mittels `fs.realpathSync`; Ausbruchsversuche über `..` oder Symlinks werden mit `HTTP 403` blockiert.
* **Nutzung im WLAN (`--lan`):**
  1. Starten Sie `agy-webui --lan` in Termux.
  2. Scannen Sie den Terminal-QR-Code (oder klicken Sie in der WebUI auf **`QR / LAN`**) mit Ihrem Laptop oder Tablet.
  3. Hinweis: Der Zugriff erfolgt unverschlüsselt über HTTP im lokalen WLAN — nutzen Sie `--lan` daher nur in vertrauenswürdigen privaten Netzwerken oder über einen SSH-Tunnel.

---

## 8. HTTP/SSE-API-Referenz

| Methode & Pfad | Beschreibung |
| :--- | :--- |
| `GET /api/ping` | Öffentlicher Erreichbarkeitscheck |
| `GET /api/health` | Workspace-Pfad, Git-Branch, verfügbare Modelle, Efforts, Modes & Slash-Commands |
| `GET /api/pairing` | Local-/LAN-URLs und QR-Code als SVG |
| `GET /api/events` | Server-Sent-Events (`session_init`, `step_update`, `turn_result`, `workspace_changed`) |
| `GET /api/sessions` / `POST /api/sessions` | Aktive Sessions auflisten bzw. neue (oder fortgesetzte) `agy`-Session starten |
| `GET /api/sessions/:id` | Status und Details einer einzelnen Session abrufen |
| `POST /api/sessions/:id/message` | Prompt über die offene NDJSON-Pipe senden |
| `POST /api/sessions/:id/stop` | Laufende Session mit `SIGTERM` beenden |
| `GET /api/conversations?q=...` | Konversationen aus `ConversationService` & lokaler SQLite-DB laden |
| `GET /api/conversations/:id/transcript` | Vergangene Turns aus `transcript.jsonl` laden |
| `POST /api/conversations/:id/update` | Konversations-Annotationen (z. B. Titel/Pin) aktualisieren |
| `GET /api/files` / `GET /api/files/search?q=...` | Dateibaum abrufen bzw. Pfade für `@` suchen |
| `GET /api/file?path=...` | Einzelne Datei sicher auslesen |
| `GET /api/diff` | Git-Status und Unified-Diff abrufen |
| `GET /api/artifacts` / `GET /api/artifact` | Artifacts aus `~/.gemini/antigravity-cli/brain/` lesen |
| `GET /preview/workspace/*` | Statische Vorschau für Workspace-Dateien |
| `GET /preview/local/:port/*` | Reverse-Proxy zu lokalen Dev-Servern (`127.0.0.1:<port>`) |

---

## 9. Problembehandlung (Troubleshooting)

| Symptom | Ursache | Lösung |
| :--- | :--- | :--- |
| `HTTP 401 Unauthorized` | URL ohne `?token=` geöffnet | Öffnen Sie die vom Server gedruckte vollständige URL inklusive `?token=...`. |
| `agy-webui: command not found` | `~/.local/bin` nicht im `PATH` | Führen Sie `export PATH="$HOME/.local/bin:$PATH"` aus oder starten Sie über `./webui/bin/agy-webui`. |
| `dist/` veraltet nach Code-Änderungen | Bundle wurde nicht neu exportiert | Starten Sie einmalig mit `agy-webui --rebuild`. |
| Bridge-Prozess blockiert Port `4310` | Alte Instanz läuft noch | Starten Sie mit `--port 4320` oder beenden Sie die alte Bridge mit `pkill -f "webui/server/index.mjs"`. |
