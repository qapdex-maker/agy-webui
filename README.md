# Antigravity Studio WebUI (`agy-webui`)

A lightweight, locally hosted **Expo (React Native Web)** + **Node.js 24** bridge UI for the Antigravity CLI (`agy`) on Termux.

- **Live Documentation & Interactive Deck (DE / EN):** https://qapdex-maker.github.io/agy-webui/
- **Markdown Manual (DE):** [MANUAL.md](MANUAL.md)

## Prerequisites

Install and authenticate the **Antigravity CLI (`agy`)** for Termux first from **[qapdex-maker/Antigravity-Termux-CLI](https://github.com/qapdex-maker/Antigravity-Termux-CLI)** — `agy-webui` wraps this `agy` binary to run sessions.

## Highlights

- **Animated Glassmorphism Input Composer:** Floating frosted-glass dock (`backdrop-filter: blur(22px) saturate(185%)`) with a rotating conic-gradient rim, reactive `idle` / `focused` / `running` aura states, aurora sheen while streaming, blurred `/` & `@` autocomplete popovers, dynamic model placeholder, and `prefers-reduced-motion` support.
- **Warm NDJSON Pipes & Real-Time SSE:** Keeps `agy --input-format stream-json --output-format stream-json` alive for zero-overhead follow-up turns and live streaming updates.
- **3-Pane Responsive Studio & Bilingual UI (DE / EN):** Mission Control (history search & 1-click resume, file tree), Agentic Stream (model/effort/mode chips, pulsing tool pills, Markdown + code block copy, smart auto-scroll, `↑`/`↓` prompt history, Glass Composer), and EXPO Inspector (live viewport, turn-diff timeline, Mermaid artifacts, token graph).
- **Mobile & LAN/QR Pairing:** Launch from any project directory via `agy-webui --lan` with automatic Wi-Fi IP detection, terminal QR code, one-time token auth, and strict path traversal protection.
- **Clean Shutdown:** `CTRL+C` closes open SSE streams, heartbeats, watchers, and running `agy` child processes.

## Quickstart

Run the installed global command from any project folder:

```bash
# Localhost only:
agy-webui

# Expose on your local Wi-Fi with a terminal QR code:
agy-webui --lan
```

Or run manually from the repository root:

```bash
npm run export:web
npm run bridge
```

Open the printed URL (`http://127.0.0.1:4310/?token=...`) in your browser or scan the QR code.

### Development Mode (Hot Reload with Metro + Bridge)

```bash
npm run dev
```

- Bridge: `http://127.0.0.1:4310`
- Expo Web dev server: `http://127.0.0.1:8081`

## Documentation & Presentation

- **GitHub Pages Portal & Interactive 9-Slide Deck (DE / EN toggle + Changelog):** [docs/index.html](docs/index.html) — live at [qapdex-maker.github.io/agy-webui](https://qapdex-maker.github.io/agy-webui/) (can also be opened inside the **EXPO** tab via `docs/index.html`)
- **Full Manual (Markdown):** [MANUAL.md](MANUAL.md)

## CLI Options

| Option | Default | Description |
| :--- | :--- | :--- |
| `--lan` | Off (`127.0.0.1`) | Bind to `0.0.0.0`, detect LAN IPv4, and print a QR code |
| `--port <1024-65535>` | `4310` | Bridge HTTP port |
| `--workspace <path>` | `$PWD` | Explicit workspace root for `agy`, explorer, and Git diffs |
| `--rebuild` | Off | Force a fresh `expo export --platform web` build into `dist/` |
| `--no-build` | Off | Skip automatic build if `dist/` is missing |
| `-h`, `--help` | — | Show CLI help |

## Architecture

- `bin/agy-webui`: Global CLI launcher handling flags, optional web export, and startup.
- `server/index.mjs`: Node.js 24 HTTP/SSE bridge (`stream-json`), file explorer, Git diff API, artifact reader, pairing QR, and preview proxy.
- `App.tsx` + `src/`: Expo (React Native Web) 3-pane studio including [GlassComposer.tsx](src/components/GlassComposer.tsx).
- `pilot-demo/index.html`: Built-in demo page for testing live edits inside the EXPO viewport.
- `docs/index.html`: Bilingual (DE / EN) documentation portal, release highlights, live glass composer preview, and 9-slide deck.
