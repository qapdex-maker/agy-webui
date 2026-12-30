import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { bridgeApi, subscribeEvents } from './src/api';
import { ChatStreamPane } from './src/components/ChatStreamPane';
import { ExpoPreviewPane } from './src/components/ExpoPreviewPane';
import { GlassDiv, useGlassStudioStyles } from './src/components/glass';
import { PairingModal } from './src/components/PairingModal';
import { SidebarPane } from './src/components/SidebarPane';
import { getStoredLang, saveLang, UI_STRINGS, type UiLang } from './src/i18n';
import { darkTheme, lightTheme } from './src/theme';
import type {
  ArtifactGroup,
  ConversationSummary,
  ExpoTab,
  FileNode,
  GitDiffResponse,
  HealthInfo,
  SessionDetail,
} from './src/types';

type MobilePane = 'sidebar' | 'chat' | 'expo';

export default function App() {
  useGlassStudioStyles();
  const { width } = useWindowDimensions();
  const isCompact = width < 960;

  const [isDark, setIsDark] = useState(false);
  const [lang, setLang] = useState<UiLang>(() => getStoredLang());
  const theme = isDark ? darkTheme : lightTheme;
  const themeKey = isDark ? 'dark' : 'light';
  const t = UI_STRINGS[lang];

  const handleToggleLang = (next: UiLang) => {
    setLang(next);
    saveLang(next);
  };

  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [sessions, setSessions] = useState<SessionDetail[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationQuery, setConversationQuery] = useState('');

  const [selectedModel, setSelectedModel] = useState('gemini-4-hydrogen');
  const [selectedEffort, setSelectedEffort] = useState('high');
  const [selectedMode, setSelectedMode] = useState('default');
  const [sending, setSending] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [selectedFileData, setSelectedFileData] = useState<{
    path: string;
    ext: string;
    size: number;
    truncated: boolean;
    content: string;
  } | null>(null);

  const [diffs, setDiffs] = useState<GitDiffResponse | null>(null);
  const [artifacts, setArtifacts] = useState<ArtifactGroup[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<{
    conversationId: string;
    name: string;
    content: string | null;
  } | null>(null);

  const [expoTab, setExpoTab] = useState<ExpoTab>('viewport');
  const [previewTarget, setPreviewTarget] = useState('pilot-demo/index.html');
  const [previewVersion, setPreviewVersion] = useState(1);
  const [showSidebar, setShowSidebar] = useState(true);
  const [mobilePane, setMobilePane] = useState<MobilePane>('chat');
  const [showPairing, setShowPairing] = useState(false);

  const refreshWorkspaceData = useCallback(async () => {
    try {
      const [h, filesRes, diffRes, artRes, sessRes, convRes] = await Promise.all([
        bridgeApi.getHealth(),
        bridgeApi.listFiles(),
        bridgeApi.getDiffs(),
        bridgeApi.listArtifacts(),
        bridgeApi.listSessions(),
        bridgeApi.listConversations(conversationQuery),
      ]);
      setHealth(h);
      setFileTree(filesRes.tree);
      setDiffs(diffRes);
      setArtifacts(artRes.groups);
      setConversations(convRes.conversations);
      setSessions((prev) => {
        if (sessRes.sessions.length === 0) return prev;
        const prevMap = new Map(prev.map((s) => [s.id, s]));
        return sessRes.sessions.map((s) => ({
          ...s,
          turns: prevMap.get(s.id)?.turns ?? s.turns ?? [],
        }));
      });
      if (!selectedArtifact && artRes.groups[0]?.files[0]) {
        const g = artRes.groups[0];
        const f = g.files[0];
        const loaded = await bridgeApi.readArtifact(g.conversationId, f.name);
        setSelectedArtifact(loaded);
      }
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Bridge nicht erreichbar');
    }
  }, [conversationQuery, selectedArtifact]);

  useEffect(() => {
    refreshWorkspaceData();
  }, [refreshWorkspaceData]);

  useEffect(() => {
    const timer = setTimeout(() => {
      bridgeApi
        .listConversations(conversationQuery)
        .then((res) => setConversations(res.conversations))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [conversationQuery]);

  useEffect(() => {
    const unsub = subscribeEvents((name, data) => {
      if (name === 'workspace_changed') {
        setPreviewVersion((v) => v + 1);
        bridgeApi.getDiffs().then(setDiffs).catch(() => {});
        bridgeApi.listFiles().then((r) => setFileTree(r.tree)).catch(() => {});
        return;
      }

      if (name === 'session_init' && data.sessionId) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === data.sessionId
              ? { ...s, conversationId: data.conversationId, initInfo: data.init }
              : s
          )
        );
        return;
      }

      if (name === 'step_update' && data.sessionId && data.step) {
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== data.sessionId) return s;
            const turns = s.turns.map((t) => {
              if (t.id !== data.turnId) return t;
              const steps = [...t.steps];
              const idx = steps.findIndex((st) => st.step_index === data.step.step_index);
              if (idx === -1) {
                steps.push({ ...data.step });
              } else {
                steps[idx] = {
                  ...steps[idx],
                  ...data.step,
                  text_delta: (steps[idx].text_delta ?? '') + (data.step.text_delta ?? ''),
                };
              }
              const responseText =
                data.step.step_type === 'agent_response' && data.step.text_delta
                  ? t.responseText + data.step.text_delta
                  : t.responseText;
              return { ...t, steps, responseText };
            });
            return { ...s, turns };
          })
        );
        return;
      }

      if (name === 'turn_result' && data.sessionId) {
        setSending(false);
        bridgeApi
          .listConversations(conversationQuery)
          .then((res) => setConversations(res.conversations))
          .catch(() => {});
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== data.sessionId) return s;
            const turns = s.turns.map((t) =>
              t.id === data.turnId
                ? {
                    ...t,
                    status: data.result?.status === 'SUCCESS' ? ('done' as const) : ('error' as const),
                    responseText: data.result?.response ?? t.responseText,
                    usage: data.result?.usage ?? null,
                    durationSeconds: data.result?.duration_seconds ?? null,
                    diffSnapshot: data.diffSnapshot ?? null,
                    error: data.result?.error ?? null,
                  }
                : t
            );
            return {
              ...s,
              status: 'ready',
              usage: data.result?.usage ?? s.usage,
              turns,
            };
          })
        );
        return;
      }

      if (name === 'session_exit' && data.sessionId) {
        setSending(false);
        setSessions((prev) =>
          prev.map((s) => (s.id === data.sessionId ? { ...s, status: 'closed' } : s))
        );
      }
    });
    return unsub;
  }, [conversationQuery]);

  const handleSelectSession = async (id: string) => {
    setActiveSessionId(id);
    if (isCompact) setMobilePane('chat');
    try {
      const res = await bridgeApi.getSession(id);
      setSessions((prev) => prev.map((s) => (s.id === id ? res.session : s)));
    } catch {
      // Keep local snapshot
    }
  };

  const handleNewSession = async () => {
    try {
      const res = await bridgeApi.createSession({
        model: selectedModel,
        effort: selectedEffort,
        mode: selectedMode,
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.id);
      if (isCompact) setMobilePane('chat');
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Session konnte nicht gestartet werden');
    }
  };

  const handleResumeConversation = async (conv: ConversationSummary) => {
    const existing = sessions.find((s) => s.conversationId === conv.id && s.status !== 'closed');
    if (existing) {
      setActiveSessionId(existing.id);
      if (isCompact) setMobilePane('chat');
      return;
    }

    try {
      const res = await bridgeApi.createSession({
        model: selectedModel,
        effort: selectedEffort,
        mode: selectedMode,
        conversationId: conv.id,
      });
      setSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.id);
      if (isCompact) setMobilePane('chat');
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Konversation konnte nicht fortgesetzt werden');
    }
  };

  const handleTogglePinConversation = async (conv: ConversationSummary) => {
    try {
      await bridgeApi.updateConversation(conv.id, { pinned: !conv.pinned });
      const res = await bridgeApi.listConversations(conversationQuery);
      setConversations(res.conversations);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Pin konnte nicht geändert werden');
    }
  };

  const handleSendPrompt = async (prompt: string) => {
    setSending(true);
    try {
      let targetId = activeSessionId;
      let targetSession = sessions.find((s) => s.id === targetId);
      if (!targetId || !targetSession || targetSession.status === 'closed') {
        const created = await bridgeApi.createSession({
          model: selectedModel,
          effort: selectedEffort,
          mode: selectedMode,
        });
        targetSession = created.session;
        targetId = created.session.id;
        setSessions((prev) => [created.session, ...prev]);
        setActiveSessionId(targetId);
      }
      const res = await bridgeApi.sendMessage(targetId, prompt);
      const turn = res.turn as SessionDetail['turns'][number];
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId ? { ...s, status: 'running', turns: [...s.turns, turn] } : s
        )
      );
      setErrorBanner(null);
    } catch (err) {
      setSending(false);
      setErrorBanner(err instanceof Error ? err.message : 'Senden fehlgeschlagen');
    }
  };

  const handleStopSession = async () => {
    if (!activeSessionId) return;
    await bridgeApi.stopSession(activeSessionId).catch(() => {});
    setSending(false);
  };

  const handleSelectFile = async (filePath: string) => {
    setSelectedFile(filePath);
    try {
      const file = await bridgeApi.readFile(filePath);
      setSelectedFileData(file);
      setExpoTab('file');
      if (isCompact) setMobilePane('expo');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Datei konnte nicht gelesen werden');
    }
  };

  const handleSelectArtifact = async (convId: string, name: string) => {
    try {
      const data = await bridgeApi.readArtifact(convId, name);
      setSelectedArtifact(data);
    } catch {
      // Ignore read error
    }
  };

  const handleOpenDiffs = () => {
    setExpoTab('diffs');
    if (isCompact) setMobilePane('expo');
  };

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: theme.bg },
        Platform.OS === 'web' ? ({ height: '100dvh', overflow: 'hidden' } as any) : null,
      ]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <GlassDiv
        className="agy-glass-topbar"
        data={{ theme: themeKey }}
        style={
          Platform.OS === 'web'
            ? {
                height: 54,
                paddingLeft: 14,
                paddingRight: 14,
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexShrink: 0,
              }
            : [styles.topBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]
        }
      >
        <View style={styles.brandRow}>
          {!isCompact && (
            <GlassDiv className="agy-glass-chip">
              <Pressable
                onPress={() => setShowSidebar((v) => !v)}
                style={[
                  styles.iconBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(26,115,232,0.08)',
                    borderWidth: 1,
                    borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(26,115,232,0.14)',
                  },
                ]}
              >
                <Text style={{ color: theme.text, fontWeight: '700' }}>☰</Text>
              </Pressable>
            </GlassDiv>
          )}
          <GlassDiv
            className="agy-logo-orb"
            style={Platform.OS !== 'web' ? [styles.logoDot, { backgroundColor: theme.primary }] : undefined}
          />
          <Text style={[styles.brandTitle, { color: theme.text }]}>Antigravity Studio</Text>
          <View
            style={[
              styles.pilotPill,
              {
                backgroundColor: isDark ? 'rgba(138,180,248,0.16)' : 'rgba(26,115,232,0.1)',
                borderWidth: 1,
                borderColor: isDark ? 'rgba(138,180,248,0.28)' : 'rgba(26,115,232,0.2)',
              },
            ]}
          >
            <Text style={[styles.pilotText, { color: theme.primary }]}>EXPO STUDIO</Text>
          </View>
        </View>

        <View style={styles.topRight}>
          {isCompact && (
            <View style={styles.mobileTabs}>
              {(['sidebar', 'chat', 'expo'] as MobilePane[]).map((pane) => (
                <Pressable
                  key={pane}
                  onPress={() => setMobilePane(pane)}
                  style={[
                    styles.mobileTabBtn,
                    {
                      backgroundColor:
                        mobilePane === pane
                          ? isDark
                            ? 'rgba(138,180,248,0.2)'
                            : 'rgba(26,115,232,0.14)'
                          : isDark
                            ? 'rgba(255,255,255,0.06)'
                            : 'rgba(15,23,42,0.05)',
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: mobilePane === pane ? theme.primary : theme.textMuted,
                    }}
                  >
                    {pane === 'sidebar' ? t.tabSidebar : pane === 'chat' ? t.tabChat : t.tabExpo}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <View
            style={[
              styles.langToggle,
              {
                borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(26,115,232,0.18)',
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.65)',
              },
            ]}
          >
            {(['de', 'en'] as UiLang[]).map((code) => {
              const active = lang === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => handleToggleLang(code)}
                  style={[
                    styles.langBtn,
                    active ? { backgroundColor: theme.primary } : null,
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: active ? theme.onPrimary : theme.textMuted,
                    }}
                  >
                    {code.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <GlassDiv className="agy-glass-chip">
            <Pressable
              onPress={() => setShowPairing(true)}
              style={[
                styles.themeBtn,
                {
                  backgroundColor: isDark ? 'rgba(138,180,248,0.12)' : 'rgba(26,115,232,0.08)',
                  borderColor: isDark ? 'rgba(138,180,248,0.28)' : 'rgba(26,115,232,0.22)',
                },
              ]}
            >
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>QR / LAN</Text>
            </Pressable>
          </GlassDiv>
          <GlassDiv className="agy-glass-chip">
            <Pressable
              onPress={() => setIsDark((v) => !v)}
              style={[
                styles.themeBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)',
                  borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(26,115,232,0.16)',
                },
              ]}
            >
              <Text style={{ color: theme.text, fontSize: 12, fontWeight: '600' }}>
                {isDark ? t.themeLight : t.themeDark}
              </Text>
            </Pressable>
          </GlassDiv>
        </View>
      </GlassDiv>

      {errorBanner && (
        <View style={[styles.banner, { backgroundColor: theme.dangerSoft }]}>
          <Text style={{ color: theme.danger, fontSize: 12, flex: 1 }}>{errorBanner}</Text>
          <Pressable onPress={() => setErrorBanner(null)}>
            <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 12 }}>✕</Text>
          </Pressable>
        </View>
      )}

      <GlassDiv
        className="agy-studio-bg"
        data={{ theme: themeKey }}
        style={
          Platform.OS === 'web'
            ? {
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'row',
                overflow: 'hidden',
              }
            : styles.workspace
        }
      >
        {(!isCompact && showSidebar) || (isCompact && mobilePane === 'sidebar') ? (
          <SidebarPane
            theme={theme}
            lang={lang}
            health={health}
            sessions={sessions}
            activeSessionId={activeSessionId}
            conversations={conversations}
            conversationQuery={conversationQuery}
            onChangeConversationQuery={setConversationQuery}
            onResumeConversation={handleResumeConversation}
            onTogglePinConversation={handleTogglePinConversation}
            fileTree={fileTree}
            selectedFile={selectedFile}
            onSelectSession={handleSelectSession}
            onNewSession={handleNewSession}
            onSelectFile={handleSelectFile}
          />
        ) : null}

        {!isCompact || mobilePane === 'chat' ? (
          <ChatStreamPane
            theme={theme}
            lang={lang}
            health={health}
            session={activeSession}
            selectedModel={selectedModel}
            selectedEffort={selectedEffort}
            selectedMode={selectedMode}
            onChangeModel={setSelectedModel}
            onChangeEffort={setSelectedEffort}
            onChangeMode={setSelectedMode}
            onSendPrompt={handleSendPrompt}
            onNewSession={handleNewSession}
            onOpenDiffs={handleOpenDiffs}
            onStopSession={handleStopSession}
            sending={sending}
          />
        ) : null}

        {!isCompact || mobilePane === 'expo' ? (
          <ExpoPreviewPane
            theme={theme}
            lang={lang}
            session={activeSession}
            activeTab={expoTab}
            onChangeTab={setExpoTab}
            previewTarget={previewTarget}
            onChangePreviewTarget={setPreviewTarget}
            previewVersion={previewVersion}
            diffs={diffs}
            artifacts={artifacts}
            selectedArtifact={selectedArtifact}
            onSelectArtifact={handleSelectArtifact}
            selectedFileData={selectedFileData}
            onRefreshAll={refreshWorkspaceData}
          />
        ) : null}
      </GlassDiv>
      <PairingModal visible={showPairing} theme={theme} lang={lang} onClose={() => setShowPairing(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    height: 52,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  logoDot: { width: 10, height: 10, borderRadius: 5 },
  brandTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  pilotPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pilotText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mobileTabs: { flexDirection: 'row', gap: 4 },
  mobileTabBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  themeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  langToggle: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  langBtn: { paddingHorizontal: 9, paddingVertical: 5 },
  banner: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  workspace: { flex: 1, flexDirection: 'row' },
});
