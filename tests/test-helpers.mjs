import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const requireFromBackend = createRequire(
  new URL('../backend/package.json', import.meta.url),
);
const requireFromFrontend = createRequire(
  new URL('../frontend/package.json', import.meta.url),
);

const dotenv = requireFromBackend('dotenv');
const backendEnvPath = new URL('../backend/.env', import.meta.url);
const parsedBackendEnv = fs.existsSync(backendEnvPath)
  ? dotenv.parse(fs.readFileSync(backendEnvPath, 'utf8'))
  : {};

export const mysql = requireFromBackend('mysql2/promise');
export const sharp = requireFromBackend('sharp');
export const { io } = requireFromFrontend('socket.io-client');

export const API_BASE = process.env.TEST_API_URL || 'http://localhost:4000';
export const SEPAY_TOKEN =
  process.env.SEPAY_WEBHOOK_TOKEN ||
  process.env.SEPAY_PG_SECRET_KEY ||
  parsedBackendEnv.SEPAY_PG_SECRET_KEY ||
  parsedBackendEnv.SEPAY_WEBHOOK_TOKEN ||
  'sepay_live_keochuan_2026';

export const resultsLedger = [];

export function assertCond(condition, stepCode, description, details = '') {
  if (!condition) {
    resultsLedger.push({ stepCode, description, passed: false, details });
    throw new Error(`[FAIL] ${stepCode} — ${description} ${details}`);
  }
  resultsLedger.push({ stepCode, description, passed: true, details });
  console.log(`  [PASS] ${stepCode}: ${description}${details ? ` (${details})` : ''}`);
}

export async function httpJson(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (
    process.env.CI_AUTOMATED_E2E_TOKEN &&
    !headers['x-pactvault-ci-token']
  ) {
    headers['x-pactvault-ci-token'] = process.env.CI_AUTOMATED_E2E_TOKEN;
  }
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  let body = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, ok: res.ok, body };
}

export function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function createSampleArtworkPngBuffer() {
  const svg = `
    <svg width="1200" height="800" xmlns="http://www.w3.org/2000/svg">
      <rect width="1200" height="800" fill="#FAF9F6"/>
      <rect x="80" y="80" width="1040" height="640" rx="24" fill="#141413"/>
      <circle cx="960" cy="220" r="88" fill="#16A34A"/>
      <text x="160" y="420" font-family="Arial, sans-serif" font-size="68" font-weight="bold" fill="#FAF9F6">
        PACTVAULT MASTER ARTWORK 4K
      </text>
      <text x="160" y="500" font-family="Arial, sans-serif" font-size="28" fill="#A8A29E">
        ORIGINAL UNWATERMARKED DELIVERABLE ASSET
      </text>
    </svg>
  `;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export function createMinimalZipBuffer(entryName, contentString) {
  const nameBuf = Buffer.from(entryName, 'utf8');
  const dataBuf = Buffer.from(contentString, 'utf8');
  const localHeader = Buffer.alloc(30 + nameBuf.length);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt32LE(dataBuf.length, 18);
  localHeader.writeUInt32LE(dataBuf.length, 22);
  localHeader.writeUInt16LE(nameBuf.length, 26);
  nameBuf.copy(localHeader, 30);

  const centralOffset = localHeader.length + dataBuf.length;
  const centralHeader = Buffer.alloc(46 + nameBuf.length);
  centralHeader.writeUInt32LE(0x02014b50, 0);
  centralHeader.writeUInt16LE(20, 4);
  centralHeader.writeUInt16LE(20, 6);
  centralHeader.writeUInt32LE(dataBuf.length, 20);
  centralHeader.writeUInt32LE(dataBuf.length, 24);
  centralHeader.writeUInt16LE(nameBuf.length, 28);
  centralHeader.writeUInt32LE(0, 42);
  nameBuf.copy(centralHeader, 46);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(centralHeader.length, 12);
  eocd.writeUInt32LE(centralOffset, 16);

  return Buffer.concat([localHeader, dataBuf, centralHeader, eocd]);
}

export async function waitForBackendReady(timeoutMs = 35000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(`${API_BASE}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((res) => setTimeout(res, 600));
  }
  throw new Error('Backend server did not become ready within timeout');
}

export async function openMySqlConnection() {
  return mysql.createConnection({
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'keochuan_ai',
  });
}
