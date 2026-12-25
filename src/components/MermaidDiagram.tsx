import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StudioTheme } from '../theme';

interface MermaidDiagramProps {
  code: string;
  theme: StudioTheme;
}

function buildMermaidSrcDoc(code: string, isDark: boolean): string {
  const safeCodeLiteral = JSON.stringify(code).replace(/</g, '\\u003c');
  const bg = isDark ? '#0B0E14' : '#F8FAFD';
  const cardBg = isDark ? '#161B22' : '#FFFFFF';
  const border = isDark ? '#2B3340' : '#D2DCEB';
  const text = isDark ? '#E6EDF3' : '#1F1F1F';
  const primary = isDark ? '#8AB4F8' : '#1A73E8';
  const edgeColor = isDark ? '#6E7B91' : '#5F6368';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 12px;
      background: ${bg};
      color: ${text};
      font-family: 'Google Sans', 'Inter', system-ui, sans-serif;
      display: flex;
      justify-content: center;
      overflow: auto;
    }
    #stage svg { max-width: 100%; height: auto; }
    .badge {
      position: fixed;
      right: 8px;
      bottom: 6px;
      font-size: 10px;
      opacity: 0.65;
      background: ${cardBg};
      border: 1px solid ${border};
      border-radius: 999px;
      padding: 2px 8px;
    }
  </style>
</head>
<body>
  <div id="stage"></div>
  <div class="badge" id="mode">Rendering…</div>
  <script type="module">
    const source = ${safeCodeLiteral};
    const stage = document.getElementById('stage');
    const badge = document.getElementById('mode');

    function escapeXml(str) {
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderFallbackFlowchart(src) {
      const lines = src.split('\\n').map(l => l.trim()).filter(l => l && !l.startsWith('%%'));
      const header = lines[0] || '';
      const isLR = /\\bLR\\b|\\bRL\\b/.test(header);
      const nodes = new Map();
      const edges = [];

      function upsertNode(raw) {
        const cleaned = raw.trim();
        const m = cleaned.match(/^([A-Za-z0-9_.-]+)(?:\\[\\"?([^\\]"]+)\\"?\\]|\\(([^)]+)\\))?/);
        const id = m ? m[1] : cleaned;
        const label = (m && (m[2] || m[3])) || id;
        if (!nodes.has(id)) nodes.set(id, { id, label });
        return id;
      }

      for (const line of lines.slice(1)) {
        const edgeMatch = line.match(/^(.+?)\\s*(?:-->|-.->|==>|---)\\s*(?:\\|"?([^"|]+)"?\\|\\s*)?(.+)$/);
        if (edgeMatch) {
          const from = upsertNode(edgeMatch[1]);
          const to = upsertNode(edgeMatch[3]);
          edges.push({ from, to, label: edgeMatch[2] || '' });
        }
      }

      if (nodes.size === 0) {
        stage.innerHTML = '<pre style="font-size:11px;white-space:pre-wrap;">' + escapeXml(src) + '</pre>';
        badge.textContent = 'Source Fallback';
        return;
      }

      const depthMap = new Map();
      for (const id of nodes.keys()) depthMap.set(id, 0);
      for (let pass = 0; pass < nodes.size; pass++) {
        for (const e of edges) {
          const nextDepth = (depthMap.get(e.from) || 0) + 1;
          if (nextDepth > (depthMap.get(e.to) || 0)) depthMap.set(e.to, nextDepth);
        }
      }

      const layers = new Map();
      for (const [id, d] of depthMap.entries()) {
        if (!layers.has(d)) layers.set(d, []);
        layers.get(d).push(nodes.get(id));
      }

      const boxW = 156, boxH = 44, gapMain = 64, gapCross = 24, pad = 20;
      const pos = new Map();
      let maxW = 320, maxH = 180;

      for (const [layerIdx, items] of layers.entries()) {
        items.forEach((node, idx) => {
          const x = isLR ? pad + layerIdx * (boxW + gapMain) : pad + idx * (boxW + gapCross);
          const y = isLR ? pad + idx * (boxH + gapCross) : pad + layerIdx * (boxH + gapMain);
          pos.set(node.id, { x, y, w: boxW, h: boxH, label: node.label });
          maxW = Math.max(maxW, x + boxW + pad);
          maxH = Math.max(maxH, y + boxH + pad);
        });
      }

      let svg = '<svg viewBox="0 0 ' + maxW + ' ' + maxH + '" width="' + maxW + '" height="' + maxH + '" xmlns="http://www.w3.org/2000/svg">';
      svg += '<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="${edgeColor}"/></marker></defs>';

      for (const e of edges) {
        const a = pos.get(e.from), b = pos.get(e.to);
        if (!a || !b) continue;
        const x1 = isLR ? a.x + a.w : a.x + a.w / 2;
        const y1 = isLR ? a.y + a.h / 2 : a.y + a.h;
        const x2 = isLR ? b.x : b.x + b.w / 2;
        const y2 = isLR ? b.y + b.h / 2 : b.y;
        const cx1 = isLR ? (x1 + x2) / 2 : x1;
        const cy1 = isLR ? y1 : (y1 + y2) / 2;
        const cx2 = isLR ? (x1 + x2) / 2 : x2;
        const cy2 = isLR ? y2 : (y1 + y2) / 2;
        svg += '<path d="M ' + x1 + ' ' + y1 + ' C ' + cx1 + ' ' + cy1 + ', ' + cx2 + ' ' + cy2 + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="${edgeColor}" stroke-width="1.6" marker-end="url(#arr)"/>';
        if (e.label) {
          svg += '<text x="' + ((x1 + x2) / 2) + '" y="' + ((y1 + y2) / 2 - 4) + '" text-anchor="middle" font-size="10" fill="${primary}">' + escapeXml(e.label) + '</text>';
        }
      }

      for (const n of pos.values()) {
        const short = n.label.length > 22 ? n.label.slice(0, 21) + '…' : n.label;
        svg += '<rect x="' + n.x + '" y="' + n.y + '" width="' + n.w + '" height="' + n.h + '" rx="10" fill="${cardBg}" stroke="${primary}" stroke-width="1.5"/>';
        svg += '<text x="' + (n.x + n.w / 2) + '" y="' + (n.y + 26) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="${text}">' + escapeXml(short) + '</text>';
      }
      svg += '</svg>';
      stage.innerHTML = svg;
      badge.textContent = 'Offline SVG';
    }

    async function run() {
      try {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500));
        const mod = await Promise.race([
          import('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs'),
          timeout,
        ]);
        const mermaid = mod.default;
        mermaid.initialize({ startOnLoad: false, theme: ${isDark ? "'dark'" : "'default'"} });
        const { svg } = await mermaid.render('m_' + Date.now(), source);
        stage.innerHTML = svg;
        badge.textContent = 'Mermaid Live';
      } catch {
        renderFallbackFlowchart(source);
      }
    }
    run();
  </script>
</body>
</html>`;
}

export function MermaidDiagram({ code, theme }: MermaidDiagramProps) {
  const [showSource, setShowSource] = useState(false);
  const [height, setHeight] = useState(260);

  const srcDoc = useMemo(() => buildMermaidSrcDoc(code, theme.isDark), [code, theme.isDark]);

  return (
    <View style={[styles.wrap, { backgroundColor: theme.codeBg, borderColor: theme.primary }]}>
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.primary }]}>MERMAID DIAGRAMM</Text>
        <View style={styles.actions}>
          {!showSource && Platform.OS === 'web' && (
            <Pressable
              onPress={() => setHeight((h) => (h === 260 ? 400 : 260))}
              style={[styles.btn, { backgroundColor: theme.surface }]}
            >
              <Text style={{ color: theme.textMuted, fontSize: 10, fontWeight: '700' }}>
                {height === 260 ? 'Größer' : 'Kompakt'}
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setShowSource((v) => !v)}
            style={[styles.btn, { backgroundColor: theme.surface }]}
          >
            <Text style={{ color: theme.primary, fontSize: 10, fontWeight: '700' }}>
              {showSource ? 'Diagramm' : 'Quellcode'}
            </Text>
          </Pressable>
        </View>
      </View>

      {showSource || Platform.OS !== 'web' ? (
        <Text selectable style={[styles.code, { color: theme.text, fontFamily: theme.monoFont }]}>
          {code}
        </Text>
      ) : (
        <View style={{ height, width: '100%' }}>
          {React.createElement('iframe', {
            srcDoc,
            sandbox: 'allow-scripts',
            title: 'Mermaid Diagram',
            style: { width: '100%', height: '100%', border: 'none' },
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginVertical: 6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  title: { fontSize: 10, fontWeight: '800', letterSpacing: 0.7 },
  actions: { flexDirection: 'row', gap: 6 },
  btn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  code: { padding: 10, fontSize: 11, lineHeight: 16 },
});
