import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface VapidKeyPair {
  publicKeyBase64Url: string;
  privateKeyJwk: crypto.JsonWebKey;
}

function toBase64Url(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(str: string): Buffer {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64');
}

function hkdfExtractAndExpand(
  salt: Buffer,
  ikm: Buffer,
  info: Buffer,
  length: number,
): Buffer {
  return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, length));
}

let cachedVapidKeys: VapidKeyPair | null = null;

export function getOrGenerateVapidKeys(): VapidKeyPair {
  if (cachedVapidKeys) return cachedVapidKeys;

  const storageDir = path.join(process.cwd(), 'storage');
  fs.mkdirSync(storageDir, { recursive: true });
  const keyFile = path.join(storageDir, 'vapid-keys.json');

  if (fs.existsSync(keyFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
      if (parsed?.publicKeyBase64Url && parsed?.privateKeyJwk) {
        cachedVapidKeys = parsed;
        return parsed;
      }
    } catch {
      // regenerate cleanly below
    }
  }

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'prime256v1',
  });
  const pubJwk = publicKey.export({ format: 'jwk' });
  const privJwk = privateKey.export({ format: 'jwk' });

  const xBuf = fromBase64Url(String(pubJwk.x));
  const yBuf = fromBase64Url(String(pubJwk.y));
  const uncompressedPub = Buffer.concat([Buffer.from([0x04]), xBuf, yBuf]);

  cachedVapidKeys = {
    publicKeyBase64Url: toBase64Url(uncompressedPub),
    privateKeyJwk: privJwk,
  };
  fs.writeFileSync(keyFile, JSON.stringify(cachedVapidKeys, null, 2), 'utf8');
  return cachedVapidKeys;
}

export function buildVapidAuthorizationHeader(
  endpointUrl: string,
  subject = process.env.VAPID_SUBJECT || 'mailto:bot@pactvault.vn',
): string {
  const keys = getOrGenerateVapidKeys();
  const parsed = new URL(endpointUrl);
  const audience = `${parsed.protocol}//${parsed.host}`;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const headerB64 = toBase64Url(
    Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })),
  );
  const payloadB64 = toBase64Url(
    Buffer.from(JSON.stringify({ aud: audience, exp, sub: subject })),
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const privKeyObj = crypto.createPrivateKey({
    key: keys.privateKeyJwk,
    format: 'jwk',
  });
  const sigRaw = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privKeyObj,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${signingInput}.${toBase64Url(sigRaw)}`;
  return `vapid t=${jwt}, k=${keys.publicKeyBase64Url}`;
}

export function encryptWebPushAes128Gcm(
  payloadJson: string,
  p256dhBase64Url: string,
  authBase64Url: string,
): Buffer {
  const clientPub = fromBase64Url(p256dhBase64Url);
  const authSecret = fromBase64Url(authBase64Url);
  const salt = crypto.randomBytes(16);

  const serverEcdh = crypto.createECDH('prime256v1');
  const serverPub = serverEcdh.generateKeys();
  const sharedSecret = serverEcdh.computeSecret(clientPub);

  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    clientPub,
    serverPub,
  ]);
  const ikm = hkdfExtractAndExpand(authSecret, sharedSecret, keyInfo, 32);
  const cek = hkdfExtractAndExpand(
    salt,
    ikm,
    Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'),
    16,
  );
  const nonce = hkdfExtractAndExpand(
    salt,
    ikm,
    Buffer.from('Content-Encoding: nonce\0', 'utf8'),
    12,
  );

  const plainWithDelimiter = Buffer.concat([
    Buffer.from(payloadJson, 'utf8'),
    Buffer.from([0x02]),
  ]);

  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([
    cipher.update(plainWithDelimiter),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([serverPub.length]);

  return Buffer.concat([salt, rsBuf, idLenBuf, serverPub, encrypted]);
}

export async function dispatchVapidWebPush(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payloadObj: Record<string, any>,
): Promise<{ delivered: boolean; statusCode: number; expired: boolean }> {
  const bodyBuf = encryptWebPushAes128Gcm(
    JSON.stringify(payloadObj),
    subscription.p256dh,
    subscription.auth,
  );
  const authHeader = buildVapidAuthorizationHeader(subscription.endpoint);

  const resp = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: '86400',
      Urgency: payloadObj.priority === 'CRITICAL' ? 'high' : 'normal',
    },
    body: new Uint8Array(bodyBuf),
  });

  return {
    delivered: resp.status >= 200 && resp.status < 300,
    statusCode: resp.status,
    expired: resp.status === 404 || resp.status === 410,
  };
}
