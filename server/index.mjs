import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AgySessionManager } from './agy-bridge.mjs';
import {
  listAllConversations,
  loadConversationTranscript,
  updateConversationAnnotations,
} from './conversations.mjs';
import { buildPairingPayload } from './pairing.mjs';
import {
  isAuthorized,
  readJsonBody,
  resolveSafePath,
  resolveSessionToken,
  sendJson,
} from './security.mjs';
import {
  MIME_TYPES,
  getGitDiffSummary,
  listArtifacts,
  listWorkspaceTree,
  readArtifactFile,
  readWorkspaceFile,
  searchWorkspacePaths,
  watchWorkspace,
} from './workspace.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEBUI_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(WEBUI_ROOT, 'dist');
const WORKSPACE_ROOT = path.resolve(
  process.env.ANTIGRAVITY_WORKSPACE || path.resolve(WEBUI_ROOT, '..')
);
const BRAIN_DIR = path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain');
function parseCliArgs(argv) {
  let host = process.env.HOST || '127.0.0.1';
  let port = Number(process.env.PORT || 4310);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--lan') host = '0.0.0.0';
    if (arg === '--port' && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isInteger(parsed) && parsed >= 1024 && parsed <= 65535) port = parsed;
      i += 1;
    }
  }
  return { host, port };
}

const { host: HOST, port: PORT } = parseCliArgs(process.argv.slice(2));
const SESSION_TOKEN = resolveSessionToken();

/** @type {Set<import('node:http').ServerResponse>} */
const sseClients = new Set();
/** @type {Set<ReturnType<typeof setInterval>>} */
const sseHeartbeats = new Set();

function broadcast(eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

const sessionManager = new AgySessionManager(WORKSPACE_ROOT, broadcast);
const stopWatcher = watchWorkspace(WORKSPACE_ROOT, (changedPath) => {
  broadcast('workspace_changed', { path: changedPath, ts: Date.now() });
});

const SLASH_COMMANDS = [
  { command: '/plan', description: 'Schritt-für-Schritt-Plan vor Code-Änderungen erstellen', kind: 'prompt' },
  { command: '/grill-me', description: 'Designentscheidungen gezielt per Rückfragen schärfen', kind: 'prompt' },
  { command: '/goal', description: 'Ziel autonom bis zur vollständigen Verifikation verfolgen', kind: 'prompt' },
  { command: '/compact', description: 'Konversationskontext kompakt zusammenfassen', kind: 'prompt' },
  { command: '/btw', description: 'Kurze Nebenfrage stellen ohne Hauptfluss zu stören', kind: 'prompt' },
  { command: '/effort', description: 'Denktiefe setzen (z. B. /effort low | medium | high | xhigh)', kind: 'local' },
  { command: '/model', description: 'Modell umschalten (z. B. /model gemini-4-neon)', kind: 'local' },
  { command: '/diff', description: 'Rechtes EXPO-Panel auf Live Git-Diffs umschalten', kind: 'local' },
  { command: '/clear', description: 'Neue frische Session starten', kind: 'local' },
];

/**
 * Serves static files from dist/ or workspace preview safely.
 * @param {import('node:http').ServerResponse} res
 * @param {string} rootDir
 * @param {string} relPath
 * @param {boolean} [spaFallback]
 */
function serveStaticFile(res, rootDir, relPath, spaFallback = false) {
  let absPath;
  try {
    absPath = resolveSafePath(rootDir, relPath);
  } catch {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(absPath) && fs.statSync(absPath).isDirectory()) {
    absPath = path.join(absPath, 'index.html');
  }

  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
    if (spaFallback) {
      const indexFile = path.join(rootDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(indexFile).pipe(res);
        return;
      }
    }
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(absPath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(absPath).pipe(res);
}

/**
 * Proxies a request to a localhost port so LAN clients can preview local dev servers.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {number} targetPort
 * @param {string} targetPath
 */
function proxyLocalPort(req, res, targetPort, targetPath) {
  if (!Number.isInteger(targetPort) || targetPort < 1024 || targetPort > 65535) {
    sendJson(res, 400, { error: 'Invalid preview port' });
    return;
  }
  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: targetPort,
      path: targetPath || '/',
      method: req.method,
      headers: { ...req.headers, host: `127.0.0.1:${targetPort}` },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 200, proxyRes.headers);
      proxyRes.pipe(res);
    }
  );
  proxyReq.on('error', (err) => {
    sendJson(res, 502, { error: `Preview target unavailable: ${err.message}` });
  });
  req.pipe(proxyReq);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);

  // CORS for local Expo Metro dev server on :8081
  const origin = req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-webui-token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Bootstrap cookie auth when user opens the printed URL with ?token=...
  const queryToken = url.searchParams.get('token');
  if (queryToken && queryToken === SESSION_TOKEN && url.pathname === '/') {
    const sameSite = HOST === '0.0.0.0' ? 'Lax' : 'Strict';
    res.writeHead(302, {
      'Set-Cookie': `agy_webui_token=${encodeURIComponent(SESSION_TOKEN)}; HttpOnly; SameSite=${sameSite}; Path=/`,
      Location: '/',
    });
    res.end();
    return;
  }

  // Public health ping (non-sensitive summary)
  if (req.method === 'GET' && url.pathname === '/api/ping') {
    sendJson(res, 200, { ok: true, service: 'antigravity-studio-bridge' });
    return;
  }

  // Require auth for all /api/* and /preview/* endpoints
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/preview/')) {
    if (!isAuthorized(req, url, SESSION_TOKEN)) {
      sendJson(res, 401, { error: 'Unauthorized: open the URL with ?token= or pass x-webui-token' });
      return;
    }
  }

  try {
    if (req.method === 'GET' && url.pathname === '/api/health') {
      const git = await getGitDiffSummary(WORKSPACE_ROOT);
      sendJson(res, 200, {
        ok: true,
        workspaceRoot: WORKSPACE_ROOT,
        branch: git.branch,
        changedFiles: git.files.length,
        nodeVersion: process.version,
        hasLanguageServer: Boolean(process.env.ANTIGRAVITY_LS_ADDRESS),
        models: [
          { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', default: true },
          { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
          { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
          { id: 'Orchestrator (Carbon)', label: 'Orchestrator (Carbon + Hydrogen)' },
        ],
        efforts: ['low', 'medium', 'high', 'xhigh'],
        modes: ['default', 'accept-edits', 'plan', 'auto'],
        slashCommands: SLASH_COMMANDS,
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/pairing') {
      const pairing = await buildPairingPayload({
        host: HOST,
        port: PORT,
        token: SESSION_TOKEN,
        noAuth: process.env.ANTIGRAVITY_WEBUI_NO_AUTH === '1',
      });
      sendJson(res, 200, {
        localUrl: pairing.localUrl,
        lanUrl: pairing.lanUrl,
        lanIp: pairing.lanIp,
        lanEnabled: pairing.lanEnabled,
        host: pairing.host,
        port: pairing.port,
        qrTarget: pairing.qrTarget,
        qrSvg: pairing.qrSvg,
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.write(`event: ready\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
      sseClients.add(res);
      const heartbeat = setInterval(() => {
        try {
          res.write(': keepalive\n\n');
        } catch {
          clearInterval(heartbeat);
          sseHeartbeats.delete(heartbeat);
          sseClients.delete(res);
        }
      }, 20000);
      heartbeat.unref?.();
      sseHeartbeats.add(heartbeat);
      req.on('close', () => {
        clearInterval(heartbeat);
        sseHeartbeats.delete(heartbeat);
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/sessions') {
      sendJson(res, 200, { sessions: sessionManager.listSessions() });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/sessions') {
      const body = await readJsonBody(req);
      const session = sessionManager.createSession(body);
      sendJson(res, 201, { session });
      return;
    }

    const sessionMatch = url.pathname.match(/^\/api\/sessions\/([^/]+)(?:\/(message|stop))?$/);
    if (sessionMatch) {
      const sessionId = decodeURIComponent(sessionMatch[1]);
      const action = sessionMatch[2];
      if (req.method === 'GET' && !action) {
        const session = sessionManager.getSession(sessionId);
        if (!session) return sendJson(res, 404, { error: 'Session not found' });
        return sendJson(res, 200, { session });
      }
      if (req.method === 'POST' && action === 'message') {
        const body = await readJsonBody(req);
        const turn = sessionManager.sendPrompt(sessionId, body.prompt);
        return sendJson(res, 202, { turn });
      }
      if (req.method === 'POST' && action === 'stop') {
        const stopped = sessionManager.stopSession(sessionId);
        return sendJson(res, 200, { stopped });
      }
    }

    if (req.method === 'GET' && url.pathname === '/api/conversations') {
      const q = url.searchParams.get('q') || '';
      const data = await listAllConversations({ query: q, limit: 35 });
      sendJson(res, 200, data);
      return;
    }

    const convMatch = url.pathname.match(/^\/api\/conversations\/([^/]+)\/(transcript|update)$/);
    if (convMatch) {
      const convId = decodeURIComponent(convMatch[1]);
      const action = convMatch[2];
      if (req.method === 'GET' && action === 'transcript') {
        const transcript = loadConversationTranscript(convId);
        sendJson(res, 200, transcript);
        return;
      }
      if (req.method === 'POST' && action === 'update') {
        const body = await readJsonBody(req);
        const updated = await updateConversationAnnotations(convId, body.annotations || {});
        sendJson(res, 200, updated);
        return;
      }
    }

    if (req.method === 'GET' && url.pathname === '/api/files/search') {
      const q = url.searchParams.get('q') || '';
      const matches = searchWorkspacePaths(WORKSPACE_ROOT, q, 25);
      sendJson(res, 200, { matches });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/files') {
      const tree = listWorkspaceTree(WORKSPACE_ROOT, 4);
      sendJson(res, 200, { root: WORKSPACE_ROOT, tree });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/file') {
      const relPath = url.searchParams.get('path') || '';
      const file = readWorkspaceFile(WORKSPACE_ROOT, relPath);
      sendJson(res, 200, file);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/diff') {
      const diff = await getGitDiffSummary(WORKSPACE_ROOT);
      sendJson(res, 200, diff);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/artifacts') {
      sendJson(res, 200, { groups: listArtifacts(BRAIN_DIR) });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/artifact') {
      const convId = url.searchParams.get('convId') || '';
      const name = url.searchParams.get('name') || '';
      const artifact = readArtifactFile(BRAIN_DIR, convId, name);
      sendJson(res, 200, artifact);
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/preview/workspace/')) {
      const rel = decodeURIComponent(url.pathname.slice('/preview/workspace/'.length));
      serveStaticFile(res, WORKSPACE_ROOT, rel, false);
      return;
    }

    const localMatch = url.pathname.match(/^\/preview\/local\/(\d+)(\/.*)?$/);
    if (localMatch) {
      const targetPort = Number(localMatch[1]);
      const targetPath = (localMatch[2] || '/') + url.search;
      proxyLocalPort(req, res, targetPort, targetPath);
      return;
    }

    // Serve exported Expo Web bundle from dist/
    if (fs.existsSync(DIST_DIR)) {
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      serveStaticFile(res, DIST_DIR, rel, true);
      return;
    }

    sendJson(res, 200, {
      message: 'Antigravity Studio Bridge is running. Run `npm run export:web` or `npm run dev` to open the Expo WebUI.',
    });
  } catch (err) {
    const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
    sendJson(res, status, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
});

server.listen(PORT, HOST, async () => {
  const noAuth = process.env.ANTIGRAVITY_WEBUI_NO_AUTH === '1';
  console.log(`\nAntigravity Studio Bridge listening on http://${HOST}:${PORT}`);
  console.log(`Workspace: ${WORKSPACE_ROOT}`);
  try {
    const pairing = await buildPairingPayload({
      host: HOST,
      port: PORT,
      token: SESSION_TOKEN,
      noAuth,
    });
    console.log(`Local URL: ${pairing.localUrl}`);
    if (pairing.lanEnabled && pairing.lanUrl) {
      console.log(`LAN URL:   ${pairing.lanUrl}`);
      console.log('\nScan QR code to open on phone / tablet / laptop:\n');
      console.log(pairing.qrTerminal);
    } else if (pairing.lanUrl) {
      console.log(`Tip: Start with --lan to expose on WLAN (${pairing.lanIp})`);
    }
  } catch {
    if (!noAuth) {
      console.log(`Authenticated URL: http://${HOST}:${PORT}/?token=${SESSION_TOKEN}\n`);
    }
  }
});

let shuttingDown = false;

function shutdown() {
  if (shuttingDown) {
    process.exit(0);
  }
  shuttingDown = true;
  stopWatcher();
  sessionManager.stopAllSessions();
  for (const timer of sseHeartbeats) {
    clearInterval(timer);
  }
  sseHeartbeats.clear();
  for (const client of sseClients) {
    try {
      client.end();
    } catch {
      // Ignore closed streams
    }
  }
  sseClients.clear();
  server.close(() => process.exit(0));
  server.closeAllConnections?.();
  setTimeout(() => process.exit(0), 400).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
