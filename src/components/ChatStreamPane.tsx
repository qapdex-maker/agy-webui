import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { bridgeApi } from '../api';
import type { StudioTheme } from '../theme';
import type {
  FileSearchMatch,
  HealthInfo,
  SessionDetail,
  SlashCommandInfo,
  StreamStep,
  TurnRecord,
} from '../types';

interface ChatStreamPaneProps {
  theme: StudioTheme;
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

function ToolStepPill({ step, theme }: { step: StreamStep; theme: StudioTheme }) {
  const [open, setOpen] = useState(false);
  const isActive = step.state === 'ACTIVE';
  const hasError = Boolean(step.tool_info?.error);

  return (
    <View
      style={[
        styles.toolCard,
        {
          backgroundColor: hasError ? theme.dangerSoft : theme.surfaceLow,
          borderColor: hasError ? theme.danger : theme.border,
        },
      ]}
    >
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.toolHeader}>
        <View
          style={[
            styles.toolDot,
            { backgroundColor: hasError ? theme.danger : isActive ? theme.amber : theme.teal },
          ]}
        />
        <Text style={[styles.toolName, { color: theme.text, fontFamily: theme.monoFont }]}>
          {step.tool_name || step.tool_info?.name || 'tool'}
        </Text>
        <Text style={[styles.toolMeta, { color: theme.textMuted }]}>
          {isActive
            ? 'läuft…'
            : step.duration_seconds !== undefined
              ? `${step.duration_seconds.toFixed(2)}s`
              : 'done'}
        </Text>
        <Text style={[styles.toolToggle, { color: theme.textMuted }]}>{open ? '▲' : '▼'}</Text>
      </Pressable>

      {open && step.tool_info && (
        <View style={[styles.toolBody, { borderTopColor: theme.border }]}>
          {step.tool_info.parameters && (
            <Text style={[styles.codeBlock, { color: theme.textMuted, fontFamily: theme.monoFont }]}>
              {JSON.stringify(step.tool_info.parameters, null, 2)}
            </Text>
          )}
          {step.tool_info.output ? (
            <Text
              numberOfLines={12}
              style={[
                styles.codeBlock,
                { color: theme.text, backgroundColor: theme.codeBg, fontFamily: theme.monoFont },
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
    </View>
  );
}

function TurnCard({ turn, theme }: { turn: TurnRecord; theme: StudioTheme }) {
  const toolSteps = turn.steps.filter((s) => s.step_type === 'tool');
  const subagentSteps = turn.steps.filter((s) => s.subagent_info?.subagents?.length);

  return (
    <View style={styles.turnWrapper}>
      <View style={[styles.userBubble, { backgroundColor: theme.primarySoft, borderColor: theme.border }]}>
        <Text style={[styles.roleLabel, { color: theme.primary }]}>DU</Text>
        <Text style={[styles.promptText, { color: theme.text }]}>{turn.prompt}</Text>
      </View>

      {toolSteps.length > 0 && (
        <View style={styles.toolsList}>
          {toolSteps.map((step, i) => (
            <ToolStepPill key={`${turn.id}-${step.step_index}-${i}`} step={step} theme={theme} />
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

      <View style={[styles.agentBubble, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.agentHeader}>
          <Text style={[styles.roleLabel, { color: theme.teal }]}>
            {turn.status === 'running' ? 'GEMINI 4 HYDROGEN • STREAMING…' : 'GEMINI 4 HYDROGEN'}
          </Text>
          {(turn.durationSeconds !== null || turn.usage?.total_tokens) && (
            <Text style={[styles.telemetryText, { color: theme.textMuted }]}>
              {turn.durationSeconds !== null ? `${turn.durationSeconds.toFixed(2)}s` : ''}
              {turn.usage?.total_tokens
                ? `${turn.durationSeconds !== null ? ' • ' : ''}${turn.usage.total_tokens} tok`
                : ''}
              {turn.usage?.thinking_tokens ? ` (${turn.usage.thinking_tokens} think)` : ''}
            </Text>
          )}
        </View>

        <Text selectable style={[styles.responseText, { color: theme.text }]}>
          {turn.responseText || (turn.status === 'running' ? 'Denkt nach und führt Schritte aus…' : '—')}
        </Text>

        {turn.error ? (
          <View style={[styles.errorBox, { backgroundColor: theme.dangerSoft }]}>
            <Text style={{ color: theme.danger, fontSize: 12 }}>{turn.error}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const STARTER_PROMPTS = [
  'Erkläre kurz den Aufbau von @webui/server/index.mjs und prüfe auf Verbesserungen.',
  '/plan Erweitere @webui/pilot-demo/index.html um ein interaktives Telemetry-Card-Layout.',
  'Erstelle eine kompakte Projektübersicht als Markdown-Liste.',
];

export function ChatStreamPane({
  theme,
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
  const [draft, setDraft] = useState('');
  const [fileMatches, setFileMatches] = useState<FileSearchMatch[]>([]);
  const [menuIndex, setMenuIndex] = useState(0);
  const [menuDismissed, setMenuDismissed] = useState(false);
  const [localNotice, setLocalNotice] = useState<string | null>(null);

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
      setLocalNotice('Neue Session gestartet.');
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

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    // Handle local comfort commands
    if (trimmed === '/clear') {
      setDraft('');
      onNewSession();
      setLocalNotice('Neue Session gestartet.');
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
      setLocalNotice(`Effort-Level auf "${nextEffort}" gesetzt (gilt für neue/nächste Session).`);
      return;
    }
    const modelMatch = trimmed.match(/^\/model\s+(.+)$/i);
    if (modelMatch) {
      const nextModel = modelMatch[1].trim();
      onChangeModel(nextModel);
      setDraft('');
      setLocalNotice(`Modell auf "${nextModel}" umgestellt (gilt für neue/nächste Session).`);
      return;
    }

    setLocalNotice(null);
    onSendPrompt(trimmed);
    setDraft('');
  };

  const models = health?.models ?? [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
  ];
  const efforts = health?.efforts ?? ['low', 'medium', 'high', 'xhigh'];
  const modes = health?.modes ?? ['default', 'accept-edits', 'plan'];

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={[styles.controlBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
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
      </View>

      {session?.conversationId && (
        <View style={[styles.sessionStrip, { backgroundColor: theme.surfaceLow, borderBottomColor: theme.border }]}>
          <Text numberOfLines={1} style={[styles.sessionStripText, { color: theme.textMuted, fontFamily: theme.monoFont }]}>
            Conversation: {session.conversationId}
          </Text>
          <Text style={[styles.sessionStripStatus, { color: theme.teal }]}>
            {session.status === 'running' ? '● aktiv' : '● bereit'}
          </Text>
        </View>
      )}

      <ScrollView style={styles.feed} contentContainerStyle={styles.feedContent}>
        {(!session || session.turns.length === 0) ? (
          <View style={[styles.heroCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.heroBadge, { color: theme.primary }]}>ANTIGRAVITY STUDIO • PHASE 1</Text>
            <Text style={[styles.heroTitle, { color: theme.text }]}>
              Bereit für deinen nächsten Stream-Turn
            </Text>
            <Text style={[styles.heroSub, { color: theme.textMuted }]}>
              Nutze `/` für Slash-Commands (`/plan`, `/grill-me`, `/effort`, `/diff`), `@` für
              Datei-Autocomplete oder wähle links links eine gespeicherte Konversation zum Fortsetzen.
            </Text>
            <View style={styles.starterList}>
              {STARTER_PROMPTS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => setDraft(p)}
                  style={[styles.starterChip, { backgroundColor: theme.surfaceLow, borderColor: theme.border }]}
                >
                  <Text style={[styles.starterText, { color: theme.text }]}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          session.turns.map((turn) => <TurnCard key={turn.id} turn={turn} theme={theme} />)
        )}
      </ScrollView>

      <View style={[styles.composerWrap, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
        {localNotice && (
          <View style={[styles.noticeBar, { backgroundColor: theme.tealSoft }]}>
            <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '600', flex: 1 }}>{localNotice}</Text>
            <Pressable onPress={() => setLocalNotice(null)}>
              <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '700' }}>✕</Text>
            </Pressable>
          </View>
        )}

        {activeTrigger && activeItemsCount > 0 && (
          <View style={[styles.popover, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.popoverTitle, { color: theme.textMuted }]}>
              {activeTrigger.type === 'slash' ? 'SLASH COMMANDS (/)' : 'DATEIEN & ORDNER (@)'}
            </Text>
            <ScrollView style={styles.popoverScroll} keyboardShouldPersistTaps="handled">
              {activeTrigger.type === 'slash'
                ? slashSuggestions.map((item, idx) => {
                    const focused = idx === menuIndex;
                    return (
                      <Pressable
                        key={item.command}
                        onPress={() => applySlashCommand(item)}
                        style={[
                          styles.popoverItem,
                          { backgroundColor: focused ? theme.primarySoft : 'transparent' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.popoverKey,
                            { color: focused ? theme.primary : theme.text, fontFamily: theme.monoFont },
                          ]}
                        >
                          {item.command}
                        </Text>
                        <Text numberOfLines={1} style={[styles.popoverDesc, { color: theme.textMuted }]}>
                          {item.description}
                        </Text>
                      </Pressable>
                    );
                  })
                : fileMatches.map((item, idx) => {
                    const focused = idx === menuIndex;
                    return (
                      <Pressable
                        key={item.path}
                        onPress={() => applyFileMention(item)}
                        style={[
                          styles.popoverItem,
                          { backgroundColor: focused ? theme.primarySoft : 'transparent' },
                        ]}
                      >
                        <View
                          style={[
                            styles.kindBadge,
                            { backgroundColor: item.type === 'dir' ? theme.amberSoft : theme.tealSoft },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 9,
                              fontWeight: '800',
                              color: item.type === 'dir' ? theme.amber : theme.teal,
                            }}
                          >
                            {item.type === 'dir' ? 'DIR' : 'FILE'}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.popoverDesc,
                            { color: focused ? theme.primary : theme.text, fontFamily: theme.monoFont },
                          ]}
                        >
                          {item.path}
                        </Text>
                      </Pressable>
                    );
                  })}
            </ScrollView>
          </View>
        )}

        <View style={[styles.composerBox, { backgroundColor: theme.surfaceLow, borderColor: theme.border }]}>
          <View style={styles.quickTriggers}>
            <Pressable
              onPress={() => {
                setMenuDismissed(false);
                setDraft('/');
              }}
              style={[styles.miniTrigger, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>/ Commands</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setMenuDismissed(false);
                setDraft((prev) => (prev && !prev.endsWith(' ') ? `${prev} @` : `${prev}@`));
              }}
              style={[styles.miniTrigger, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '700' }}>@ Datei</Text>
            </Pressable>
          </View>

          <TextInput
            value={draft}
            onChangeText={(val) => {
              setMenuDismissed(false);
              setDraft(val);
            }}
            multiline
            placeholder="Schreib an Gemini 4 Hydrogen (`/` für Commands, `@` für Dateien)…"
            placeholderTextColor={theme.textMuted}
            style={[styles.input, { color: theme.text }]}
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

              if (key === 'Enter' && !e?.nativeEvent?.shiftKey) {
                e.preventDefault?.();
                handleSubmit();
              }
            }}
          />

          <View style={styles.composerActions}>
            <Text style={[styles.tokenFoot, { color: theme.textMuted }]}>
              {session?.usage?.total_tokens
                ? `Session: ${session.usage.total_tokens} Tokens`
                : 'Warme NDJSON-Pipe bereit'}
            </Text>
            <View style={styles.actionBtns}>
              {session?.status === 'running' && (
                <Pressable
                  onPress={onStopSession}
                  style={[styles.stopBtn, { backgroundColor: theme.dangerSoft }]}
                >
                  <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 12 }}>Stopp</Text>
                </Pressable>
              )}
              <Pressable
                onPress={handleSubmit}
                disabled={sending || !draft.trim()}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: sending || !draft.trim() ? theme.border : theme.primary,
                  },
                ]}
              >
                <Text style={[styles.sendBtnText, { color: theme.onPrimary }]}>
                  {sending ? 'Läuft…' : 'Senden'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 320 },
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
  feedContent: { padding: 16, gap: 16 },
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
  composerWrap: { padding: 12, borderTopWidth: 1, gap: 8 },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 8,
  },
  popover: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 6,
    maxHeight: 220,
  },
  popoverTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  popoverScroll: { maxHeight: 185 },
  popoverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  popoverKey: { fontSize: 12, fontWeight: '700', minWidth: 88 },
  popoverDesc: { fontSize: 12, flex: 1 },
  kindBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  composerBox: { borderRadius: 16, borderWidth: 1, padding: 10, gap: 8 },
  quickTriggers: { flexDirection: 'row', gap: 6 },
  miniTrigger: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  input: { minHeight: 50, maxHeight: 150, fontSize: 14, textAlignVertical: 'top' },
  composerActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tokenFoot: { fontSize: 11 },
  actionBtns: { flexDirection: 'row', gap: 8 },
  stopBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  sendBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999 },
  sendBtnText: { fontSize: 12, fontWeight: '700' },
});
