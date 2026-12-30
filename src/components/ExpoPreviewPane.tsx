import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { buildPreviewUrl } from '../api';
import type { StudioTheme } from '../theme';
import type { ArtifactGroup, ExpoTab, GitDiffResponse, SessionDetail } from '../types';
import { AgentGraphPane } from './AgentGraphPane';
import { UI_STRINGS, type UiLang } from '../i18n';
import { MermaidDiagram } from './MermaidDiagram';

interface ExpoPreviewPaneProps {
  theme: StudioTheme;
  lang: UiLang;
  session: SessionDetail | null;
  activeTab: ExpoTab;
  onChangeTab: (tab: ExpoTab) => void;
  previewTarget: string;
  onChangePreviewTarget: (target: string) => void;
  previewVersion: number;
  diffs: GitDiffResponse | null;
  artifacts: ArtifactGroup[];
  selectedArtifact: { conversationId: string; name: string; content: string | null } | null;
  onSelectArtifact: (convId: string, name: string) => void;
  selectedFileData: { path: string; ext: string; size: number; truncated: boolean; content: string } | null;
  onRefreshAll: () => void;
}

type FrameSize = 'full' | 'mobile' | 'tablet';

function renderMarkdownBlocks(content: string, theme: StudioTheme) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inCode = false;
  let codeLang = '';
  let codeBuffer: string[] = [];

  const flushCode = (idx: number) => {
    if (codeBuffer.length === 0) return;
    const rawCode = codeBuffer.join('\n');
    if (codeLang.toLowerCase() === 'mermaid') {
      elements.push(<MermaidDiagram key={`mermaid-${idx}`} code={rawCode} theme={theme} />);
    } else {
      elements.push(
        <View
          key={`code-${idx}`}
          style={[
            styles.mdCodeBox,
            { backgroundColor: theme.codeBg, borderColor: theme.border },
          ]}
        >
          {codeLang ? (
            <Text style={[styles.mdCodeLang, { color: theme.primary }]}>
              {codeLang.toUpperCase()}
            </Text>
          ) : null}
          <Text selectable style={[styles.mdCodeText, { color: theme.text, fontFamily: theme.monoFont }]}>
            {rawCode}
          </Text>
        </View>
      );
    }
    codeBuffer = [];
    codeLang = '';
  };

  lines.forEach((line, idx) => {
    if (line.startsWith('```')) {
      if (inCode) {
        flushCode(idx);
        inCode = false;
      } else {
        inCode = true;
        codeLang = line.slice(3).trim();
      }
      return;
    }
    if (inCode) {
      codeBuffer.push(line);
      return;
    }

    if (line.startsWith('# ')) {
      elements.push(
        <Text key={idx} style={[styles.mdH1, { color: theme.text }]}>
          {line.slice(2)}
        </Text>
      );
    } else if (line.startsWith('## ')) {
      elements.push(
        <Text key={idx} style={[styles.mdH2, { color: theme.primary }]}>
          {line.slice(3)}
        </Text>
      );
    } else if (line.startsWith('### ')) {
      elements.push(
        <Text key={idx} style={[styles.mdH3, { color: theme.text }]}>
          {line.slice(4)}
        </Text>
      );
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      elements.push(
        <Text key={idx} style={[styles.mdBullet, { color: theme.text }]}>
          • {line.slice(2)}
        </Text>
      );
    } else if (line.trim() === '') {
      elements.push(<View key={idx} style={{ height: 6 }} />);
    } else {
      elements.push(
        <Text key={idx} selectable style={[styles.mdParagraph, { color: theme.textMuted }]}>
          {line}
        </Text>
      );
    }
  });
  flushCode(lines.length);
  return elements;
}

export function ExpoPreviewPane({
  theme,
  lang,
  session,
  activeTab,
  onChangeTab,
  previewTarget,
  onChangePreviewTarget,
  previewVersion,
  diffs,
  artifacts,
  selectedArtifact,
  onSelectArtifact,
  selectedFileData,
  onRefreshAll,
}: ExpoPreviewPaneProps) {
  const [frameSize, setFrameSize] = useState<FrameSize>('full');
  const [urlDraft, setUrlDraft] = useState(previewTarget);
  const [selectedTurnDiffId, setSelectedTurnDiffId] = useState<string>('live');
  const [renderFileAsMarkdown, setRenderFileAsMarkdown] = useState(true);

  const turnsWithSnapshots = (session?.turns ?? []).filter(
    (t) => Boolean(t.diffSnapshot) || (t.touchedFiles && t.touchedFiles.length > 0)
  );
  const selectedTurnObj =
    selectedTurnDiffId === 'live'
      ? null
      : (session?.turns ?? []).find((t) => t.id === selectedTurnDiffId) ?? null;

  const activeDiff = selectedTurnObj?.diffSnapshot ?? diffs;
  const combinedDiff = [activeDiff?.stagedDiff, activeDiff?.unstagedDiff].filter(Boolean).join('\n');

  const t = UI_STRINGS[lang];
  const tabs: Array<{ id: ExpoTab; label: string }> = [
    { id: 'viewport', label: 'EXPO' },
    { id: 'diffs', label: `Diffs (${diffs?.files.length ?? 0})` },
    { id: 'artifacts', label: 'Artifacts' },
    { id: 'graph', label: 'Graph' },
    { id: 'file', label: t.fileTab },
  ];

  const resolvedIframeSrc = (() => {
    const base = buildPreviewUrl(previewTarget);
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}v=${previewVersion}`;
  })();

  return (
    <View style={[styles.container, { backgroundColor: theme.surfaceLow, borderLeftColor: theme.border }]}>
      <View style={[styles.tabBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={styles.tabGroup}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => onChangeTab(tab.id)}
                style={[
                  styles.tabBtn,
                  {
                    backgroundColor: active ? theme.primarySoft : 'transparent',
                    borderColor: active ? theme.primary : 'transparent',
                  },
                ]}
              >
                <Text style={[styles.tabLabel, { color: active ? theme.primary : theme.textMuted }]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={onRefreshAll}
          style={[styles.refreshBtn, { backgroundColor: theme.surfaceHigh }]}
        >
          <Text style={[styles.refreshText, { color: theme.text }]}>↻</Text>
        </Pressable>
      </View>

      {activeTab === 'viewport' && (
        <View style={styles.flexOne}>
          <View style={[styles.viewportToolbar, { borderBottomColor: theme.border }]}>
            <TextInput
              value={urlDraft}
              onChangeText={setUrlDraft}
              onSubmitEditing={() => onChangePreviewTarget(urlDraft.trim() || 'webui/pilot-demo/index.html')}
              placeholder="webui/pilot-demo/index.html oder /preview/local/8081/"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.urlInput,
                {
                  color: theme.text,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  fontFamily: theme.monoFont,
                },
              ]}
            />
            <View style={styles.frameSwitch}>
              {(['full', 'tablet', 'mobile'] as FrameSize[]).map((mode) => (
                <Pressable
                  key={mode}
                  onPress={() => setFrameSize(mode)}
                  style={[
                    styles.frameBtn,
                    {
                      backgroundColor: frameSize === mode ? theme.primarySoft : theme.surface,
                      borderColor: frameSize === mode ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      color: frameSize === mode ? theme.primary : theme.textMuted,
                    }}
                  >
                    {mode === 'full' ? 'Full' : mode === 'tablet' ? 'Tab' : 'Phone'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.viewportStage}>
            {Platform.OS === 'web' ? (
              <View
                style={[
                  styles.iframeShell,
                  {
                    borderColor: theme.border,
                    width: frameSize === 'mobile' ? 375 : frameSize === 'tablet' ? 720 : '100%',
                  },
                ]}
              >
                {React.createElement('iframe', {
                  key: `${previewTarget}-${previewVersion}`,
                  src: resolvedIframeSrc,
                  title: 'EXPO Live Preview',
                  style: {
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    borderRadius: frameSize === 'full' ? 8 : 16,
                    backgroundColor: '#ffffff',
                  },
                })}
              </View>
            ) : (
              <View style={[styles.nativeFallback, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>EXPO Preview</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  Ziel: {previewTarget} (Embedded Viewport aktiv im Browser)
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      {activeTab === 'diffs' && (
        <View style={styles.flexOne}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.artifactPicker, { borderBottomColor: theme.border }]}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 6, alignItems: 'center' }}
          >
            <Pressable
              onPress={() => setSelectedTurnDiffId('live')}
              style={[
                styles.diffFileChip,
                {
                  backgroundColor: selectedTurnDiffId === 'live' ? theme.primarySoft : theme.surface,
                  borderColor: selectedTurnDiffId === 'live' ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={{
                  color: selectedTurnDiffId === 'live' ? theme.primary : theme.text,
                  fontSize: 11,
                  fontWeight: '700',
                }}
              >
                Live Tree
              </Text>
            </Pressable>
            {(session?.turns ?? []).map((t, idx) => {
              const hasSnap = Boolean(t.diffSnapshot) || Boolean(t.touchedFiles?.length);
              if (!hasSnap) return null;
              const active = selectedTurnDiffId === t.id;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => setSelectedTurnDiffId(t.id)}
                  style={[
                    styles.diffFileChip,
                    {
                      backgroundColor: active ? theme.tealSoft : theme.surface,
                      borderColor: active ? theme.teal : theme.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? theme.teal : theme.text, fontSize: 11, fontWeight: '700' }}>
                    Turn #{idx + 1}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
            {selectedTurnObj?.touchedFiles?.length ? (
              <View style={[styles.touchedCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '800' }}>
                  IN DIESEM TURN BERÜHRTE DATEIEN ({selectedTurnObj.touchedFiles.length})
                </Text>
                <View style={styles.diffFilesRow}>
                  {selectedTurnObj.touchedFiles.map((p) => (
                    <View
                      key={p}
                      style={[styles.diffFileChip, { backgroundColor: theme.surfaceLow, borderColor: theme.border }]}
                    >
                      <Text style={{ color: theme.primary, fontSize: 11, fontFamily: theme.monoFont }}>{p}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {activeDiff?.files.length ? (
              <>
                <View style={styles.diffFilesRow}>
                  {activeDiff.files.map((f) => (
                    <View
                      key={`${f.status}-${f.path}`}
                      style={[styles.diffFileChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    >
                      <Text style={{ color: theme.amber, fontWeight: '800', fontSize: 11 }}>{f.status}</Text>
                      <Text style={{ color: theme.text, fontSize: 11, fontFamily: theme.monoFont }}>{f.path}</Text>
                    </View>
                  ))}
                </View>
                <View style={[styles.diffBox, { backgroundColor: theme.codeBg, borderColor: theme.border }]}>
                  {combinedDiff ? (
                    combinedDiff.split('\n').slice(0, 400).map((line, i) => {
                      const color = line.startsWith('+') && !line.startsWith('+++')
                        ? theme.teal
                        : line.startsWith('-') && !line.startsWith('---')
                          ? theme.danger
                          : line.startsWith('@@')
                            ? theme.primary
                            : theme.textMuted;
                      return (
                        <Text
                          key={i}
                          selectable
                          style={[styles.diffLine, { color, fontFamily: theme.monoFont }]}
                        >
                          {line}
                        </Text>
                      );
                    })
                  ) : (
                    <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                      Nur untracked Dateien vorhanden (siehe Liste oben).
                    </Text>
                  )}
                </View>
              </>
            ) : (
              <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.text, fontWeight: '600' }}>
                  {turnsWithSnapshots.length > 0 ? 'Keine Diffs in diesem Snapshot' : 'Sauberes Working Tree'}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  Sobald Gemini 4 Hydrogen Dateien ändert, erscheinen hier die Live-Diffs und Turn-Snapshots.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {activeTab === 'artifacts' && (
        <View style={styles.flexOne}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.artifactPicker, { borderBottomColor: theme.border }]}
            contentContainerStyle={{ paddingHorizontal: 12, gap: 6, alignItems: 'center' }}
          >
            {artifacts.flatMap((group) =>
              group.files.map((file) => {
                const active =
                  selectedArtifact?.conversationId === group.conversationId &&
                  selectedArtifact?.name === file.name;
                return (
                  <Pressable
                    key={`${group.conversationId}-${file.name}`}
                    onPress={() => onSelectArtifact(group.conversationId, file.name)}
                    style={[
                      styles.diffFileChip,
                      {
                        backgroundColor: active ? theme.primarySoft : theme.surface,
                        borderColor: active ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? theme.primary : theme.text, fontSize: 11, fontWeight: '600' }}>
                      {file.name}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
            {selectedArtifact?.content ? (
              <View style={[styles.mdContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                {renderMarkdownBlocks(selectedArtifact.content, theme)}
              </View>
            ) : (
              <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  Wähle oben ein Artifact (z. B. unser Design-Doc) zur Live-Vorschau inkl. Mermaid-Diagrammen.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {activeTab === 'graph' && <AgentGraphPane theme={theme} session={session} />}

      {activeTab === 'file' && (
        <ScrollView style={styles.scrollBody} contentContainerStyle={styles.scrollContent}>
          {selectedFileData ? (
            <View style={[styles.fileCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <View style={[styles.fileHeader, { borderBottomColor: theme.border }]}>
                <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 12, fontFamily: theme.monoFont, flex: 1 }}>
                  {selectedFileData.path}
                </Text>
                {selectedFileData.ext === '.md' && (
                  <Pressable
                    onPress={() => setRenderFileAsMarkdown((v) => !v)}
                    style={[styles.openViewportBtn, { backgroundColor: theme.tealSoft }]}
                  >
                    <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '700' }}>
                      {renderFileAsMarkdown ? 'Quellcode' : 'Vorschau'}
                    </Text>
                  </Pressable>
                )}
                {(selectedFileData.ext === '.html' || selectedFileData.ext === '.svg') && (
                  <Pressable
                    onPress={() => {
                      setUrlDraft(selectedFileData.path);
                      onChangePreviewTarget(selectedFileData.path);
                      onChangeTab('viewport');
                    }}
                    style={[styles.openViewportBtn, { backgroundColor: theme.primarySoft }]}
                  >
                    <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                      Im Viewport öffnen
                    </Text>
                  </Pressable>
                )}
              </View>

              {selectedFileData.ext === '.mmd' ? (
                <View style={{ padding: 12 }}>
                  <MermaidDiagram code={selectedFileData.content} theme={theme} />
                </View>
              ) : selectedFileData.ext === '.md' && renderFileAsMarkdown ? (
                <View style={{ padding: 14 }}>
                  {renderMarkdownBlocks(selectedFileData.content, theme)}
                </View>
              ) : (
                <Text
                  selectable
                  style={[styles.fileCode, { color: theme.text, backgroundColor: theme.codeBg, fontFamily: theme.monoFont }]}
                >
                  {selectedFileData.content}
                </Text>
              )}
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                Klicke links unter „Dateien“ auf eine Datei, um ihren Inhalt (oder Markdown/Mermaid) zu inspizieren.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1.05, minWidth: 340, borderLeftWidth: 1 },
  flexOne: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  tabGroup: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  tabBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  tabLabel: { fontSize: 11, fontWeight: '700' },
  refreshBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  refreshText: { fontSize: 14, fontWeight: '700' },
  viewportToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderBottomWidth: 1,
  },
  urlInput: {
    flex: 1,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 11,
  },
  frameSwitch: { flexDirection: 'row', gap: 4 },
  frameBtn: { paddingHorizontal: 8, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  viewportStage: { flex: 1, padding: 12, alignItems: 'center', justifyContent: 'center' },
  iframeShell: {
    flex: 1,
    height: '100%',
    maxWidth: '100%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  nativeFallback: { padding: 20, borderRadius: 14, borderWidth: 1, gap: 6 },
  scrollBody: { flex: 1 },
  scrollContent: { padding: 12, gap: 10 },
  touchedCard: { padding: 10, borderRadius: 12, borderWidth: 1, gap: 6 },
  diffFilesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  diffFileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  diffBox: { padding: 12, borderRadius: 12, borderWidth: 1, gap: 2 },
  diffLine: { fontSize: 11, lineHeight: 16 },
  emptyCard: { padding: 18, borderRadius: 14, borderWidth: 1, gap: 4 },
  artifactPicker: { maxHeight: 48, borderBottomWidth: 1 },
  mdContainer: { padding: 16, borderRadius: 14, borderWidth: 1, gap: 4 },
  mdH1: { fontSize: 18, fontWeight: '800', marginVertical: 4 },
  mdH2: { fontSize: 15, fontWeight: '700', marginTop: 10, marginBottom: 2 },
  mdH3: { fontSize: 13, fontWeight: '700', marginTop: 6 },
  mdBullet: { fontSize: 13, lineHeight: 19, paddingLeft: 6 },
  mdParagraph: { fontSize: 13, lineHeight: 19 },
  mdCodeBox: { padding: 10, borderRadius: 10, borderWidth: 1, marginVertical: 6, gap: 4 },
  mdCodeLang: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  mdCodeText: { fontSize: 11, lineHeight: 16 },
  fileCard: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  fileHeader: {
    padding: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  openViewportBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  fileCode: { padding: 12, fontSize: 11, lineHeight: 16 },
});
