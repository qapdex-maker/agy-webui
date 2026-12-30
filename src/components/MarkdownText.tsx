import React, { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { StudioTheme } from '../theme';
import { copyTextSafely, GlassDiv } from './glass';
import { MermaidDiagram } from './MermaidDiagram';

interface MarkdownTextProps {
  text: string;
  theme: StudioTheme;
  lang?: UiLang;
}

type Block =
  | { type: 'code'; lang: string; content: string }
  | { type: 'heading'; level: number; content: string }
  | { type: 'blockquote'; content: string }
  | { type: 'hr' }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'paragraph'; content: string };

function isTableSeparator(line: string): boolean {
  return /^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block (supports unclosed fences while streaming)
    const fenceMatch = trimmed.match(/^```([\w.+-]*)/);
    if (fenceMatch) {
      const lang = (fenceMatch[1] || '').toLowerCase();
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, content: buf.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, content: headingMatch[2] });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', content: quoteLines.join('\n') });
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Paragraph (stop at next block start)
    const para: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        cur.startsWith('```') ||
        /^#{1,4}\s+/.test(cur) ||
        cur.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        (lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      para.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', content: para.join('\n') });
  }

  return blocks;
}

function safeOpenUrl(rawUrl: string) {
  if (!/^(https?:\/\/|mailto:)/i.test(rawUrl)) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(rawUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  Linking.openURL(rawUrl).catch(() => {});
}

function renderInline(content: string, theme: StudioTheme, keyPrefix: string): React.ReactNode[] {
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = content.split(tokenRe);
  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <Text
          key={key}
          style={{
            fontFamily: theme.monoFont,
            fontSize: 12.5,
            backgroundColor: theme.isDark ? 'rgba(138, 180, 248, 0.14)' : 'rgba(26, 115, 232, 0.1)',
            color: theme.primary,
          }}
        >
          {` ${part.slice(1, -1)} `}
        </Text>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <Text key={key} style={{ fontWeight: '700', color: theme.text }}>
          {part.slice(2, -2)}
        </Text>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <Text key={key} style={{ fontStyle: 'italic', color: theme.text }}>
          {part.slice(1, -1)}
        </Text>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const isAllowed = /^(https?:\/\/|mailto:)/i.test(href);
      return (
        <Text
          key={key}
          onPress={isAllowed ? () => safeOpenUrl(href) : undefined}
          style={{
            color: isAllowed ? theme.primary : theme.textMuted,
            textDecorationLine: isAllowed ? 'underline' : 'none',
            fontWeight: '600',
          }}
        >
          {label}
        </Text>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

function CodeBlock({
  lang,
  uiLang,
  content,
  theme,
}: {
  lang: string;
  uiLang: UiLang;
  content: string;
  theme: StudioTheme;
}) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'unavailable' | 'failed'>('idle');
  const isWeb = Platform.OS === 'web';
  const themeKey = theme.isDark ? 'dark' : 'light';
  const t = UI_STRINGS[uiLang];

  const handleCopy = async () => {
    const result = await copyTextSafely(content);
    setCopyState(result);
    setTimeout(() => setCopyState('idle'), 1600);
  };

  if (lang === 'mermaid' && content.trim()) {
    return (
      <View style={styles.mermaidWrap}>
        <MermaidDiagram code={content} theme={theme} />
      </View>
    );
  }

  const copyLabel =
    copyState === 'copied'
      ? t.copied
      : copyState === 'unavailable'
        ? t.noClipboard
        : copyState === 'failed'
          ? t.copyError
          : t.copy;

  return (
    <GlassDiv
      className="agy-glass-code"
      data={{ theme: themeKey }}
      style={!isWeb ? [styles.nativeCodeBox, { backgroundColor: '#0F172A' }] : undefined}
    >
      <View style={styles.codeHeader}>
        <View style={styles.langPill}>
          <Text style={styles.langPillText}>{(lang || 'code').toUpperCase()}</Text>
        </View>
        <GlassDiv className="agy-glass-chip">
          <Pressable
            onPress={handleCopy}
            style={[
              styles.copyBtn,
              copyState === 'copied'
                ? { backgroundColor: 'rgba(38, 198, 218, 0.24)', borderColor: 'rgba(77, 208, 225, 0.55)' }
                : null,
            ]}
          >
            <Text style={styles.copyBtnText}>{copyLabel}</Text>
          </Pressable>
        </GlassDiv>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.codeScroll}>
        <Text selectable style={[styles.codeText, { fontFamily: theme.monoFont }]}>
          {content}
        </Text>
      </ScrollView>
    </GlassDiv>
  );
}

export function MarkdownText({ text, theme, lang = 'de' }: MarkdownTextProps) {
  const blocks = useMemo(() => parseBlocks(text), [text]);

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        const key = `md-${idx}`;
        switch (block.type) {
          case 'code':
            return <CodeBlock key={key} lang={block.lang} uiLang={lang} content={block.content} theme={theme} />;

          case 'heading': {
            const fontSize = block.level === 1 ? 18 : block.level === 2 ? 16 : block.level === 3 ? 14.5 : 13.5;
            return (
              <Text
                key={key}
                selectable
                style={[
                  styles.heading,
                  {
                    fontSize,
                    color: theme.text,
                    borderBottomColor: block.level <= 2 ? theme.border : 'transparent',
                    borderBottomWidth: block.level <= 2 ? 1 : 0,
                    paddingBottom: block.level <= 2 ? 4 : 0,
                  },
                ]}
              >
                {renderInline(block.content, theme, key)}
              </Text>
            );
          }

          case 'blockquote':
            return (
              <View
                key={key}
                style={[
                  styles.blockquote,
                  {
                    borderLeftColor: theme.primary,
                    backgroundColor: theme.isDark
                      ? 'rgba(138, 180, 248, 0.08)'
                      : 'rgba(26, 115, 232, 0.06)',
                  },
                ]}
              >
                <Text selectable style={[styles.body, { color: theme.textMuted }]}>
                  {renderInline(block.content, theme, key)}
                </Text>
              </View>
            );

          case 'hr':
            return <View key={key} style={[styles.hr, { backgroundColor: theme.border }]} />;

          case 'ul':
            return (
              <View key={key} style={styles.list}>
                {block.items.map((item, j) => (
                  <View key={`${key}-li-${j}`} style={styles.listRow}>
                    <Text style={[styles.bullet, { color: theme.primary }]}>•</Text>
                    <Text selectable style={[styles.listText, { color: theme.text }]}>
                      {renderInline(item, theme, `${key}-li-${j}`)}
                    </Text>
                  </View>
                ))}
              </View>
            );

          case 'ol':
            return (
              <View key={key} style={styles.list}>
                {block.items.map((item, j) => (
                  <View key={`${key}-ol-${j}`} style={styles.listRow}>
                    <Text style={[styles.olNum, { color: theme.primary }]}>{`${j + 1}.`}</Text>
                    <Text selectable style={[styles.listText, { color: theme.text }]}>
                      {renderInline(item, theme, `${key}-ol-${j}`)}
                    </Text>
                  </View>
                ))}
              </View>
            );

          case 'table':
            return (
              <ScrollView key={key} horizontal showsHorizontalScrollIndicator={false}>
                <View style={[styles.table, { borderColor: theme.border }]}>
                  <View
                    style={[
                      styles.tableRow,
                      {
                        backgroundColor: theme.isDark
                          ? 'rgba(255, 255, 255, 0.05)'
                          : 'rgba(26, 115, 232, 0.06)',
                        borderBottomColor: theme.border,
                        borderBottomWidth: 1,
                      },
                    ]}
                  >
                    {block.headers.map((h, hi) => (
                      <Text
                        key={`${key}-h-${hi}`}
                        selectable
                        style={[styles.tableHeaderCell, { color: theme.text }]}
                      >
                        {h}
                      </Text>
                    ))}
                  </View>
                  {block.rows.map((row, ri) => (
                    <View
                      key={`${key}-r-${ri}`}
                      style={[
                        styles.tableRow,
                        ri < block.rows.length - 1
                          ? { borderBottomColor: theme.border, borderBottomWidth: 1 }
                          : null,
                      ]}
                    >
                      {block.headers.map((_, ci) => (
                        <Text
                          key={`${key}-r-${ri}-c-${ci}`}
                          selectable
                          style={[styles.tableCell, { color: theme.text }]}
                        >
                          {renderInline(row[ci] ?? '', theme, `${key}-r-${ri}-c-${ci}`)}
                        </Text>
                      ))}
                    </View>
                  ))}
                </View>
              </ScrollView>
            );

          case 'paragraph':
          default:
            return (
              <Text key={key} selectable style={[styles.body, { color: theme.text }]}>
                {renderInline(block.content, theme, key)}
              </Text>
            );
        }
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  heading: { fontWeight: '800', letterSpacing: -0.2, marginTop: 4 },
  body: { fontSize: 14, lineHeight: 21.5 },
  blockquote: {
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
  },
  hr: { height: 1, marginVertical: 4, opacity: 0.7 },
  list: { gap: 4, paddingLeft: 4 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bullet: { fontSize: 14, lineHeight: 21, fontWeight: '800' },
  olNum: { fontSize: 13, lineHeight: 21, fontWeight: '700', minWidth: 18 },
  listText: { flex: 1, fontSize: 14, lineHeight: 21 },
  nativeCodeBox: { borderRadius: 14, overflow: 'hidden' },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
  },
  langPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(138, 180, 248, 0.14)',
  },
  langPillText: { fontSize: 10, fontWeight: '800', color: '#8AB4F8', letterSpacing: 0.6 },
  copyBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  copyBtnText: { fontSize: 10.5, fontWeight: '700', color: '#E2E8F0' },
  codeScroll: { paddingHorizontal: 12, paddingVertical: 10 },
  codeText: { fontSize: 12.2, lineHeight: 18.5, color: '#E2E8F0' },
  mermaidWrap: { marginVertical: 2 },
  table: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  tableRow: { flexDirection: 'row' },
  tableHeaderCell: { minWidth: 110, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12, fontWeight: '800' },
  tableCell: { minWidth: 110, paddingHorizontal: 10, paddingVertical: 7, fontSize: 12.5, lineHeight: 18 },
});
