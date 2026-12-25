import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { resolveSafePath } from './security.mjs';

const DATA_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli');
const SUMMARIES_DB = path.join(DATA_DIR, 'conversation_summaries.db');
const BRAIN_DIR = path.join(DATA_DIR, 'brain');

function lsHeaders() {
  return {
    'Content-Type': 'application/json',
    'Connect-Protocol-Version': '1',
    'x-antigravity-csrf-token': process.env.ANTIGRAVITY_CSRF_TOKEN || '',
  };
}

function hasLanguageServer() {
  return Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN);
}

/**
 * Strips <USER_REQUEST> wrapper tags stored in transcript user steps.
 * @param {string} raw
 * @returns {string}
 */
function cleanUserPrompt(raw) {
  if (!raw) return '';
  const match = raw.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  return (match ? match[1] : raw).trim();
}

/**
 * Lists conversations from ConversationService when available, enriched with local SQLite summaries.
 * @param {{ query?: string, limit?: number }} [opts]
 */
export async function listAllConversations(opts = {}) {
  const query = (opts.query || '').trim().toLowerCase();
  const limit = Math.min(Math.max(Number(opts.limit) || 30, 1), 100);

  /** @type {Map<string, any>} */
  const merged = new Map();

  // 1. Try Language Server ConversationService first (for annotations: pinned, starred, title)
  let source = 'local-sqlite';
  if (hasLanguageServer()) {
    try {
      const resp = await fetch(
        `http://${process.env.ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/ListConversations`,
        {
          method: 'POST',
          headers: lsHeaders(),
          body: JSON.stringify({ pageSize: limit, includeArchived: false }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        source = 'language-server';
        for (const conv of data.conversations ?? []) {
          merged.set(conv.id, {
            id: conv.id,
            title: conv.annotations?.title || conv.state?.summary || '',
            preview: conv.state?.summary || '',
            runState: conv.state?.runState || 'RUN_STATE_IDLE',
            updatedAt: conv.state?.updateTime || conv.metadata?.createTime || '',
            pinned: Boolean(conv.annotations?.pinned),
            starred: Boolean(conv.annotations?.starred),
            tags: conv.annotations?.tags ?? conv.metadata?.tags ?? [],
            stepCount: 0,
            workspaceUris: [],
            canUpdateAnnotations: true,
          });
        }
      }
    } catch {
      // Fallback to SQLite below
    }
  }

  // 2. Read local conversation_summaries.db for full offline/standalone coverage
  if (fs.existsSync(SUMMARIES_DB)) {
    try {
      const db = new DatabaseSync(SUMMARIES_DB, { readOnly: true });
      const rows = db
        .prepare(
          `SELECT conversation_id, title, preview, step_count, last_modified_time, workspace_uris
           FROM conversation_summaries
           WHERE parent_conversation_id = '' AND killed = 0
           ORDER BY last_modified_time DESC
           LIMIT ?`
        )
        .all(limit * 2);
      db.close();

      for (const row of rows) {
        const existing = merged.get(row.conversation_id);
        let workspaces = [];
        try {
          workspaces = JSON.parse(row.workspace_uris || '[]');
        } catch {
          workspaces = [];
        }
        const entry = {
          id: row.conversation_id,
          title: existing?.title || row.title || row.preview || row.conversation_id.slice(0, 8),
          preview: row.preview || existing?.preview || '',
          runState: existing?.runState || 'RUN_STATE_IDLE',
          updatedAt: existing?.updatedAt || row.last_modified_time,
          pinned: existing?.pinned ?? false,
          starred: existing?.starred ?? false,
          tags: existing?.tags ?? [],
          stepCount: Number(row.step_count || 0),
          workspaceUris: workspaces,
          canUpdateAnnotations: existing?.canUpdateAnnotations ?? false,
        };
        merged.set(row.conversation_id, entry);
      }
    } catch {
      // Ignore SQLite read contention if locked
    }
  }

  let items = Array.from(merged.values());
  if (query) {
    items = items.filter(
      (c) =>
        c.title.toLowerCase().includes(query) ||
        c.preview.toLowerCase().includes(query) ||
        c.id.toLowerCase().includes(query)
    );
  }
  items.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return String(b.updatedAt).localeCompare(String(a.updatedAt));
  });

  return { source, conversations: items.slice(0, limit) };
}

/**
 * Updates conversation annotations via ConversationService when connected.
 * @param {string} conversationId
 * @param {Record<string, unknown>} annotations
 */
export async function updateConversationAnnotations(conversationId, annotations) {
  if (!hasLanguageServer()) {
    throw new Error('ConversationService ist in dieser Standalone-Bridge nicht aktiv');
  }
  const resp = await fetch(
    `http://${process.env.ANTIGRAVITY_LS_ADDRESS}/product.v1.ConversationService/UpdateConversation`,
    {
      method: 'POST',
      headers: lsHeaders(),
      body: JSON.stringify({ conversationId, annotations }),
    }
  );
  if (!resp.ok) {
    const msg = await resp.text();
    throw new Error(`UpdateConversation failed: ${msg}`);
  }
  return resp.json();
}

/**
 * Parses a conversation's transcript.jsonl into TurnRecord items compatible with the WebUI stream.
 * @param {string} conversationId
 */
export function loadConversationTranscript(conversationId) {
  const safeId = path.basename(String(conversationId || ''));
  if (!safeId) throw new Error('Invalid conversation ID');
  const convDir = resolveSafePath(BRAIN_DIR, safeId);
  const transcriptPath = path.join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(transcriptPath)) {
    return { conversationId: safeId, turns: [], found: false };
  }

  const lines = fs.readFileSync(transcriptPath, 'utf8').split('\n').filter(Boolean);
  const turns = [];
  let currentTurn = null;

  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    if (entry.type === 'USER_INPUT' && entry.source === 'USER_EXPLICIT') {
      if (currentTurn) turns.push(currentTurn);
      currentTurn = {
        id: `hist-${safeId}-${entry.step_index}`,
        prompt: cleanUserPrompt(entry.content || ''),
        startedAt: entry.created_at ? Date.parse(entry.created_at) : Date.now(),
        status: 'done',
        steps: [],
        responseText: '',
        usage: null,
        durationSeconds: null,
      };
      continue;
    }

    if (!currentTurn) continue;

    if (entry.type === 'PLANNER_RESPONSE') {
      if (Array.isArray(entry.tool_calls)) {
        for (const tc of entry.tool_calls) {
          currentTurn.steps.push({
            step_index: entry.step_index,
            state: 'DONE',
            step_type: 'tool',
            tool_name: tc.name || 'tool',
            tool_info: {
              name: tc.name || 'tool',
              parameters: tc.arguments || tc.args || {},
            },
          });
        }
      }
      if (entry.content) {
        currentTurn.responseText = entry.content;
      }
      if (entry.input_tokens || entry.output_tokens) {
        currentTurn.usage = {
          input_tokens: entry.input_tokens,
          output_tokens: entry.output_tokens,
          cache_read_tokens: entry.cache_read_tokens,
          total_tokens: (entry.input_tokens || 0) + (entry.output_tokens || 0),
        };
      }
    }
  }

  if (currentTurn) turns.push(currentTurn);
  return { conversationId: safeId, turns, found: true };
}
