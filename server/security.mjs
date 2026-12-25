import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates or reads the WebUI session token used to guard local bridge endpoints.
 * @returns {string}
 */
export function resolveSessionToken() {
  const fromEnv = process.env.ANTIGRAVITY_WEBUI_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  return crypto.randomBytes(20).toString('hex');
}

/**
 * Parses HTTP Cookie headers into a plain key-value object.
 * @param {string | undefined} cookieHeader
 * @returns {Record<string, string>}
 */
export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

/**
 * Verifies a request carries a valid session token via header, query param, or cookie.
 * @param {import('node:http').IncomingMessage} req
 * @param {URL} url
 * @param {string} expectedToken
 * @returns {boolean}
 */
export function isAuthorized(req, url, expectedToken) {
  if (process.env.ANTIGRAVITY_WEBUI_NO_AUTH === '1') return true;
  const authHeader = req.headers.authorization;
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = typeof req.headers['x-webui-token'] === 'string'
    ? req.headers['x-webui-token'].trim()
    : '';
  const queryToken = url.searchParams.get('token')?.trim() ?? '';
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies.agy_webui_token ?? '';
  const candidate = bearer || headerToken || queryToken || cookieToken;
  if (!candidate || candidate.length !== expectedToken.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(expectedToken));
}

/**
 * Resolves a relative path inside rootDir and guarantees it cannot escape via .. or symlinks.
 * @param {string} rootDir
 * @param {string} relPath
 * @returns {string}
 */
export function resolveSafePath(rootDir, relPath) {
  const normalizedRoot = fs.realpathSync(path.resolve(rootDir));
  const cleaned = String(relPath ?? '').replace(/^\/+/, '');
  const candidate = path.resolve(normalizedRoot, cleaned);
  const rel = path.relative(normalizedRoot, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    const err = new Error('Path escapes allowed root directory');
    err.statusCode = 403;
    throw err;
  }
  if (fs.existsSync(candidate)) {
    const realCandidate = fs.realpathSync(candidate);
    const realRel = path.relative(normalizedRoot, realCandidate);
    if (realRel.startsWith('..') || path.isAbsolute(realRel)) {
      const err = new Error('Symlink escapes allowed root directory');
      err.statusCode = 403;
      throw err;
    }
    return realCandidate;
  }
  return candidate;
}

/**
 * Sends a JSON HTTP response.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} payload
 * @param {Record<string, string>} [extraHeaders]
 */
export function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Reads and parses a JSON request body up to maxBytes.
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<any>}
 */
export async function readJsonBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Request body exceeds limit');
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  return JSON.parse(text);
}
