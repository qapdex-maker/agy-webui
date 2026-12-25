import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEBUI_ROOT = path.resolve(__dirname, '..');
const token = process.env.ANTIGRAVITY_WEBUI_TOKEN || crypto.randomBytes(16).toString('hex');

const bridge = spawn('node', [path.join(__dirname, 'index.mjs')], {
  cwd: WEBUI_ROOT,
  stdio: 'inherit',
  env: { ...process.env, ANTIGRAVITY_WEBUI_TOKEN: token },
});

const expo = spawn(
  'node',
  [path.join(WEBUI_ROOT, 'node_modules', 'expo', 'bin', 'cli'), 'start', '--web', '--port', '8081'],
  {
    cwd: WEBUI_ROOT,
    stdio: 'inherit',
    env: { ...process.env, EXPO_PUBLIC_BRIDGE_URL: 'http://127.0.0.1:4310', EXPO_PUBLIC_BRIDGE_TOKEN: token },
  }
);

function shutdown() {
  bridge.kill('SIGTERM');
  expo.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
