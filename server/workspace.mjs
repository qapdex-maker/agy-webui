import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { resolveSafePath } from './security.mjs';

const execFileAsync = promisify(execFile);

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  '.expo',
  'dist',
  'web-build',
  '__pycache__',
  '.pytest_cache',
]);

const MAX_TEXT_FILE_BYTES = 512 * 1024;

export const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Recursively builds a lightweight workspace file tree for the UI explorer.
 * @param {string} rootDir
 * @param {number} [maxDepth]
 * @returns {Array<{name: string, path: string, type: 'dir' | 'file', size?: number, children?: any[]}>}
 */
export function listWorkspaceTree(rootDir, maxDepth = 4) {
  function walk(currentDir, depth) {
    if (depth > maxDepth) return [];
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return [];
    }
    entries.sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    const items = [];
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const absPath = path.join(currentDir, entry.name);
      const relPath = path.relative(rootDir, absPath).split(path.sep).join('/');
      if (entry.isDirectory()) {
        items.push({
          name: entry.name,
          path: relPath,
          type: 'dir',
          children: walk(absPath, depth + 1),
        });
      } else if (entry.isFile()) {
        let size = 0;
        try {
          size = fs.statSync(absPath).size;
        } catch {
          size = 0;
        }
        items.push({ name: entry.name, path: relPath, type: 'file', size });
      }
    }
    return items;
  }

  return walk(rootDir, 0);
}

/**
 * Reads a UTF-8 text file from the workspace safely.
 * @param {string} rootDir
 * @param {string} relPath
 */
export function readWorkspaceFile(rootDir, relPath) {
  const absPath = resolveSafePath(rootDir, relPath);
  const stat = fs.statSync(absPath);
  if (!stat.isFile()) {
    throw new Error('Target is not a regular file');
  }
  const ext = path.extname(absPath).toLowerCase();
  const truncated = stat.size > MAX_TEXT_FILE_BYTES;
  const fd = fs.openSync(absPath, 'r');
  try {
    const len = Math.min(stat.size, MAX_TEXT_FILE_BYTES);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, 0);
    return {
      path: path.relative(rootDir, absPath).split(path.sep).join('/'),
      ext,
      size: stat.size,
      truncated,
      content: buf.toString('utf8'),
      mtimeMs: stat.mtimeMs,
    };
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Collects git status and unified diffs for the workspace.
 * @param {string} rootDir
 */
export async function getGitDiffSummary(rootDir) {
  try {
    const [branchRes, statusRes, unstagedRes, stagedRes] = await Promise.all([
      execFileAsync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: rootDir }),
      execFileAsync('git', ['status', '--porcelain=v1'], { cwd: rootDir }),
      execFileAsync('git', ['diff', '--no-color'], { cwd: rootDir, maxBuffer: 4 * 1024 * 1024 }),
      execFileAsync('git', ['diff', '--cached', '--no-color'], { cwd: rootDir, maxBuffer: 4 * 1024 * 1024 }),
    ]);

    const files = statusRes.stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => ({
        status: line.slice(0, 2).trim() || 'M',
        path: line.slice(3).trim(),
      }));

    return {
      isGitRepo: true,
      branch: branchRes.stdout.trim(),
      files,
      unstagedDiff: unstagedRes.stdout,
      stagedDiff: stagedRes.stdout,
    };
  } catch {
    return {
      isGitRepo: false,
      branch: null,
      files: [],
      unstagedDiff: '',
      stagedDiff: '',
    };
  }
}

/**
 * Lists recent markdown/image artifacts under ~/.gemini/antigravity-cli/brain.
 * @param {string} brainDir
 */
export function listArtifacts(brainDir) {
  if (!fs.existsSync(brainDir)) return [];
  const convDirs = fs.readdirSync(brainDir, { withFileTypes: true }).filter((d) => d.isDirectory());
  const results = [];
  for (const dir of convDirs) {
    const convPath = path.join(brainDir, dir.name);
    let entries = [];
    try {
      entries = fs.readdirSync(convPath, { withFileTypes: true });
    } catch {
      continue;
    }
    const files = [];
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (entry.name.startsWith('.')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (!['.md', '.txt', '.json', '.html', '.svg', '.png', '.jpg'].includes(ext)) continue;
      const stat = fs.statSync(path.join(convPath, entry.name));
      files.push({
        name: entry.name,
        ext,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      });
    }
    if (files.length > 0) {
      files.sort((a, b) => b.mtimeMs - a.mtimeMs);
      results.push({
        conversationId: dir.name,
        latestMtimeMs: files[0].mtimeMs,
        files,
      });
    }
  }
  results.sort((a, b) => b.latestMtimeMs - a.latestMtimeMs);
  return results.slice(0, 20);
}

/**
 * Reads an artifact file safely from the brain directory.
 * @param {string} brainDir
 * @param {string} conversationId
 * @param {string} fileName
 */
export function readArtifactFile(brainDir, conversationId, fileName) {
  const safeConv = path.basename(conversationId);
  const safeName = path.basename(fileName);
  const absPath = resolveSafePath(path.join(brainDir, safeConv), safeName);
  const stat = fs.statSync(absPath);
  if (!stat.isFile()) throw new Error('Artifact is not a file');
  const ext = path.extname(absPath).toLowerCase();
  const isText = ['.md', '.txt', '.json', '.html', '.svg'].includes(ext);
  return {
    conversationId: safeConv,
    name: safeName,
    ext,
    size: stat.size,
    content: isText ? fs.readFileSync(absPath, 'utf8') : null,
  };
}

/**
 * Searches workspace file and directory paths for @-mention autocomplete.
 * @param {string} rootDir
 * @param {string} query
 * @param {number} [limit]
 */
export function searchWorkspacePaths(rootDir, query = '', limit = 25) {
  const q = String(query || '').trim().toLowerCase();
  const matches = [];

  function walk(currentDir, depth) {
    if (depth > 5 || matches.length >= limit * 3) return;
    let entries;
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const absPath = path.join(currentDir, entry.name);
      const relPath = path.relative(rootDir, absPath).split(path.sep).join('/');
      const type = entry.isDirectory() ? 'dir' : entry.isFile() ? 'file' : null;
      if (!type) continue;
      if (!q || relPath.toLowerCase().includes(q)) {
        matches.push({ path: relPath, name: entry.name, type });
      }
      if (entry.isDirectory()) {
        walk(absPath, depth + 1);
      }
    }
  }

  walk(rootDir, 0);
  matches.sort((a, b) => {
    if (q) {
      const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
    }
    if (a.type !== b.type) return a.type === 'file' ? -1 : 1;
    return a.path.length - b.path.length;
  });
  return matches.slice(0, limit);
}

/**
 * Watches the workspace root for file edits and emits debounced notifications.
 * @param {string} rootDir
 * @param {(filename: string) => void} onChange
 */
export function watchWorkspace(rootDir, onChange) {
  let timer = null;
  let lastFile = '';
  try {
    const watcher = fs.watch(rootDir, { recursive: true }, (_eventType, filename) => {
      if (!filename) return;
      const normalized = String(filename).split(path.sep).join('/');
      const top = normalized.split('/')[0];
      if (IGNORED_DIRS.has(top)) return;
      lastFile = normalized;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        onChange(lastFile);
      }, 250);
    });
    return () => watcher.close();
  } catch {
    return () => {};
  }
}
