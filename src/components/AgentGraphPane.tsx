import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { StudioTheme } from '../theme';
import type { SessionDetail } from '../types';
import { MermaidDiagram } from './MermaidDiagram';

interface AgentGraphPaneProps {
  theme: StudioTheme;
  session: SessionDetail | null;
}

function buildSessionFlowchart(session: SessionDetail): string {
  const lines = ['flowchart LR'];
  const rootLabel = `${session.model} (${session.effort})`.replace(/["[\]]/g, '');
  lines.push(`  MAIN["${rootLabel}"]`);

  if (session.turns.length === 0) {
    lines.push('  IDLE["Bereit für Prompt"]');
    lines.push('  MAIN --> IDLE');
    return lines.join('\n');
  }

  session.turns.slice(-6).forEach((turn, idx) => {
    const tId = `T${idx + 1}`;
    const shortPrompt = turn.prompt.replace(/["[\]\n]/g, ' ').slice(0, 22);
    lines.push(`  ${tId}["Turn ${idx + 1}: ${shortPrompt}"]`);
    lines.push(`  MAIN --> ${tId}`);

    const tools = turn.steps.filter((s) => s.step_type === 'tool');
    tools.slice(0, 4).forEach((tool, tIdx) => {
      const toolId = `${tId}_TL${tIdx}`;
      const name = (tool.tool_name || tool.tool_info?.name || 'tool').replace(/["[\]]/g, '');
      lines.push(`  ${toolId}["${name}"]`);
      lines.push(`  ${tId} --> ${toolId}`);
    });

    const subs = turn.steps.flatMap((s) => s.subagent_info?.subagents ?? []);
    subs.forEach((sub, sIdx) => {
      const subId = `${tId}_SUB${sIdx}`;
      const label = (sub.role || sub.type_name || 'Subagent').replace(/["[\]]/g, '');
      lines.push(`  ${subId}["Subagent: ${label}"]`);
      lines.push(`  ${tId} -->|"delegiert"| ${subId}`);
    });
  });

  return lines.join('\n');
}

export function AgentGraphPane({ theme, session }: AgentGraphPaneProps) {
  const usage = session?.usage;
  const total = usage?.total_tokens || 0;
  const cached = usage?.cache_read_tokens || 0;
  const inputTotal = usage?.input_tokens || 0;
  const freshInput = Math.max(0, inputTotal - cached);
  const thinking = usage?.thinking_tokens || 0;
  const output = Math.max(0, (usage?.output_tokens || 0) - thinking);
  const sumParts = Math.max(1, cached + freshInput + thinking + output);
  const cacheRate = inputTotal > 0 ? Math.round((cached / inputTotal) * 100) : 0;

  const flowchartCode = useMemo(() => (session ? buildSessionFlowchart(session) : ''), [session]);

  const allSubagents = useMemo(() => {
    if (!session) return [];
    return session.turns.flatMap((turn, turnIdx) =>
      turn.steps.flatMap((step) =>
        (step.subagent_info?.subagents ?? []).map((sub, idx) => ({
          key: `${turn.id}-${step.step_index}-${idx}`,
          turnNumber: turnIdx + 1,
          role: sub.role || sub.type_name || 'Subagent',
          typeName: sub.type_name || 'agent',
          conversationId: sub.conversation_id || '',
        }))
      )
    );
  }, [session]);

  if (!session) {
    return (
      <View style={styles.emptyWrap}>
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }}>
            Live Execution & Subagent Graph
          </Text>
          <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
            Starte oder wähle eine Session aus, um Token-Telemetrie, Tool-Schritte und Subagenten
            live als Flussdiagramm zu visualisieren.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Kontext- & Token-Verteilung</Text>
          <View style={[styles.pill, { backgroundColor: theme.tealSoft }]}>
            <Text style={{ color: theme.teal, fontSize: 10, fontWeight: '700' }}>
              Cache-Hit: {cacheRate}%
            </Text>
          </View>
        </View>

        <View style={[styles.barTrack, { backgroundColor: theme.surfaceHigh }]}>
          {cached > 0 && (
            <View style={{ flex: cached / sumParts, backgroundColor: theme.teal, height: '100%' }} />
          )}
          {freshInput > 0 && (
            <View style={{ flex: freshInput / sumParts, backgroundColor: theme.primary, height: '100%' }} />
          )}
          {thinking > 0 && (
            <View style={{ flex: thinking / sumParts, backgroundColor: theme.amber, height: '100%' }} />
          )}
          {output > 0 && (
            <View style={{ flex: output / sumParts, backgroundColor: '#8E24AA', height: '100%' }} />
          )}
        </View>

        <View style={styles.legendRow}>
          <Text style={[styles.legendItem, { color: theme.teal }]}>● Cache: {cached}</Text>
          <Text style={[styles.legendItem, { color: theme.primary }]}>● Input: {freshInput}</Text>
          <Text style={[styles.legendItem, { color: theme.amber }]}>● Thinking: {thinking}</Text>
          <Text style={[styles.legendItem, { color: '#8E24AA' }]}>● Output: {output}</Text>
          <Text style={[styles.legendItem, { color: theme.textMuted }]}>Gesamt: {total}</Text>
        </View>
      </View>

      <MermaidDiagram code={flowchartCode} theme={theme} />

      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>
          Delegierte Subagenten ({allSubagents.length})
        </Text>
        {allSubagents.length === 0 ? (
          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
            In dieser Session wurden noch keine Subagenten gestartet.
          </Text>
        ) : (
          allSubagents.map((sub) => (
            <View
              key={sub.key}
              style={[styles.subRow, { backgroundColor: theme.surfaceLow, borderColor: theme.border }]}
            >
              <View style={[styles.pill, { backgroundColor: theme.primarySoft }]}>
                <Text style={{ color: theme.primary, fontSize: 10, fontWeight: '700' }}>
                  Turn #{sub.turnNumber}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>{sub.role}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 10, fontFamily: theme.monoFont }}>
                  {sub.typeName} {sub.conversationId ? `• ${sub.conversationId.slice(0, 8)}` : ''}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyWrap: { padding: 14 },
  scroll: { flex: 1 },
  content: { padding: 12, gap: 10 },
  card: { padding: 14, borderRadius: 14, borderWidth: 1, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 13, fontWeight: '700' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  barTrack: { height: 10, borderRadius: 999, flexDirection: 'row', overflow: 'hidden' },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  legendItem: { fontSize: 11, fontWeight: '600' },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
});
