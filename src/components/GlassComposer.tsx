import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { StudioTheme } from '../theme';
import type { FileSearchMatch, SlashCommandInfo } from '../types';

export interface GlassComposerProps {
  theme: StudioTheme;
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

const STYLE_ELEMENT_ID = 'agy-glass-composer-styles';

const GLASS_CSS = `
@property --agy-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

@keyframes agyGlassSpin {
  0% { --agy-angle: 0deg; background-position: 0% 50%; }
  50% { --agy-angle: 180deg; background-position: 100% 50%; }
  100% { --agy-angle: 360deg; background-position: 0% 50%; }
}

@keyframes agyAuraFloat {
  0%, 100% { transform: translate3d(-6%, 0, 0) scale(1); opacity: 0.55; }
  50% { transform: translate3d(6%, -4%, 0) scale(1.06); opacity: 0.85; }
}

@keyframes agyDotPulse {
  0%, 100% { transform: scale(1); opacity: 0.85; }
  50% { transform: scale(1.35); opacity: 1; }
}

@keyframes agyTopSheen {
  0% { transform: translateX(-120%); opacity: 0; }
  25% { opacity: 0.9; }
  75% { opacity: 0.9; }
  100% { transform: translateX(220%); opacity: 0; }
}

@keyframes agyPopoverIn {
  from { opacity: 0; transform: translateY(8px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.agy-glass-dock {
  position: relative;
  pointer-events: none;
}

.agy-glass-dock > * {
  pointer-events: auto;
}

.agy-glass-aura {
  position: absolute;
  inset: -14px 12px -8px 12px;
  border-radius: 32px;
  filter: blur(26px);
  pointer-events: none;
  z-index: 0;
  animation: agyAuraFloat 9s ease-in-out infinite;
  transition: opacity 280ms ease, filter 280ms ease;
}

.agy-glass-shell {
  position: relative;
  z-index: 1;
  border-radius: 22px;
  padding: 1.5px;
  background-image: conic-gradient(
    from var(--agy-angle),
    rgba(26, 115, 232, 0.35),
    rgba(0, 188, 212, 0.25),
    rgba(255, 255, 255, 0.22),
    rgba(0, 121, 107, 0.28),
    rgba(26, 115, 232, 0.35)
  );
  background-size: 200% 200%;
  animation: agyGlassSpin 14s linear infinite;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease, filter 260ms ease;
}

.agy-glass-shell[data-theme="dark"] {
  box-shadow:
    0 14px 36px rgba(0, 0, 0, 0.45),
    0 2px 12px rgba(26, 115, 232, 0.14);
}

.agy-glass-shell[data-theme="light"] {
  box-shadow:
    0 12px 32px rgba(26, 115, 232, 0.12),
    0 2px 10px rgba(15, 23, 42, 0.06);
}

.agy-glass-shell[data-state="focused"] {
  transform: translateY(-1.5px);
  background-image: conic-gradient(
    from var(--agy-angle),
    #4285f4,
    #26c6da,
    rgba(255, 255, 255, 0.72),
    #00897b,
    #7b61ff,
    #4285f4
  );
  animation-duration: 7.5s;
}

.agy-glass-shell[data-theme="dark"][data-state="focused"] {
  box-shadow:
    0 18px 44px rgba(0, 0, 0, 0.55),
    0 0 28px rgba(66, 133, 244, 0.28),
    0 0 12px rgba(38, 198, 218, 0.2);
}

.agy-glass-shell[data-theme="light"][data-state="focused"] {
  box-shadow:
    0 16px 38px rgba(26, 115, 232, 0.2),
    0 0 22px rgba(0, 188, 212, 0.16);
}

.agy-glass-shell[data-state="running"] {
  transform: translateY(-1.5px);
  background-image: conic-gradient(
    from var(--agy-angle),
    #4285f4,
    #00e5ff,
    #ffd54f,
    #26a69a,
    #7c4dff,
    #4285f4
  );
  animation-duration: 2.8s;
}

.agy-glass-shell[data-theme="dark"][data-state="running"] {
  box-shadow:
    0 18px 46px rgba(0, 0, 0, 0.58),
    0 0 32px rgba(0, 229, 255, 0.26),
    0 0 14px rgba(253, 214, 99, 0.18);
}

.agy-glass-shell[data-theme="light"][data-state="running"] {
  box-shadow:
    0 16px 40px rgba(26, 115, 232, 0.22),
    0 0 24px rgba(0, 188, 212, 0.2);
}

.agy-glass-inner {
  position: relative;
  border-radius: 20.5px;
  overflow: hidden;
  backdrop-filter: blur(22px) saturate(185%);
  -webkit-backdrop-filter: blur(22px) saturate(185%);
  transition: background-color 220ms ease, border-color 220ms ease;
}

.agy-glass-inner[data-theme="dark"] {
  background: linear-gradient(
    165deg,
    rgba(28, 36, 48, 0.72) 0%,
    rgba(16, 21, 29, 0.64) 100%
  );
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}

.agy-glass-inner[data-theme="light"] {
  background: linear-gradient(
    165deg,
    rgba(255, 255, 255, 0.8) 0%,
    rgba(241, 246, 253, 0.68) 100%
  );
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95);
}

.agy-glass-sheen {
  position: absolute;
  top: 0;
  left: 0;
  width: 45%;
  height: 2px;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.85), transparent);
  animation: agyTopSheen 2.1s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}

.agy-glass-popover {
  backdrop-filter: blur(24px) saturate(185%);
  -webkit-backdrop-filter: blur(24px) saturate(185%);
  animation: agyPopoverIn 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.agy-glass-chip {
  transition: transform 140ms ease, background-color 160ms ease, border-color 160ms ease;
}

.agy-glass-chip:hover {
  transform: translateY(-1px);
}

.agy-glass-send {
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, opacity 160ms ease;
}

.agy-glass-send:hover:not([aria-disabled="true"]) {
  transform: translateY(-1px) scale(1.02);
}

.agy-glass-send:active:not([aria-disabled="true"]) {
  transform: scale(0.97);
}

.agy-glass-dot[data-pulse="true"] {
  animation: agyDotPulse 1.4s ease-in-out infinite;
}

.agy-glass-input textarea,
.agy-glass-input {
  outline: none !important;
  outline-style: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .agy-glass-shell,
  .agy-glass-aura,
  .agy-glass-sheen,
  .agy-glass-popover,
  .agy-glass-dot {
    animation: none !important;
    transition: none !important;
  }
}
`;

function useGlassStyles() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById(STYLE_ELEMENT_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ELEMENT_ID;
    style.textContent = GLASS_CSS;
    document.head.appendChild(style);
  }, []);
}

function GlassDiv({
  className,
  style,
  data,
  children,
}: {
  className: string;
  style?: any;
  data?: Record<string, string>;
  children?: React.ReactNode;
}) {
  if (Platform.OS === 'web') {
    const domProps: Record<string, unknown> = { className, style };
    if (data) {
      for (const [k, v] of Object.entries(data)) {
        domProps[`data-${k}`] = v;
      }
    }
    return React.createElement('div', domProps, children);
  }
  return <View style={style}>{children}</View>;
}

export function GlassComposer({
  theme,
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
  useGlassStyles();
  const [focused, setFocused] = useState(false);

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
            {activeTrigger.type === 'slash' ? 'SLASH COMMANDS (/)' : 'DATEIEN & ORDNER (@)'}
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
                      / Commands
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
                      @ Datei
                    </Text>
                  </Pressable>
                </GlassDiv>
              </View>

              <Text style={[styles.hintText, { color: theme.textMuted }]}>
                {focused ? 'Enter ↵ • Shift+Enter Umbruch' : modelLabel}
              </Text>
            </View>

            <GlassDiv className="agy-glass-input" style={isWeb ? { width: '100%' } : undefined}>
              <TextInput
                value={draft}
                onChangeText={onChangeDraft}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                multiline
                placeholder={`Schreib an ${modelLabel} (/ für Commands, @ für Dateien)…`}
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
                    ? 'Streaming aktiv…'
                    : tokenTotal
                      ? `${tokenTotal.toLocaleString('de-DE')} Tokens`
                      : 'NDJSON-Pipe bereit'}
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
                        ■ Stopp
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
                      {sending ? 'Läuft…' : 'Senden ↑'}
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
