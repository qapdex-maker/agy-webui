import { Platform } from 'react-native';

export type UiLang = 'de' | 'en';

const LANG_STORAGE_KEY = 'agy_webui_lang';

export function getStoredLang(): UiLang {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return 'de';
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' || saved === 'de' ? saved : 'de';
  } catch {
    return 'de';
  }
}

export function saveLang(lang: UiLang): void {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export const UI_STRINGS = {
  de: {
    // Topbar
    tabSidebar: 'Verlauf',
    tabChat: 'Chat',
    tabExpo: 'EXPO',
    themeLight: 'Hell',
    themeDark: 'Dunkel',
    // Sidebar
    missionControl: 'MISSION CONTROL',
    newBtn: '+ Neu',
    changes: 'Änderungen',
    historyTab: 'Verlauf',
    filesTab: 'Dateien',
    searchHistoryPh: 'Verlauf durchsuchen…',
    activeSessions: 'AKTIVE SESSIONS',
    savedConversations: 'KONVERSATIONEN (RESUME)',
    noMatches: 'Keine Treffer',
    running: 'läuft',
    ready: 'bereit',
    closed: 'beendet',
    justNow: 'gerade eben',
    agoMin: (m: number) => `vor ${m}m`,
    agoHour: (h: number) => `vor ${h}h`,
    agoDay: (d: number) => `vor ${d}d`,
    // ChatStreamPane
    heroTitle: 'Bereit für deinen nächsten Stream-Turn',
    heroSub:
      'Nutze `/` für Slash-Commands (`/plan`, `/grill-me`, `/effort`, `/diff`), `@` für Datei-Autocomplete oder wähle links eine gespeicherte Konversation zum Fortsetzen.',
    you: 'DU',
    streamingTag: 'STREAMING…',
    thinkingPlaceholder: 'Denkt nach und führt Schritte aus…',
    toolRunning: 'läuft…',
    toolDone: 'done',
    copy: 'Kopieren',
    copied: 'Kopiert ✓',
    noClipboard: 'Kein Clipboard',
    copyError: 'Fehler',
    scrollToBottom: '↓ Nach unten',
    sessionStarted: 'Neue Session gestartet.',
    effortSet: (e: string) => `Effort-Level auf "${e}" gesetzt (gilt für neue/nächste Session).`,
    modelSet: (m: string) => `Modell auf "${m}" umgestellt (gilt für neue/nächste Session).`,
    activeDot: '● aktiv',
    readyDot: '● bereit',
    // GlassComposer
    slashTitle: 'SLASH COMMANDS (/)',
    filesTitle: 'DATEIEN & ORDNER (@)',
    cmdTrigger: '/ Commands',
    fileTrigger: '@ Datei',
    composerHintFocused: 'Enter ↵ • Shift+Enter Umbruch • ↑↓ Verlauf',
    composerPh: (model: string) => `Schreib an ${model} (/ für Commands, @ für Dateien)…`,
    streamingActive: 'Streaming aktiv…',
    tokensSuffix: 'Tokens',
    pipeReady: 'NDJSON-Pipe bereit',
    stopBtn: '■ Stopp',
    sendBtn: 'Senden ↑',
    sendingBtn: 'Läuft…',
    // ExpoPreviewPane
    fileTab: 'Datei',
    refreshBtn: 'Aktualisieren',
    openViewportBtn: 'Im Viewport öffnen',
    noFileSelected: 'Wähle links eine Datei im Explorer aus.',
    noDiffs: 'Keine Git-Änderungen im aktuellen Snapshot.',
    // PairingModal
    pairingTitle: 'Verbinden & LAN-QR',
    pairingUnavailable: 'Pairing-Daten nicht verfügbar',
    lanActive: (ip: string, port: number) => `LAN aktiv (${ip}:${port})`,
    localhostOnly: 'Nur Localhost (starte mit `agy-webui --lan` für WLAN-Zugriff)',
    targetUrlLabel: 'ZIEL-URL (MIT TOKEN)',
    copyUrl: 'URL kopieren',
    generatingQr: 'Erzeuge QR-Code…',
  },
  en: {
    // Topbar
    tabSidebar: 'History',
    tabChat: 'Chat',
    tabExpo: 'EXPO',
    themeLight: 'Light',
    themeDark: 'Dark',
    // Sidebar
    missionControl: 'MISSION CONTROL',
    newBtn: '+ New',
    changes: 'changes',
    historyTab: 'History',
    filesTab: 'Files',
    searchHistoryPh: 'Search history…',
    activeSessions: 'ACTIVE SESSIONS',
    savedConversations: 'CONVERSATIONS (RESUME)',
    noMatches: 'No matches',
    running: 'running',
    ready: 'ready',
    closed: 'closed',
    justNow: 'just now',
    agoMin: (m: number) => `${m}m ago`,
    agoHour: (h: number) => `${h}h ago`,
    agoDay: (d: number) => `${d}d ago`,
    // ChatStreamPane
    heroTitle: 'Ready for your next stream turn',
    heroSub:
      'Use `/` for slash commands (`/plan`, `/grill-me`, `/effort`, `/diff`), `@` for file autocomplete, or pick a saved conversation on the left to resume.',
    you: 'YOU',
    streamingTag: 'STREAMING…',
    thinkingPlaceholder: 'Thinking and running tools…',
    toolRunning: 'running…',
    toolDone: 'done',
    copy: 'Copy',
    copied: 'Copied ✓',
    noClipboard: 'No clipboard',
    copyError: 'Error',
    scrollToBottom: '↓ Scroll to bottom',
    sessionStarted: 'Started a new session.',
    effortSet: (e: string) => `Effort set to "${e}" (applies to new/next session).`,
    modelSet: (m: string) => `Model switched to "${m}" (applies to new/next session).`,
    activeDot: '● active',
    readyDot: '● ready',
    // GlassComposer
    slashTitle: 'SLASH COMMANDS (/)',
    filesTitle: 'FILES & FOLDERS (@)',
    cmdTrigger: '/ Commands',
    fileTrigger: '@ File',
    composerHintFocused: 'Enter ↵ • Shift+Enter newline • ↑↓ history',
    composerPh: (model: string) => `Message ${model} (/ for commands, @ for files)…`,
    streamingActive: 'Streaming active…',
    tokensSuffix: 'tokens',
    pipeReady: 'NDJSON pipe ready',
    stopBtn: '■ Stop',
    sendBtn: 'Send ↑',
    sendingBtn: 'Running…',
    // ExpoPreviewPane
    fileTab: 'File',
    refreshBtn: 'Refresh',
    openViewportBtn: 'Open in Viewport',
    noFileSelected: 'Select a file from the explorer on the left.',
    noDiffs: 'No Git changes in the current snapshot.',
    // PairingModal
    pairingTitle: 'Connect & LAN QR',
    pairingUnavailable: 'Pairing details unavailable',
    lanActive: (ip: string, port: number) => `LAN active (${ip}:${port})`,
    localhostOnly: 'Localhost only (start with `agy-webui --lan` for Wi-Fi access)',
    targetUrlLabel: 'TARGET URL (WITH TOKEN)',
    copyUrl: 'Copy URL',
    generatingQr: 'Generating QR code…',
  },
} as const;
