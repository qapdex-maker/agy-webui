import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { loadConversationTranscript } from './conversations.mjs';
import { getGitDiffSummary } from './workspace.mjs';

const ALLOWED_MODES = new Set(['default', 'accept-edits', 'auto', 'plan']);
const ALLOWED_EFFORTS = new Set(['low', 'medium', 'high', 'xhigh', 'max']);

/**
 * Manages live Antigravity CLI (`agy`) streaming sessions using stdin/stdout NDJSON.
 */
export class AgySessionManager {
  /**
   * @param {string} workspaceRoot
   * @param {(eventName: string, payload: any) => void} broadcast
   */
  constructor(workspaceRoot, broadcast) {
    this.workspaceRoot = workspaceRoot;
    this.broadcast = broadcast;
    /** @type {Map<string, any>} */
    this.sessions = new Map();
  }

  /**
   * Lists active and completed bridge sessions.
   */
  listSessions() {
    return Array.from(this.sessions.values()).map((s) => ({
      id: s.id,
      conversationId: s.conversationId,
      model: s.model,
      effort: s.effort,
      mode: s.mode,
      status: s.status,
      createdAt: s.createdAt,
      usage: s.usage,
      turnCount: s.turns.length,
    }));
  }

  /**
   * Returns full state + turns for a single session.
   * @param {string} sessionId
   */
  getSession(sessionId) {
    const s = this.sessions.get(sessionId);
    if (!s) return null;
    return {
      id: s.id,
      conversationId: s.conversationId,
      model: s.model,
      effort: s.effort,
      mode: s.mode,
      status: s.status,
      createdAt: s.createdAt,
      usage: s.usage,
      initInfo: s.initInfo,
      turns: s.turns,
    };
  }

  /**
   * Spawns a warmed-up `agy` child process wired with stream-json stdin/stdout.
   * @param {{ model?: string, effort?: string, mode?: string, conversationId?: string }} [options]
   */
  createSession(options = {}) {
    const id = crypto.randomUUID();
    const args = ['--input-format', 'stream-json', '--output-format', 'stream-json'];

    const model = typeof options.model === 'string' ? options.model.trim() : '';
    const effort = typeof options.effort === 'string' ? options.effort.trim() : '';
    const mode = typeof options.mode === 'string' ? options.mode.trim() : '';
    const resumeId = typeof options.conversationId === 'string' ? options.conversationId.trim() : '';

    if (model) args.push('--model', model);
    if (effort && ALLOWED_EFFORTS.has(effort)) args.push('--effort', effort);
    if (mode && ALLOWED_MODES.has(mode) && mode !== 'default') args.push('--mode', mode);
    if (resumeId) args.push('--conversation', resumeId);

    const proc = spawn('agy', args, {
      cwd: this.workspaceRoot,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: process.env,
    });

    let initialTurns = [];
    if (resumeId) {
      try {
        initialTurns = loadConversationTranscript(resumeId).turns;
      } catch {
        initialTurns = [];
      }
    }

    const session = {
      id,
      proc,
      conversationId: resumeId || null,
      model: model || 'default',
      effort: effort || 'default',
      mode: mode || 'default',
      status: 'ready',
      createdAt: Date.now(),
      initInfo: null,
      usage: null,
      turns: initialTurns,
      currentTurn: null,
    };

    this.sessions.set(id, session);
    this.broadcast('session_created', {
      sessionId: id,
      model: session.model,
      effort: session.effort,
      mode: session.mode,
    });

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      try {
        const parsed = JSON.parse(trimmed);
        this.#handleStreamEvent(session, parsed);
      } catch {
        this.broadcast('session_stderr', { sessionId: id, text: trimmed });
      }
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      if (text.trim()) {
        this.broadcast('session_stderr', { sessionId: id, text });
      }
    });

    proc.on('error', (err) => {
      session.status = 'error';
      this.broadcast('session_error', { sessionId: id, message: err.message });
    });

    proc.on('exit', (code, signal) => {
      session.status = 'closed';
      this.broadcast('session_exit', { sessionId: id, code, signal });
    });

    return this.getSession(id);
  }

  /**
   * Sends a user prompt over the open NDJSON stdin pipe.
   * @param {string} sessionId
   * @param {string} promptText
   */
  sendPrompt(sessionId, promptText) {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error('Session not found');
    if (session.status === 'closed' || session.status === 'error') {
      throw new Error(`Session is ${session.status}`);
    }
    const text = String(promptText ?? '').trim();
    if (!text) throw new Error('Prompt cannot be empty');

    const turn = {
      id: crypto.randomUUID(),
      prompt: text,
      startedAt: Date.now(),
      status: 'running',
      steps: [],
      touchedFiles: [],
      diffSnapshot: null,
      responseText: '',
      usage: null,
      durationSeconds: null,
    };
    session.turns.push(turn);
    session.currentTurn = turn;
    session.status = 'running';

    const payload = JSON.stringify({
      event: 'user',
      message: { content: text },
    });
    session.proc.stdin.write(`${payload}\n`);

    this.broadcast('turn_started', {
      sessionId,
      turnId: turn.id,
      prompt: text,
    });
    return turn;
  }

  /**
   * Stops a session cleanly.
   * @param {string} sessionId
   */
  stopSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    try {
      session.proc.kill('SIGTERM');
    } catch {
      // Ignore already exited processes
    }
    session.status = 'closed';
    return true;
  }

  /**
   * Terminates all active `agy` child processes on bridge shutdown.
   */
  stopAllSessions() {
    for (const session of this.sessions.values()) {
      if (session.status !== 'closed') {
        try {
          session.proc.kill('SIGTERM');
        } catch {
          // Ignore already exited processes
        }
        session.status = 'closed';
      }
    }
  }

  /**
   * Normalizes and broadcasts NDJSON events emitted by `agy`.
   * @param {any} session
   * @param {any} evt
   */
  #handleStreamEvent(session, evt) {
    if (evt.event === 'init') {
      session.conversationId = evt.conversation_id ?? session.conversationId;
      session.initInfo = evt.init ?? null;
      this.broadcast('session_init', {
        sessionId: session.id,
        conversationId: session.conversationId,
        init: session.initInfo,
      });
      return;
    }

    if (evt.event === 'step_update' && evt.step_update) {
      const step = evt.step_update;
      const turn = session.currentTurn;
      if (turn) {
        const idx = turn.steps.findIndex((s) => s.step_index === step.step_index);
        if (idx === -1) {
          turn.steps.push({ ...step });
        } else {
          const prev = turn.steps[idx];
          turn.steps[idx] = {
            ...prev,
            ...step,
            text_delta: (prev.text_delta ?? '') + (step.text_delta ?? ''),
          };
        }
        if (step.step_type === 'agent_response' && step.text_delta) {
          turn.responseText += step.text_delta;
        }
        const maybePath =
          step.tool_info?.parameters?.Path ||
          step.tool_info?.parameters?.path ||
          step.tool_info?.parameters?.TargetFile;
        if (typeof maybePath === 'string' && maybePath && !turn.touchedFiles.includes(maybePath)) {
          turn.touchedFiles.push(maybePath);
        }
      }

      this.broadcast('step_update', {
        sessionId: session.id,
        turnId: turn?.id ?? null,
        step,
      });
      return;
    }

    if (evt.event === 'result' && evt.result) {
      const result = evt.result;
      session.conversationId = result.conversation_id ?? session.conversationId;
      session.usage = result.usage ?? session.usage;
      session.status = 'ready';

      const turn = session.currentTurn;
      if (turn) {
        turn.status = result.status === 'SUCCESS' ? 'done' : 'error';
        turn.responseText = result.response ?? turn.responseText;
        turn.usage = result.usage ?? null;
        turn.durationSeconds = result.duration_seconds ?? null;
        turn.error = result.error ?? null;
        session.currentTurn = null;
      }

      getGitDiffSummary(this.workspaceRoot)
        .then((snap) => {
          if (turn) {
            turn.diffSnapshot = {
              isGitRepo: snap.isGitRepo,
              branch: snap.branch,
              files: snap.files,
              unstagedDiff: (snap.unstagedDiff || '').slice(0, 131072),
              stagedDiff: (snap.stagedDiff || '').slice(0, 131072),
            };
          }
        })
        .catch(() => {})
        .finally(() => {
          this.broadcast('turn_result', {
            sessionId: session.id,
            turnId: turn?.id ?? null,
            conversationId: session.conversationId,
            diffSnapshot: turn?.diffSnapshot ?? null,
            result,
          });
        });
      return;
    }
  }
}
