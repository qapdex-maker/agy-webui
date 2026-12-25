export interface ModelOption {
  id: string;
  label: string;
  default?: boolean;
}

export interface SlashCommandInfo {
  command: string;
  description: string;
  kind: 'prompt' | 'local';
}

export interface ConversationSummary {
  id: string;
  title: string;
  preview: string;
  runState: string;
  updatedAt: string;
  pinned: boolean;
  starred: boolean;
  tags: string[];
  stepCount: number;
  canUpdateAnnotations: boolean;
}

export interface FileSearchMatch {
  path: string;
  name: string;
  type: 'file' | 'dir';
}

export interface HealthInfo {
  ok: boolean;
  workspaceRoot: string;
  branch: string | null;
  changedFiles: number;
  nodeVersion: string;
  hasLanguageServer: boolean;
  models: ModelOption[];
  efforts: string[];
  modes: string[];
  slashCommands?: SlashCommandInfo[];
}

export interface UsageStats {
  input_tokens?: number;
  output_tokens?: number;
  thinking_tokens?: number;
  cache_read_tokens?: number;
  total_tokens?: number;
}

export interface ToolInfo {
  name: string;
  parameters?: Record<string, unknown>;
  output?: string;
  error?: { type?: string; message?: string };
}

export interface StreamStep {
  step_index: number;
  state: 'ACTIVE' | 'DONE' | string;
  step_type: 'user_input' | 'agent_response' | 'tool' | 'checkpoint' | string;
  tool_name?: string;
  text_delta?: string;
  duration_seconds?: number;
  usage?: UsageStats;
  tool_info?: ToolInfo;
  subagent_info?: {
    subagents?: Array<{
      type_name?: string;
      role?: string;
      conversation_id?: string;
    }>;
  };
}

export interface TurnRecord {
  id: string;
  prompt: string;
  startedAt: number;
  status: 'running' | 'done' | 'error';
  steps: StreamStep[];
  touchedFiles?: string[];
  diffSnapshot?: GitDiffResponse | null;
  responseText: string;
  usage: UsageStats | null;
  durationSeconds: number | null;
  error?: string | null;
}

export interface SessionDetail {
  id: string;
  conversationId: string | null;
  model: string;
  effort: string;
  mode: string;
  status: 'ready' | 'running' | 'closed' | 'error';
  createdAt: number;
  usage: UsageStats | null;
  initInfo: {
    cwd?: string;
    tools?: string[];
    permission_mode?: string;
  } | null;
  turns: TurnRecord[];
}

export interface FileNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  children?: FileNode[];
}

export interface GitDiffResponse {
  isGitRepo: boolean;
  branch: string | null;
  files: Array<{ status: string; path: string }>;
  unstagedDiff: string;
  stagedDiff: string;
}

export interface ArtifactGroup {
  conversationId: string;
  latestMtimeMs: number;
  files: Array<{ name: string; ext: string; size: number; mtimeMs: number }>;
}

export interface PairingInfo {
  localUrl: string;
  lanUrl: string | null;
  lanIp: string | null;
  lanEnabled: boolean;
  host: string;
  port: number;
  qrTarget: string;
  qrSvg: string;
}

export type ExpoTab = 'viewport' | 'diffs' | 'artifacts' | 'graph' | 'file';
