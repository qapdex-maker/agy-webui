import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { StudioTheme } from '../theme';
import type { FileSearchMatch, SlashCommandInfo } from '../types';
import { GlassDiv, useGlassStudioStyles } from './glass';

export interface GlassComposerProps {
  theme: StudioTheme;
  lang: UiLang;
  draft: string;
  onChangeDraft: (val: string) => void;
  onSubmit: () => void;
  onStopSession: () => void;
  onTriggerSlash: () => void;
  onTriggerFile: () => void;
  onApplySlash: (item: SlashCommandInfo) => void;
  onApplyFile: (item: FileSearchMatch) => void;
  onKeyPress: (e: any) => void;
  activeTrigger: { type: 'slash' | 'file'; query: string } | null;
  slashSuggestions: SlashCommandInfo[];
  fileMatches: FileSearchMatch[];
  menuIndex: number;
  localNotice: string | null;
  onDismissNotice: () => void;
  modelLabel: string;
  tokenTotal?: number;
  isRunning: boolean;
  sending: boolean;
}

export function GlassComposer({
  theme,
  lang,
  draft,
  onChangeDraft,
  onSubmit,
  onStopSession,
  onTriggerSlash,
  onTriggerFile,
  onApplySlash,
  onApplyFile,
  onKeyPress,
  activeTrigger,
  slashSuggestions,
  fileMatches,
  menuIndex,
  localNotice,
  onDismissNotice,
  modelLabel,
  tokenTotal,
  isRunning,
  sending,
}: GlassComposerProps) {
  useGlassStudioStyles();
  const [focused, setFocused] = useState(false);
  const t = UI_STRINGS[lang];

  const isWeb = Platform.OS === 'web';
  const isBusy = isRunning || sending;
  const visualState = isBusy ? 'running' : focused ? 'focused' : 'idle';
  const themeKey = theme.isDark ? 'dark' : 'light';
  const canSend = Boolean(draft.trim()) && !sending;
  const activeItemsCount =
    activeTrigger?.type === 'slash'
      ? slashSuggestions.length
      : activeTrigger?.type === 'file'
        ? fileMatches.length
        : 0;

  // Approximate dynamic height for comfortable multi-line growth on web
  const lineCount = Math.min(6, Math.max(1, draft.split('\n').length));
  const inputHeight = Math.max(46, lineCount * 22 + 12);

  const auraBackground = isBusy
    ? theme.isDark
      ? 'radial-gradient(circle at 22% 50%, rgba(0, 229, 255, 0.36), transparent 60%), radial-gradient(circle at 78% 50%, rgba(124, 77, 255, 0.3), transparent 58%)'
      : 'radial-gradient(circle at 22% 50%, rgba(0, 188, 212, 0.28), transparent 62%), radial-gradient(circle at 78% 50%, rgba(26, 115, 232, 0.24), transparent 58%)'
    : focused
      ? theme.isDark
        ? 'radial-gradient(circle at 28% 50%, rgba(66, 133, 244, 0.34), transparent 62%), radial-gradient(circle at 76% 50%, rgba(38, 198, 218, 0.24), transparent 58%)'
        : 'radial-gradient(circle at 28% 50%, rgba(26, 115, 232, 0.24), transparent 62%), radial-gradient(circle at 76% 50%, rgba(0, 150, 136, 0.18), transparent 58%)'
      : theme.isDark
        ? 'radial-gradient(circle at 50% 50%, rgba(66, 133, 244, 0.18), transparent 68%)'
        : 'radial-gradient(circle at 50% 50%, rgba(26, 115, 232, 0.13), transparent 68%)';

  return (
    <GlassDiv
      className="agy-glass-dock"
      style={{
        ...(isWeb
          ? {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              padding: '18px 14px 14px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              backgroundImage: theme.isDark
                ? 'linear-gradient(to top, rgba(14, 17, 23, 0.88) 0%, rgba(14, 17, 23, 0.56) 58%, rgba(14, 17, 23, 0) 100%)'
                : 'linear-gradient(to top, rgba(244, 247, 251, 0.92) 0%, rgba(244, 247, 251, 0.55) 58%, rgba(244, 247, 251, 0) 100%)',
            }
          : styles.dock),
      }}
    >
      {localNotice && (
        <GlassDiv
          className="agy-glass-popover"
          style={
            isWeb
              ? {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  padding: '7px 12px',
                  borderRadius: 12,
                  border: `1px solid ${theme.teal}`,
                  gap: 8,
                  backgroundColor: theme.isDark
                    ? 'rgba(19, 45, 43, 0.78)'
                    : 'rgba(224, 242, 241, 0.86)',
                }
              : [styles.noticeBar, { backgroundColor: theme.tealSoft, borderColor: theme.teal }]
          }
        >
          <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '600', flex: 1 }}>
            {localNotice}
          </Text>
          <Pressable onPress={onDismissNotice} hitSlop={6}>
            <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '700' }}>✕</Text>
          </Pressable>
        </GlassDiv>
      )}

      {activeTrigger && activeItemsCount > 0 && (
        <GlassDiv
          className="agy-glass-popover"
          style={
            isWeb
              ? {
                  borderRadius: 16,
                  border: `1px solid ${theme.isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(26, 115, 232, 0.18)'}`,
                  paddingTop: 6,
                  paddingBottom: 6,
                  maxHeight: 220,
                  overflow: 'hidden',
                  backgroundColor: theme.isDark
                    ? 'rgba(22, 28, 38, 0.82)'
                    : 'rgba(255, 255, 255, 0.86)',
                  boxShadow: theme.isDark
                    ? '0 14px 36px rgba(0, 0, 0, 0.45)'
                    : '0 12px 30px rgba(26, 115, 232, 0.14)',
                }
              : [styles.popover, { backgroundColor: theme.surface, borderColor: theme.border }]
          }
        >
          <Text style={[styles.popoverTitle, { color: theme.textMuted }]}>
            {activeTrigger.type === 'slash' ? t.slashTitle : t.filesTitle}
          </Text>
          <ScrollView style={styles.popoverScroll} keyboardShouldPersistTaps="handled">
            {activeTrigger.type === 'slash'
              ? slashSuggestions.map((item, idx) => {
                  const focusedItem = idx === menuIndex;
                  return (
                    <Pressable
                      key={item.command}
                      onPress={() => onApplySlash(item)}
                      style={[
                        styles.popoverItem,
                        {
                          backgroundColor: focusedItem
                            ? theme.isDark
                              ? 'rgba(138, 180, 248, 0.18)'
                              : 'rgba(26, 115, 232, 0.12)'
                            : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.popoverKey,
                          {
                            color: focusedItem ? theme.primary : theme.text,
                            fontFamily: theme.monoFont,
                          },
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
                  const focusedItem = idx === menuIndex;
                  return (
                    <Pressable
                      key={item.path}
                      onPress={() => onApplyFile(item)}
                      style={[
                        styles.popoverItem,
                        {
                          backgroundColor: focusedItem
                            ? theme.isDark
                              ? 'rgba(138, 180, 248, 0.18)'
                              : 'rgba(26, 115, 232, 0.12)'
                            : 'transparent',
                        },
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
                          {
                            color: focusedItem ? theme.primary : theme.text,
                            fontFamily: theme.monoFont,
                          },
                        ]}
                      >
                        {item.path}
                      </Text>
                    </Pressable>
                  );
                })}
          </ScrollView>
        </GlassDiv>
      )}

      <View style={styles.shellStage}>
        {isWeb && (
          <GlassDiv
            className="agy-glass-aura"
            style={{ backgroundImage: auraBackground }}
          />
        )}

        <GlassDiv
          className="agy-glass-shell"
          data={{ state: visualState, theme: themeKey }}
          style={!isWeb ? [styles.nativeShell, { borderColor: focused ? theme.primary : theme.border }] : undefined}
        >
          <GlassDiv
            className="agy-glass-inner"
            data={{ theme: themeKey }}
            style={
              isWeb
                ? {
                    display: 'flex',
                    flexDirection: 'column',
                    padding: '11px 14px 10px 14px',
                    gap: 8,
                  }
                : [styles.inner, { backgroundColor: theme.surfaceLow }]
            }
          >
            {isWeb && isBusy && <GlassDiv className="agy-glass-sheen" />}

            <View style={styles.topRow}>
              <View style={styles.quickTriggers}>
                <GlassDiv className="agy-glass-chip">
                  <Pressable
                    onPress={onTriggerSlash}
                    style={[
                      styles.miniTrigger,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(138, 180, 248, 0.14)'
                          : 'rgba(26, 115, 232, 0.08)',
                        borderColor: theme.isDark
                          ? 'rgba(138, 180, 248, 0.3)'
                          : 'rgba(26, 115, 232, 0.22)',
                      },
                    ]}
                  >
                    <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>
                      {t.cmdTrigger}
                    </Text>
                  </Pressable>
                </GlassDiv>
                <GlassDiv className="agy-glass-chip">
                  <Pressable
                    onPress={onTriggerFile}
                    style={[
                      styles.miniTrigger,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(128, 203, 196, 0.14)'
                          : 'rgba(0, 121, 107, 0.08)',
                        borderColor: theme.isDark
                          ? 'rgba(128, 203, 196, 0.3)'
                          : 'rgba(0, 121, 107, 0.22)',
                      },
                    ]}
                  >
                    <Text style={{ color: theme.teal, fontSize: 11, fontWeight: '700' }}>
                      {t.fileTrigger}
                    </Text>
                  </Pressable>
                </GlassDiv>
              </View>

              <Text style={[styles.hintText, { color: theme.textMuted }]}>
                {focused ? t.composerHintFocused : modelLabel}
              </Text>
            </View>

            <GlassDiv className="agy-glass-input" style={isWeb ? { width: '100%' } : undefined}>
              <TextInput
                value={draft}
                onChangeText={onChangeDraft}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                multiline
                placeholder={t.composerPh(modelLabel)}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    height: inputHeight,
                    width: '100%',
                  },
                ]}
                onKeyPress={onKeyPress}
              />
            </GlassDiv>

            <View style={styles.footer}>
              <View style={styles.statusRow}>
                <GlassDiv
                  className="agy-glass-dot"
                  data={{ pulse: isBusy ? 'true' : 'false' }}
                  style={
                    isWeb
                      ? {
                          width: 7,
                          height: 7,
                          borderRadius: 999,
                          flexShrink: 0,
                          backgroundColor: isBusy ? theme.amber : theme.teal,
                        }
                      : [styles.statusDot, { backgroundColor: isBusy ? theme.amber : theme.teal }]
                  }
                />
                <Text numberOfLines={1} style={[styles.tokenFoot, { color: theme.textMuted }]}>
                  {isBusy
                    ? t.streamingActive
                    : tokenTotal
                      ? `${tokenTotal.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US')} ${t.tokensSuffix}`
                      : t.pipeReady}
                </Text>
              </View>

              <View style={styles.actionBtns}>
                {isRunning && (
                  <GlassDiv className="agy-glass-send">
                    <Pressable
                      onPress={onStopSession}
                      style={[
                        styles.stopBtn,
                        {
                          backgroundColor: theme.isDark
                            ? 'rgba(242, 139, 130, 0.18)'
                            : 'rgba(197, 34, 31, 0.1)',
                          borderColor: theme.isDark
                            ? 'rgba(242, 139, 130, 0.42)'
                            : 'rgba(197, 34, 31, 0.28)',
                        },
                      ]}
                    >
                      <Text style={{ color: theme.danger, fontWeight: '700', fontSize: 12 }}>
                        {t.stopBtn}
                      </Text>
                    </Pressable>
                  </GlassDiv>
                )}

                <GlassDiv className="agy-glass-send">
                  <Pressable
                    onPress={onSubmit}
                    disabled={!canSend}
                    accessibilityState={{ disabled: !canSend }}
                    style={[
                      styles.sendBtn,
                      canSend
                        ? isWeb
                          ? ({
                              backgroundImage: theme.isDark
                                ? 'linear-gradient(135deg, #8ab4f8 0%, #4dd0e1 100%)'
                                : 'linear-gradient(135deg, #1a73e8 0%, #00897b 100%)',
                              boxShadow: theme.isDark
                                ? '0 4px 16px rgba(138, 180, 248, 0.35)'
                                : '0 4px 14px rgba(26, 115, 232, 0.32)',
                            } as any)
                          : { backgroundColor: theme.primary }
                        : {
                            backgroundColor: theme.isDark
                              ? 'rgba(255, 255, 255, 0.08)'
                              : 'rgba(15, 23, 42, 0.07)',
                          },
                    ]}
                  >
                    <Text
                      style={[
                        styles.sendBtnText,
                        { color: canSend ? theme.onPrimary : theme.textMuted },
                      ]}
                    >
                      {sending ? t.sendingBtn : t.sendBtn}
                    </Text>
                  </Pressable>
                </GlassDiv>
              </View>
            </View>
          </GlassDiv>
        </GlassDiv>
      </View>
    </GlassDiv>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 8,
  },
  shellStage: {
    position: 'relative',
  },
  nativeShell: {
    borderRadius: 22,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  inner: {
    borderRadius: 20.5,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 10,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickTriggers: {
    flexDirection: 'row',
    gap: 6,
  },
  miniTrigger: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  hintText: {
    fontSize: 10.5,
    fontWeight: '600',
    opacity: 0.85,
  },
  input: {
    minHeight: 46,
    maxHeight: 150,
    fontSize: 14,
    lineHeight: 21,
    textAlignVertical: 'top',
    paddingVertical: 2,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  tokenFoot: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stopBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  sendBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
  sendBtnText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.15,
  },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  popover: {
    borderRadius: 16,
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
  popoverScroll: {
    maxHeight: 185,
  },
  popoverItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  popoverKey: {
    fontSize: 12,
    fontWeight: '700',
    minWidth: 88,
  },
  popoverDesc: {
    fontSize: 12,
    flex: 1,
  },
  kindBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
});
