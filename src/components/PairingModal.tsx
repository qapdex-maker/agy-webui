import React, { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { bridgeApi } from '../api';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { StudioTheme } from '../theme';
import type { PairingInfo } from '../types';

interface PairingModalProps {
  visible: boolean;
  theme: StudioTheme;
  lang: UiLang;
  onClose: () => void;
}

export function PairingModal({ visible, theme, lang, onClose }: PairingModalProps) {
  const t = UI_STRINGS[lang];
  const [info, setInfo] = useState<PairingInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setCopied(false);
    bridgeApi
      .getPairing()
      .then((res) => {
        setInfo(res);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : t.pairingUnavailable);
      });
  }, [visible, t.pairingUnavailable]);

  const handleCopy = async (text: string) => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>{t.pairingTitle}</Text>
            <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: theme.surfaceHigh }]}>
              <Text style={{ color: theme.text, fontWeight: '700' }}>✕</Text>
            </Pressable>
          </View>

          {error ? (
            <Text style={{ color: theme.danger, fontSize: 12 }}>{error}</Text>
          ) : info ? (
            <View style={styles.body}>
              <View style={[styles.statusPill, { backgroundColor: info.lanEnabled ? theme.tealSoft : theme.amberSoft }]}>
                <Text style={{ color: info.lanEnabled ? theme.teal : theme.amber, fontSize: 11, fontWeight: '700' }}>
                  {info.lanEnabled
                    ? t.lanActive(info.lanIp ?? '0.0.0.0', info.port)
                    : t.localhostOnly}
                </Text>
              </View>

              {Platform.OS === 'web' && info.qrSvg ? (
                <View style={styles.qrFrame}>
                  {React.createElement('img', {
                    src: `data:image/svg+xml;utf8,${encodeURIComponent(info.qrSvg)}`,
                    alt: 'QR Pairing Code',
                    style: { width: 200, height: 200, display: 'block' },
                  })}
                </View>
              ) : null}

              <View style={[styles.urlBox, { backgroundColor: theme.surfaceLow, borderColor: theme.border }]}>
                <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '700' }}>
                  {t.targetUrlLabel}
                </Text>
                <Text selectable numberOfLines={2} style={{ color: theme.text, fontSize: 11, fontFamily: theme.monoFont }}>
                  {info.qrTarget}
                </Text>
              </View>

              <Pressable
                onPress={() => handleCopy(info.qrTarget)}
                style={[styles.copyBtn, { backgroundColor: theme.primary }]}
              >
                <Text style={{ color: theme.onPrimary, fontSize: 12, fontWeight: '700' }}>
                  {copied ? t.copied : t.copyUrl}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>{t.generatingQr}</Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 16, fontWeight: '800' },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12, alignItems: 'center' },
  statusPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, alignSelf: 'stretch' },
  qrFrame: {
    backgroundColor: '#ffffff',
    padding: 10,
    borderRadius: 16,
  },
  urlBox: {
    alignSelf: 'stretch',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  copyBtn: {
    alignSelf: 'stretch',
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
  },
});
