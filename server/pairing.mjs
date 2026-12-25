import os from 'node:os';
import QRCode from 'qrcode';

/**
 * Discovers the best non-internal IPv4 LAN address for QR pairing.
 * @returns {string | null}
 */
export function detectLanIpv4() {
  const ifaces = os.networkInterfaces();
  const preferredNames = ['wlan0', 'eth0', 'en0', 'ap0'];
  const candidates = [];

  for (const [name, addrs] of Object.entries(ifaces)) {
    if (!Array.isArray(addrs)) continue;
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        candidates.push({
          name,
          address: addr.address,
          priority: preferredNames.includes(name) ? 0 : 1,
        });
      }
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  return candidates[0]?.address ?? null;
}

/**
 * Builds local + LAN pairing URLs and QR codes (UTF-8 terminal + SVG for WebUI).
 * @param {{ host: string, port: number, token: string, noAuth?: boolean }} opts
 */
export async function buildPairingPayload({ host, port, token, noAuth = false }) {
  const suffix = noAuth ? '' : `/?token=${encodeURIComponent(token)}`;
  const localUrl = `http://127.0.0.1:${port}${suffix}`;
  const lanIp = detectLanIpv4();
  const lanEnabled = host === '0.0.0.0' || (host !== '127.0.0.1' && host !== 'localhost');
  const lanUrl = lanIp ? `http://${lanIp}:${port}${suffix}` : null;
  const qrTarget = (lanEnabled && lanUrl) ? lanUrl : localUrl;

  const [qrSvg, qrTerminal] = await Promise.all([
    QRCode.toString(qrTarget, { type: 'svg', margin: 1, width: 220 }),
    QRCode.toString(qrTarget, { type: 'utf8', small: true }),
  ]);

  return {
    localUrl,
    lanUrl,
    lanIp,
    lanEnabled,
    host,
    port,
    qrTarget,
    qrSvg,
    qrTerminal,
  };
}
