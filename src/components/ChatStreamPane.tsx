import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { bridgeApi } from '../api';
import { UI_STRINGS, type UiLang } from '../i18n';
import { copyTextSafely, GlassDiv, useGlassStudioStyles } from './glass';
import { GlassComposer } from './GlassComposer';
import { MarkdownText } from './MarkdownText';
import type { StudioTheme } from '../theme';
import type {
  FileSearchMatch,
  HealthInfo,
  SessionDetail,
  SlashCommandInfo,
  StreamStep,
  TurnRecord,
} from '../types';

const PROMPT_HISTORY_KEY = 'agy_prompt_history';
const MAX_PROMPT_HISTORY = 50;

function loadPromptHistory(): string[] {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PROMPT_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function savePromptHistory(items: string[]) {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PROMPT_HISTORY_KEY, JSON.stringify(items.slice(-MAX_PROMPT_HISTORY)));
  } catch {
    // Ignore storage errors
  }
}

interface ChatStreamPaneProps {
  theme: StudioTheme;
  lang: UiLang;
  health: HealthInfo | null;
  session: SessionDetail | null;
  selectedModel: string;
  selectedEffort: string;
  selectedMode: string;
  onChangeModel: (model: string) => void;
  onChangeEffort: (effort: string) => void;
  onChangeMode: (mode: string) => void;
  onSendPrompt: (prompt: string) => void;
  onNewSession: () => void;
  onOpenDiffs: () => void;
  onStopSession: () => void;
  sending: boolean;
}

const DEFAULT_SLASH_COMMANDS: SlashCommandInfo[] = [
  { command: '/plan', description: 'Schritt-für-Schritt-Plan vor Code-Änderungen erstellen', kind: 'prompt' },
  { command: '/grill-me', description: 'Designentscheidungen gezielt per Rückfragen schärfen', kind: 'prompt' },
  { command: '/goal', description: 'Ziel autonom bis zur vollständigen Verifikation verfolgen', kind: 'prompt' },
  { command: '/compact', description: 'Konversationskontext kompakt zusammenfassen', kind: 'prompt' },
  { command: '/btw', description: 'Kurze Nebenfrage stellen ohne Hauptfluss zu stören', kind: 'prompt' },
  { command: '/effort', description: 'Denktiefe setzen (/effort low | medium | high | xhigh)', kind: 'local' },
  { command: '/model', description: 'Modell umschalten (z. B. /model gemini-4-neon)', kind: 'local' },
  { command: '/diff', description: 'Rechtes EXPO-Panel auf Live Git-Diffs umschalten', kind: 'local' },
  { command: '/clear', description: 'Neue frische Session starten', kind: 'local' },
];

function ToolStepPill({ step, theme, lang }: { step: StreamStep; theme: StudioTheme; lang: UiLang }) {
  const [open, setOpen] = useState(false);
  const t = UI_STRINGS[lang];
  const isActive = step.state === 'ACTIVE';
  const hasError = Boolean(step.tool_info?.error);
  const isWeb = Platform.OS === 'web';
  const themeKey = theme.isDark ? 'dark' : 'light';
  const stateKey = hasError ? 'error' : isActive ? 'active' : 'done';

  return (
    <GlassDiv
      className="agy-glass-tool"
      data={{ theme: themeKey, state: stateKey }}
      style={
        !isWeb
          ? [
              styles.toolCard,
              {
                backgroundColor: hasError ? theme.dangerSoft : theme.surfaceLow,
                borderColor: hasError ? theme.danger : isActive ? theme.teal : theme.border,
              },
            ]
          : undefined
      }
    >
      {isWeb && isActive && <GlassDiv className="agy-glass-sheen" />}
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.toolHeader}>
        <GlassDiv
          className="agy-glass-dot"
          data={{ pulse: isActive ? 'true' : 'false' }}
          style={
            isWeb
              ? {
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  flexShrink: 0,
                  backgroundColor: hasError ? theme.danger : isActive ? theme.amber : theme.teal,
                  boxShadow: hasError
                    ? '0 0 8px rgba(242,139,130,0.6)'
                    : isActive
                      ? '0 0 10px rgba(253,214,99,0.75)'
                      : '0 0 8px rgba(38,198,218,0.45)',
                }
              : [
                  styles.toolDot,
                  { backgroundColor: hasError ? theme.danger : isActive ? theme.amber : theme.teal },
                ]
          }
        />
        <Text style={[styles.toolName, { color: theme.text, fontFamily: theme.monoFont }]}>
          {step.tool_name || step.tool_info?.name || 'tool'}
        </Text>
        <Text style={[styles.toolMeta, { color: isActive ? theme.amber : theme.textMuted }]}>
          {isActive
            ? t.toolRunning
            : step.duration_seconds !== undefined
              ? `${step.duration_seconds.toFixed(2)}s`
              : t.toolDone}
        </Text>
        <Text style={[styles.toolToggle, { color: theme.textMuted }]}>{open ? '▲' : '▼'}</Text>
      </Pressable>

      {open && step.tool_info && (
        <View
          style={[
            styles.toolBody,
            {
              borderTopColor: theme.isDark
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(26,115,232,0.12)',
            },
          ]}
        >
          {step.tool_info.parameters && (
            <Text
              style={[
                styles.codeBlock,
                {
                  color: theme.textMuted,
                  backgroundColor: theme.isDark ? 'rgba(9,13,20,0.65)' : 'rgba(241,245,251,0.85)',
                  fontFamily: theme.monoFont,
                },
              ]}
            >
              {JSON.stringify(step.tool_info.parameters, null, 2)}
            </Text>
          )}
          {step.tool_info.output ? (
            <Text
              numberOfLines={12}
              style={[
                styles.codeBlock,
                {
                  color: theme.text,
                  backgroundColor: theme.isDark ? 'rgba(9,13,20,0.78)' : theme.codeBg,
                  fontFamily: theme.monoFont,
                },
              ]}
            >
              {step.tool_info.output}
            </Text>
          ) : null}
          {step.tool_info.error ? (
            <Text style={[styles.codeBlock, { color: theme.danger, fontFamily: theme.monoFont }]}>
              {step.tool_info.error.type}: {step.tool_info.error.message}
            </Text>
          ) : null}
        </View>
      )}
    </GlassDiv>
  );
}

function TurnCard({
  turn,
  theme,
  lang,
  modelLabel,
}: {
  turn: TurnRecord;
  theme: StudioTheme;
  lang: UiLang;
  modelLabel: string;
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'unavailable' | 'failed'>('idle');
  const t = UI_STRINGS[lang];
  const toolSteps = turn.steps.filter((s) => s.step_type === 'tool');
  const subagentSteps = turn.steps.filter((s) => s.subagent_info?.subagents?.length);
  const isWeb = Platform.OS === 'web';
  const themeKey = theme.isDark ? 'dark' : 'light';
  const isRunning = turn.status === 'running';

  const handleCopyAnswer = async () => {
    if (!turn.responseText) return;
    const res = await copyTextSafely(turn.responseText);
    setCopyState(res);
    setTimeout(() => setCopyState('idle'), 1500);
  };

  return (
    <View style={styles.turnWrapper}>
      <GlassDiv
        className="agy-glass-card"
        data={{ theme: themeKey, state: 'idle' }}
        style={
          isWeb
            ? {
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                background: theme.isDark
                  ? 'linear-gradient(155deg, rgba(27,43,68,0.72), rgba(20,30,48,0.62))'
                  : 'linear-gradient(155deg, rgba(232,240,254,0.84), rgba(241,246,255,0.72))',
              }
            : [styles.userBubble, { backgroundColor: theme.primarySoft, borderColor: theme.border }]
        }
      >
        <Text style={[styles.roleLabel, { color: theme.primary }]}>{t.you}</Text>
        <Text style={[styles.promptText, { color: theme.text }]}>{turn.prompt}</Text>
      </GlassDiv>

      {toolSteps.length > 0 && (
        <View style={styles.toolsList}>
          {toolSteps.map((step, i) => (
            <ToolStepPill key={`${turn.id}-${step.step_index}-${i}`} step={step} theme={theme} lang={lang} />
          ))}
        </View>
      )}

      {subagentSteps.length > 0 && (
        <View style={styles.subagentRow}>
          {subagentSteps.flatMap((step) =>
            (step.subagent_info?.subagents ?? []).map((sub, idx) => (
              <View
                key={`${turn.id}-sub-${idx}`}
                style={[styles.subagentChip, { backgroundColor: theme.tealSoft, borderColor: theme.teal }]}
              >
                <Text style={[styles.subagentText, { color: theme.teal }]}>
                  Subagent: {sub.role || sub.type_name}
                </Text>
              </View>
            ))
          )}
        </View>
      )}

      <GlassDiv
        className="agy-glass-card"
        data={{ theme: themeKey, state: isRunning ? 'running' : 'idle' }}
        style={
          isWeb
            ? {
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }
            : [styles.agentBubble, { backgroundColor: theme.surface, borderColor: theme.border }]
        }
      >
        {isWeb && isRunning && <GlassDiv className="agy-glass-sheen" />}
        <View style={styles.agentHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, minWidth: 0 }}>
            <GlassDiv
              className="agy-glass-dot"
              data={{ pulse: isRunning ? 'true' : 'false' }}
              style={
                isWeb
                  ? {
                      width: 7,
                      height: 7,
                      borderRadius: 999,
                      flexShrink: 0,
                      backgroundColor: isRunning ? theme.amber : theme.teal,
                    }
                  : [styles.toolDot, { backgroundColor: isRunning ? theme.amber : theme.teal }]
              }
            />
            <Text numberOfLines={1} style={[styles.roleLabel, { color: theme.teal }]}>
              {isRunning ? `${modelLabel.toUpperCase()} • ${t.streamingTag}` : modelLabel.toUpperCase()}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {(turn.durationSeconds !== null || turn.usage?.total_tokens) && (
              <Text style={[styles.telemetryText, { color: theme.textMuted }]}>
                {turn.durationSeconds !== null ? `${turn.durationSeconds.toFixed(2)}s` : ''}
                {turn.usage?.total_tokens
                  ? `${turn.durationSeconds !== null ? ' • ' : ''}${turn.usage.total_tokens} tok`
                  : ''}
                {turn.usage?.thinking_tokens ? ` (${turn.usage.thinking_tokens} think)` : ''}
              </Text>
            )}
            {Boolean(turn.responseText) && (
              <GlassDiv className="agy-glass-chip">
                <Pressable
                  onPress={handleCopyAnswer}
                  style={[
                    styles.answerCopyBtn,
                    {
                      borderColor: theme.isDark
                        ? 'rgba(255,255,255,0.14)'
                        : 'rgba(26,115,232,0.18)',
                      backgroundColor: theme.isDark
                        ? 'rgba(255,255,255,0.06)'
                        : 'rgba(26,115,232,0.06)',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 10, fontWeight: '700', color: copyState === 'copied' ? theme.teal : theme.textMuted }}>
                    {copyState === 'copied'
                      ? t.copied
                      : copyState === 'unavailable'
                        ? t.noClipboard
                        : t.copy}
                  </Text>
                </Pressable>
              </GlassDiv>
            )}
          </View>
        </View>

        {turn.responseText ? (
          <MarkdownText text={turn.responseText} theme={theme} lang={lang} />
        ) : (
          <Text selectable style={[styles.responseText, { color: theme.textMuted }]}>
            {isRunning ? t.thinkingPlaceholder : '—'}
          </Text>
        )}

        {turn.error ? (
          <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
            <Text style={{ color: theme.danger, fontSize: 12 }}>{turn.error}</Text>
          </View>
        ) : null}
      </GlassDiv>
    </View>
  );
}

const STARTER_PROMPTS = {
  de: [
    'Erkläre kurz den Aufbau von @server/index.mjs und prüfe auf Verbesserungen.',
    '/plan Erweitere @pilot-demo/index.html um ein interaktives Telemetry-Card-Layout.',
    'Erstelle eine kompakte Projektübersicht als Markdown-Liste.',
  ],
  en: [
    'Briefly explain @server/index.mjs and check for improvements.',
    '/plan Extend @pilot-demo/index.html with an interactive telemetry card layout.',
    'Create a concise project overview as a Markdown list.',
  ],
};

export function ChatStreamPane({
  theme,
  lang,
  health,
  session,
  selectedModel,
  selectedEffort,
  selectedMode,
  onChangeModel,
  onChangeEffort,
  onChangeMode,
  onSendPrompt,
  onNewSession,
  onOpenDiffs,
  onStopSession,
  sending,
}: ChatStreamPaneProps) {
  useGlassStudioStyles();
  const t = UI_STRINGS[lang];
  const [draft, setDraft] = useState('');
  const [fileMatches, setFileMatches] = useState<FileSearchMatch[]>([]);
  const [menuIndex, setMenuIndex] = useState(0);
  const [menuDismissed, setMenuDismissed] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [promptHistory, setPromptHistory] = useState<string[]>(() => loadPromptHistory());
  const [historyIndex, setHistoryIndex] = useState(-1);
  const savedDraftRef = useRef('');
  const feedRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const isNearBottomRef = useRef(true);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const lastTurn = session?.turns[session.turns.length - 1];
  const streamSignature = `${session?.id ?? ''}:${session?.turns.length ?? 0}:${lastTurn?.responseText.length ?? 0}:${lastTurn?.steps.length ?? 0}`;

  useEffect(() => {
    if (!isNearBottomRef.current) return;
    const id = setTimeout(() => {
      feedRef.current?.scrollToEnd({ animated: true });
    }, 30);
    return () => clearTimeout(id);
  }, [streamSignature]);

  const slashCommands = health?.slashCommands ?? DEFAULT_SLASH_COMMANDS;

  const activeTrigger = useMemo(() => {
    if (menuDismissed) return null;
    const slashMatch = draft.match(/^\/([^\s]*)$/);
    if (slashMatch) {
      return { type: 'slash' as const, query: slashMatch[1].toLowerCase() };
    }
    const atMatch = draft.match(/(?:^|\s)@([^\s]*)$/);
    if (atMatch) {
      return { type: 'file' as const, query: atMatch[1] };
    }
    return null;
  }, [draft, menuDismissed]);

  const slashSuggestions = useMemo(() => {
    if (activeTrigger?.type !== 'slash') return [];
    const q = activeTrigger.query;
    return slashCommands.filter((c) => c.command.toLowerCase().includes(`/${q}`));
  }, [activeTrigger, slashCommands]);

  useEffect(() => {
    if (activeTrigger?.type !== 'file') {
      setFileMatches([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      bridgeApi
        .searchFiles(activeTrigger.query)
        .then((res) => {
          if (!cancelled) setFileMatches(res.matches);
        })
        .catch(() => {
          if (!cancelled) setFileMatches([]);
        });
    }, 100);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeTrigger]);

  useEffect(() => {
    setMenuIndex(0);
  }, [activeTrigger?.type, activeTrigger?.query]);

  const activeItemsCount =
    activeTrigger?.type === 'slash'
      ? slashSuggestions.length
      : activeTrigger?.type === 'file'
        ? fileMatches.length
        : 0;

  const applySlashCommand = (item: SlashCommandInfo) => {
    setMenuDismissed(false);
    if (item.command === '/clear') {
      setDraft('');
      onNewSession();
      setLocalNotice(t.sessionStarted);
      return;
    }
    if (item.command === '/diff') {
      setDraft('');
      onOpenDiffs();
      return;
    }
    setDraft(`${item.command} `);
  };

  const applyFileMention = (item: FileSearchMatch) => {
    setMenuDismissed(false);
    setDraft((prev) => prev.replace(/@([^\s]*)$/, `@${item.path} `));
  };

  const recordPrompt = (prompt: string) => {
    setPromptHistory((prev) => {
      const next = prev[prev.length - 1] === prompt ? prev : [...prev, prompt].slice(-MAX_PROMPT_HISTORY);
      savePromptHistory(next);
      return next;
    });
    setHistoryIndex(-1);
    savedDraftRef.current = '';
  };

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    recordPrompt(trimmed);

    // Handle local comfort commands
    if (trimmed === '/clear') {
      setDraft('');
      onNewSession();
      setLocalNotice(t.sessionStarted);
      return;
    }
    if (trimmed === '/diff') {
      setDraft('');
      onOpenDiffs();
      return;
    }
    const effortMatch = trimmed.match(/^\/effort\s+(low|medium|high|xhigh|max)$/i);
    if (effortMatch) {
      const nextEffort = effortMatch[1].toLowerCase();
      onChangeEffort(nextEffort);
      setDraft('');
      setLocalNotice(t.effortSet(nextEffort));
      return;
    }
    const modelMatch = trimmed.match(/^\/model\s+(.+)$/i);
    if (modelMatch) {
      const nextModel = modelMatch[1].trim();
      onChangeModel(nextModel);
      setDraft('');
      setLocalNotice(t.modelSet(nextModel));
      return;
    }

    setLocalNotice(null);
    isNearBottomRef.current = true;
    setShowScrollBtn(false);
    onSendPrompt(trimmed);
    setDraft('');
  };

  const models = health?.models ?? [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
  ];
  const activeModelLabel =
    models.find((m) => m.id === selectedModel)?.label ?? selectedModel ?? 'Gemini 4 Hydrogen';
  const efforts = health?.efforts ?? ['low', 'medium', 'high', 'xhigh'];
  const modes = health?.modes ?? ['default', 'accept-edits', 'plan'];

  const themeKey = theme.isDark ? 'dark' : 'light';
  const isWeb = Platform.OS === 'web';

  return (
    <View style={[styles.container, { backgroundColor: 'transparent' }]}>
      <GlassDiv
        className="agy-glass-controlbar"
        style={
          isWeb
            ? {
                paddingTop: 8,
                paddingBottom: 8,
                borderBottom: `1px solid ${theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(26,115,232,0.12)'}`,
                backgroundColor: theme.isDark ? 'rgba(20,26,36,0.6)' : 'rgba(255,255,255,0.62)',
              }
            : [styles.controlBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]
        }
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {models.map((m) => {
            const active = selectedModel === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => onChangeModel(m.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.primarySoft : theme.surfaceLow,
                    borderColor: active ? theme.primary : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? theme.primary : theme.textMuted }]}>
                  {m.label}
                </Text>
              </Pressable>
            );
          })}
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          {efforts.map((eff) => {
            const active = selectedEffort === eff;
            return (
              <Pressable
                key={eff}
                onPress={() => onChangeEffort(eff)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.tealSoft : theme.surfaceLow,
                    borderColor: active ? theme.teal : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? theme.teal : theme.textMuted }]}>
                  {eff}
                </Text>
              </Pressable>
            );
          })}
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          {modes.map((mode) => {
            const active = selectedMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => onChangeMode(mode)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? theme.amberSoft : theme.surfaceLow,
                    borderColor: active ? theme.amber : theme.border,
                  },
                ]}
              >
                <Text style={[styles.chipText, { color: active ? theme.amber : theme.textMuted }]}>
                  {mode}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </GlassDiv>

      {session?.conversationId && (
        <View style={[styles.sessionStrip, { backgroundColor: theme.surfaceLow, borderBottomColor: theme.border }]}>
          <Text numberOfLines={1} style={[styles.sessionStripText, { color: theme.textMuted, fontFamily: theme.monoFont }]}>
            Conversation: {session.conversationId}
          </Text>
          <Text style={[styles.sessionStripStatus, { color: theme.teal }]}>
            {session.status === 'running' ? t.activeDot : t.readyDot}
          </Text>
        </View>
      )}

      <ScrollView
        ref={feedRef}
        style={styles.feed}
        contentContainerStyle={styles.feedContent}
        scrollEventThrottle={60}
        onScroll={(e) => {
          const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
          const nearBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 96;
          isNearBottomRef.current = nearBottom;
          setShowScrollBtn(!nearBottom);
        }}
      >
        {(!session || session.turns.length === 0) ? (
          <GlassDiv
            className="agy-glass-hero-shell"
            data={{ theme: themeKey }}
            style={!isWeb ? [styles.heroCard, { backgroundColor: theme.surface, borderColor: theme.border }] : undefined}
          >
            <GlassDiv
              className="agy-glass-hero-inner"
              data={{ theme: themeKey }}
              style={
                isWeb
                  ? { padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }
                  : { gap: 10 }
              }
            >
              <Text style={[styles.heroBadge, { color: theme.primary }]}>ANTIGRAVITY STUDIO</Text>
              <Text style={[styles.heroTitle, { color: theme.text }]}>
                {t.heroTitle}
              </Text>
              <Text style={[styles.heroSub, { color: theme.textMuted }]}>
                {t.heroSub}
              </Text>
              <View style={styles.starterList}>
                {STARTER_PROMPTS[lang].map((p) => (
                  <GlassDiv key={p} className="agy-glass-chip">
                    <Pressable
                      onPress={() => {
                        setHistoryIndex(-1);
                        setDraft(p);
                      }}
                      style={[
                        styles.starterChip,
                        {
                          backgroundColor: theme.isDark
                            ? 'rgba(255,255,255,0.05)'
                            : 'rgba(255,255,255,0.68)',
                          borderColor: theme.isDark
                            ? 'rgba(255,255,255,0.12)'
                            : 'rgba(26,115,232,0.16)',
                        },
                      ]}
                    >
                      <Text style={[styles.starterText, { color: theme.text }]}>{p}</Text>
                    </Pressable>
                  </GlassDiv>
                ))}
              </View>
            </GlassDiv>
          </GlassDiv>
        ) : (
          session.turns.map((turn) => (
            <TurnCard key={turn.id} turn={turn} theme={theme} lang={lang} modelLabel={activeModelLabel} />
          ))
        )}
      </ScrollView>

      {showScrollBtn && (
        <View style={styles.scrollBtnDock} pointerEvents="box-none">
          <GlassDiv className="agy-glass-chip">
            <Pressable
              onPress={() => {
                isNearBottomRef.current = true;
                setShowScrollBtn(false);
                feedRef.current?.scrollToEnd({ animated: true });
              }}
              style={[
                styles.scrollBtn,
                {
                  backgroundColor: theme.isDark
                    ? 'rgba(22, 28, 38, 0.84)'
                    : 'rgba(255, 255, 255, 0.88)',
                  borderColor: theme.isDark
                    ? 'rgba(138, 180, 248, 0.35)'
                    : 'rgba(26, 115, 232, 0.25)',
                },
              ]}
            >
              <Text style={{ color: theme.primary, fontSize: 11.5, fontWeight: '700' }}>
                {t.scrollToBottom}
              </Text>
            </Pressable>
          </GlassDiv>
        </View>
      )}

      <GlassComposer
        theme={theme}
        lang={lang}
        draft={draft}
        onChangeDraft={(val) => {
          setMenuDismissed(false);
          setHistoryIndex(-1);
          setDraft(val);
        }}
        onSubmit={handleSubmit}
        onStopSession={onStopSession}
        onTriggerSlash={() => {
          setMenuDismissed(false);
          setHistoryIndex(-1);
          setDraft('/');
        }}
        onTriggerFile={() => {
          setMenuDismissed(false);
          setHistoryIndex(-1);
          setDraft((prev) => (prev && !prev.endsWith(' ') ? `${prev} @` : `${prev}@`));
        }}
        onApplySlash={applySlashCommand}
        onApplyFile={applyFileMention}
        onKeyPress={(e: any) => {
          const key = e?.nativeEvent?.key;
          if (activeItemsCount > 0) {
            if (key === 'ArrowDown') {
              e.preventDefault?.();
              setMenuIndex((i) => (i + 1) % activeItemsCount);
              return;
            }
            if (key === 'ArrowUp') {
              e.preventDefault?.();
              setMenuIndex((i) => (i - 1 + activeItemsCount) % activeItemsCount);
              return;
            }
            if (key === 'Escape') {
              e.preventDefault?.();
              setMenuDismissed(true);
              return;
            }
            if (key === 'Tab' || (key === 'Enter' && !e?.nativeEvent?.shiftKey)) {
              e.preventDefault?.();
              if (activeTrigger?.type === 'slash' && slashSuggestions[menuIndex]) {
                applySlashCommand(slashSuggestions[menuIndex]);
              } else if (activeTrigger?.type === 'file' && fileMatches[menuIndex]) {
                applyFileMention(fileMatches[menuIndex]);
              }
              return;
            }
          }

          if (key === 'ArrowUp' && promptHistory.length > 0) {
            const selStart = e?.nativeEvent?.target?.selectionStart;
            if (historyIndex !== -1 || draft === '' || selStart === 0) {
              e.preventDefault?.();
              if (historyIndex === -1) {
                savedDraftRef.current = draft;
              }
              const nextIdx =
                historyIndex === -1 ? promptHistory.length - 1 : Math.max(0, historyIndex - 1);
              setHistoryIndex(nextIdx);
              setDraft(promptHistory[nextIdx] ?? '');
              return;
            }
          }

          if (key === 'ArrowDown' && historyIndex !== -1) {
            e.preventDefault?.();
            if (historyIndex >= promptHistory.length - 1) {
              setHistoryIndex(-1);
              setDraft(savedDraftRef.current);
            } else {
              const nextIdx = historyIndex + 1;
              setHistoryIndex(nextIdx);
              setDraft(promptHistory[nextIdx] ?? '');
            }
            return;
          }

          if (key === 'Enter' && !e?.nativeEvent?.shiftKey) {
            e.preventDefault?.();
            handleSubmit();
          }
        }}
        activeTrigger={activeTrigger}
        slashSuggestions={slashSuggestions}
        fileMatches={fileMatches}
        menuIndex={menuIndex}
        localNotice={localNotice}
        onDismissNotice={() => setLocalNotice(null)}
        modelLabel={activeModelLabel}
        tokenTotal={session?.usage?.total_tokens}
        isRunning={session?.status === 'running'}
        sending={sending}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 320, position: 'relative' },
  controlBar: { borderBottomWidth: 1, paddingVertical: 8 },
  chipRow: { paddingHorizontal: 14, gap: 6, alignItems: 'center' },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  chipText: { fontSize: 11, fontWeight: '600' },
  divider: { width: 1, height: 18, marginHorizontal: 4 },
  sessionStrip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sessionStripText: { fontSize: 11, flex: 1 },
  sessionStripStatus: { fontSize: 11, fontWeight: '700' },
  feed: { flex: 1 },
  feedContent: { padding: 16, paddingBottom: 196, gap: 16 },
  heroCard: { padding: 20, borderRadius: 18, borderWidth: 1, gap: 10 },
  heroBadge: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  heroTitle: { fontSize: 18, fontWeight: '700' },
  heroSub: { fontSize: 13, lineHeight: 19 },
  starterList: { gap: 8, marginTop: 6 },
  starterChip: { padding: 12, borderRadius: 12, borderWidth: 1 },
  starterText: { fontSize: 12, lineHeight: 17 },
  turnWrapper: { gap: 10 },
  userBubble: { padding: 14, borderRadius: 16, borderWidth: 1, gap: 4 },
  roleLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  promptText: { fontSize: 14, lineHeight: 20 },
  toolsList: { gap: 6 },
  toolCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  toolHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  toolDot: { width: 8, height: 8, borderRadius: 4 },
  toolName: { fontSize: 12, fontWeight: '600', flex: 1 },
  toolMeta: { fontSize: 11 },
  toolToggle: { fontSize: 10 },
  toolBody: { padding: 10, borderTopWidth: 1, gap: 6 },
  codeBlock: { fontSize: 11, padding: 8, borderRadius: 8 },
  subagentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  subagentChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  subagentText: { fontSize: 11, fontWeight: '600' },
  agentBubble: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  agentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  telemetryText: { fontSize: 11 },
  responseText: { fontSize: 14, lineHeight: 21 },
  errorBox: { padding: 10, borderRadius: 10 },
  answerCopyBtn: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  scrollBtnDock: {
    position: 'absolute',
    right: 18,
    bottom: 168,
    zIndex: 10,
  },
  scrollBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
});
