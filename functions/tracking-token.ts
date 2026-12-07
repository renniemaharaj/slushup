import { trackingPath } from '../src/lib/application/programme.ts';

const encoder = new TextEncoder();

export async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest).toHex();
}

function trackingKey(secret: string | undefined) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(secret)) {
    throw new Error('Tracking key unavailable');
  }

  return crypto.subtle.importKey('raw', Uint8Array.fromHex(secret), 'AES-GCM', false, [
    'encrypt',
    'decrypt'
  ]);
}

export async function issueTrackingToken(secret: string | undefined, reference: string) {
  const token = crypto.getRandomValues(new Uint8Array(32)).toHex();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(reference) },
    await trackingKey(secret),
    encoder.encode(token)
  );

  return {
    token,
    hash: await sha256(token),
    cipher: iv.toHex() + new Uint8Array(ciphertext).toHex()
  };
}

export async function decryptTrackingToken(
  secret: string | undefined,
  reference: string,
  cipher: string
) {
  const data = Uint8Array.fromHex(cipher);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: data.slice(0, 12), additionalData: encoder.encode(reference) },
    await trackingKey(secret),
    data.slice(12)
  );

  return new TextDecoder().decode(plaintext);
}

export function trackingUrl(origin: string, token: string) {
  return new URL(trackingPath + '#' + token, origin).href;
}
