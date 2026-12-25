# Antigravity Studio WebUI (Expo Pilot)

Eine lokale **Expo (React Native Web)** + **Node.js 24** Bridge-Oberfläche für die Antigravity CLI (`agy`) auf Termux.

## Schnellstart

Du kannst die WebUI überall über das installierte Kommando `agy-webui` starten:

```bash
# Im gewünschten Projektordner starten (Localhost):
agy-webui

# Für Handy / Tablet / Laptop im gleichen WLAN (inkl. Terminal-QR-Code):
agy-webui --lan
```

Alternativ manuell im Repository-Root:

```bash
npm run export:web
npm run bridge
```

Öffne anschließend die ausgegebene URL (`http://127.0.0.1:4310/?token=...`) im Browser oder scanne den QR-Code.

### Entwicklungsmodus (Live-Reload mit Metro + Bridge)

```bash
npm run dev
```

* Bridge: `http://127.0.0.1:4310`
* Expo Web Dev-Server: `http://127.0.0.1:8081`

## Dokumentation & Präsentation

* **Microsoft-Stil Handbuch (Markdown):** [MANUAL.md](MANUAL.md)
* **GitHub-Pages-Portal & interaktive 8-Folien-Präsentation:** [docs/index.html](docs/index.html) (live unter [qapdex-maker.github.io/agy-webui](https://qapdex-maker.github.io/agy-webui/) — lässt sich in der WebUI auch direkt im **EXPO**-Tab über `docs/index.html` öffnen)

## Architektur

* `server/index.mjs`: Node.js 24 HTTP/SSE-Bridge (`--input-format stream-json --output-format stream-json`), Datei-Explorer, Git-Diff-API, Artifact-Reader & Preview-Proxy.
* `App.tsx` + `src/`: Expo (React Native Web) 3-Pane Material-3-Studio mit Mission Control, Live Agentic Stream und dem **EXPO Preview**-Panel (Live Viewport, Diffs, Artifacts & Datei-Inspektor).
* `pilot-demo/index.html`: Eingebaute Demo-Seite zum direkten Ausprobieren von Live-Änderungen im EXPO-Viewport.
