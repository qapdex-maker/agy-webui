import { Platform } from 'react-native';
import type {
  ArtifactGroup,
  ConversationSummary,
  FileNode,
  FileSearchMatch,
  GitDiffResponse,
  HealthInfo,
  PairingInfo,
  SessionDetail,
  TurnRecord,
} from './types';

function resolveBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_BRIDGE_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.location.port === '8081') {
      return `${window.location.protocol}//${window.location.hostname}:4310`;
    }
    return window.location.origin;
  }
  return 'http://127.0.0.1:4310';
}

export const BRIDGE_URL = resolveBaseUrl();

function authHeaders(): Record<string, string> {
  const token = process.env.EXPO_PUBLIC_BRIDGE_TOKEN;
  if (!token) return {};
  return { 'x-webui-token': token };
}

export function buildPreviewUrl(relOrPath: string): string {
  const token = process.env.EXPO_PUBLIC_BRIDGE_TOKEN;
  const suffix = token ? `?token=${encodeURIComponent(token)}` : '';
  if (relOrPath.startsWith('/')) {
    return `${BRIDGE_URL}${relOrPath}${suffix}`;
  }
  return `${BRIDGE_URL}/preview/workspace/${relOrPath}${suffix}`;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BRIDGE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init?.headers ?? {}),
    },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `HTTP ${resp.status}`);
  }
  return data as T;
}

export const bridgeApi = {
  getHealth: () => apiFetch<HealthInfo>('/api/health'),
  getPairing: () => apiFetch<PairingInfo>('/api/pairing'),
  listSessions: () => apiFetch<{ sessions: SessionDetail[] }>('/api/sessions'),
  createSession: (opts: { model?: string; effort?: string; mode?: string; conversationId?: string }) =>
    apiFetch<{ session: SessionDetail }>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(opts),
    }),
  getSession: (id: string) => apiFetch<{ session: SessionDetail }>(`/api/sessions/${encodeURIComponent(id)}`),
  sendMessage: (id: string, prompt: string) =>
    apiFetch<{ turn: unknown }>(`/api/sessions/${encodeURIComponent(id)}/message`, {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),
  stopSession: (id: string) =>
    apiFetch<{ stopped: boolean }>(`/api/sessions/${encodeURIComponent(id)}/stop`, {
      method: 'POST',
      body: '{}',
    }),
  listFiles: () => apiFetch<{ root: string; tree: FileNode[] }>('/api/files'),
  searchFiles: (q: string) =>
    apiFetch<{ matches: FileSearchMatch[] }>(`/api/files/search?q=${encodeURIComponent(q)}`),
  listConversations: (q = '') =>
    apiFetch<{ source: string; conversations: ConversationSummary[] }>(
      `/api/conversations${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  getConversationTranscript: (id: string) =>
    apiFetch<{ conversationId: string; turns: TurnRecord[]; found: boolean }>(
      `/api/conversations/${encodeURIComponent(id)}/transcript`
    ),
  updateConversation: (id: string, annotations: Record<string, unknown>) =>
    apiFetch<unknown>(`/api/conversations/${encodeURIComponent(id)}/update`, {
      method: 'POST',
      body: JSON.stringify({ annotations }),
    }),
  readFile: (path: string) =>
    apiFetch<{ path: string; ext: string; size: number; truncated: boolean; content: string }>(
      `/api/file?path=${encodeURIComponent(path)}`
    ),
  getDiffs: () => apiFetch<GitDiffResponse>('/api/diff'),
  listArtifacts: () => apiFetch<{ groups: ArtifactGroup[] }>('/api/artifacts'),
  readArtifact: (convId: string, name: string) =>
    apiFetch<{ conversationId: string; name: string; ext: string; content: string | null }>(
      `/api/artifact?convId=${encodeURIComponent(convId)}&name=${encodeURIComponent(name)}`
    ),
};

export function subscribeEvents(onEvent: (name: string, data: any) => void): () => void {
  if (typeof EventSource === 'undefined') return () => {};
  const token = process.env.EXPO_PUBLIC_BRIDGE_TOKEN;
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  const es = new EventSource(`${BRIDGE_URL}/api/events${qs}`, { withCredentials: true });
  const events = [
    'ready',
    'session_created',
    'session_init',
    'turn_started',
    'step_update',
    'turn_result',
    'session_stderr',
    'session_error',
    'session_exit',
    'workspace_changed',
  ];
  for (const name of events) {
    es.addEventListener(name, (e: MessageEvent) => {
      try {
        onEvent(name, JSON.parse(e.data));
      } catch {
        onEvent(name, e.data);
      }
    });
  }
  return () => es.close();
}
