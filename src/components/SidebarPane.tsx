import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { StudioTheme } from '../theme';
import type { ConversationSummary, FileNode, HealthInfo, SessionDetail } from '../types';

interface SidebarPaneProps {
  theme: StudioTheme;
  lang: UiLang;
  health: HealthInfo | null;
  sessions: SessionDetail[];
  activeSessionId: string | null;
  conversations: ConversationSummary[];
  conversationQuery: string;
  onChangeConversationQuery: (q: string) => void;
  onResumeConversation: (conv: ConversationSummary) => void;
  onTogglePinConversation: (conv: ConversationSummary) => void;
  fileTree: FileNode[];
  selectedFile: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onSelectFile: (path: string) => void;
}

type SidebarTab = 'history' | 'files';

function formatRelativeTime(iso: string, lang: UiLang): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const t = UI_STRINGS[lang];
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return t.justNow;
  if (diffMin < 60) return t.agoMin(diffMin);
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return t.agoHour(diffH);
  return t.agoDay(Math.floor(diffH / 24));
}

function FileTreeItem({
  node,
  depth,
  theme,
  selectedFile,
  onSelectFile,
}: {
  node: FileNode;
  depth: number;
  theme: StudioTheme;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth === 0 && (node.name === 'webui' || node.name === 'src'));
  const isSelected = selectedFile === node.path;

  if (node.type === 'dir') {
    return (
      <View>
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          style={[styles.treeRow, { paddingLeft: 10 + depth * 12 }]}
        >
          <Text style={[styles.treeIcon, { color: theme.textMuted }]}>{expanded ? '▾' : '▸'}</Text>
          <Text numberOfLines={1} style={[styles.treeLabel, { color: theme.text }]}>
            {node.name}
          </Text>
        </Pressable>
        {expanded &&
          node.children?.map((child) => (
            <FileTreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              theme={theme}
              selectedFile={selectedFile}
              onSelectFile={onSelectFile}
            />
          ))}
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onSelectFile(node.path)}
      style={[
        styles.treeRow,
        {
          paddingLeft: 22 + depth * 12,
          backgroundColor: isSelected ? theme.primarySoft : 'transparent',
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.treeLabel,
          { color: isSelected ? theme.primary : theme.textMuted, fontWeight: isSelected ? '600' : '400' },
        ]}
      >
        {node.name}
      </Text>
    </Pressable>
  );
}

export function SidebarPane({
  theme,
  lang,
  health,
  sessions,
  activeSessionId,
  conversations,
  conversationQuery,
  onChangeConversationQuery,
  onResumeConversation,
  onTogglePinConversation,
  fileTree,
  selectedFile,
  onSelectSession,
  onNewSession,
  onSelectFile,
}: SidebarPaneProps) {
  const [tab, setTab] = useState<SidebarTab>('history');
  const t = UI_STRINGS[lang];

  return (
    <View style={[styles.container, { backgroundColor: theme.surfaceLow, borderRightColor: theme.border }]}>
      <View style={[styles.sectionHeader, { borderBottomColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.textMuted }]}>{t.missionControl}</Text>
        <Pressable
          onPress={onNewSession}
          style={[styles.newBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={[styles.newBtnText, { color: theme.onPrimary }]}>{t.newBtn}</Text>
        </Pressable>
      </View>

      <View style={[styles.repoCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text numberOfLines={1} style={[styles.repoName, { color: theme.text }]}>
          {health?.workspaceRoot.split('/').pop() || 'Workspace'}
        </Text>
        <View style={styles.badgeRow}>
          {health?.branch && (
            <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.badgeText, { color: theme.primary }]}>git:{health.branch}</Text>
            </View>
          )}
          <View style={[styles.badge, { backgroundColor: theme.tealSoft }]}>
            <Text style={[styles.badgeText, { color: theme.teal }]}>
              {health?.changedFiles ?? 0} {t.changes}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.tabSwitch}>
        {(['history', 'files'] as SidebarTab[]).map((item) => {
          const active = tab === item;
          return (
            <Pressable
              key={item}
              onPress={() => setTab(item)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? theme.primarySoft : theme.surface,
                  borderColor: active ? theme.primary : theme.border,
                },
              ]}
            >
              <Text style={[styles.tabText, { color: active ? theme.primary : theme.textMuted }]}>
                {item === 'history' ? `${t.historyTab} (${conversations.length})` : t.filesTab}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === 'history' ? (
        <ScrollView style={styles.treeScroll} showsVerticalScrollIndicator={false}>
          {sessions.length > 0 && (
            <View style={styles.groupBlock}>
              <Text style={[styles.subHeading, { color: theme.textMuted }]}>{t.activeSessions}</Text>
              <View style={styles.sessionList}>
                {sessions.map((s) => {
                  const active = s.id === activeSessionId;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => onSelectSession(s.id)}
                      style={[
                        styles.sessionItem,
                        {
                          backgroundColor: active ? theme.primarySoft : theme.surface,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <View style={styles.sessionTop}>
                        <Text numberOfLines={1} style={[styles.sessionName, { color: theme.text }]}>
                          {s.model} ({s.effort})
                        </Text>
                        <View
                          style={[
                            styles.statusDot,
                            {
                              backgroundColor:
                                s.status === 'running'
                                  ? theme.amber
                                  : s.status === 'ready'
                                    ? theme.teal
                                    : theme.textMuted,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.sessionMeta, { color: theme.textMuted }]}>
                        {s.turns?.length ?? 0} Turns • {s.status}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={[styles.subHeading, { color: theme.textMuted }]}>{t.savedConversations}</Text>
          <View style={styles.searchWrap}>
            <TextInput
              value={conversationQuery}
              onChangeText={onChangeConversationQuery}
              placeholder={t.searchHistoryPh}
              placeholderTextColor={theme.textMuted}
              style={[
                styles.searchInput,
                { color: theme.text, backgroundColor: theme.surface, borderColor: theme.border },
              ]}
            />
          </View>

          <View style={styles.sessionList}>
            {conversations.length === 0 ? (
              <Text style={[styles.emptyHint, { color: theme.textMuted }]}>
                {t.noMatches}
              </Text>
            ) : (
              conversations.map((conv) => {
                const isActiveResume = sessions.some(
                  (s) => s.id === activeSessionId && s.conversationId === conv.id
                );
                return (
                  <Pressable
                    key={conv.id}
                    onPress={() => onResumeConversation(conv)}
                    style={[
                      styles.sessionItem,
                      {
                        backgroundColor: isActiveResume ? theme.primarySoft : theme.surface,
                        borderColor: isActiveResume ? theme.primary : theme.border,
                      },
                    ]}
                  >
                    <View style={styles.sessionTop}>
                      <Text numberOfLines={1} style={[styles.sessionName, { color: theme.text }]}>
                        {conv.pinned ? '★ ' : ''}
                        {conv.title || conv.preview || conv.id.slice(0, 8)}
                      </Text>
                      {conv.canUpdateAnnotations && (
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onTogglePinConversation(conv);
                          }}
                        >
                          <Text style={{ fontSize: 11, color: conv.pinned ? theme.amber : theme.textMuted }}>
                            {conv.pinned ? 'Pin✓' : 'Pin'}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    <Text numberOfLines={1} style={[styles.sessionMeta, { color: theme.textMuted }]}>
                      {formatRelativeTime(conv.updatedAt, lang)}
                      {conv.stepCount ? ` • ${conv.stepCount} Steps` : ''}
                    </Text>
                  </Pressable>
                );
              })
            )}
          </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.treeScroll} showsVerticalScrollIndicator={false}>
          {fileTree.map((node) => (
            <FileTreeItem
              key={node.path}
              node={node}
              depth={0}
              theme={theme}
              selectedFile={selectedFile}
              onSelectFile={onSelectFile}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 274,
    borderRightWidth: 1,
    flexShrink: 0,
  },
  sectionHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  newBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  newBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  repoCard: {
    margin: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  repoName: {
    fontSize: 13,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tabSwitch: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
  },
  groupBlock: {
    marginBottom: 4,
  },
  subHeading: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    paddingHorizontal: 14,
    marginTop: 4,
    marginBottom: 6,
  },
  searchWrap: {
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: {
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
  },
  sessionList: {
    paddingHorizontal: 12,
    gap: 6,
    marginBottom: 10,
  },
  emptyHint: {
    fontSize: 12,
    paddingHorizontal: 4,
    lineHeight: 17,
  },
  sessionItem: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  sessionTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sessionName: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  sessionMeta: {
    fontSize: 11,
  },
  treeScroll: {
    flex: 1,
    paddingBottom: 16,
  },
  treeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingRight: 10,
    borderRadius: 8,
    marginHorizontal: 6,
  },
  treeIcon: {
    width: 14,
    fontSize: 11,
  },
  treeLabel: {
    fontSize: 12,
    flex: 1,
  },
});
