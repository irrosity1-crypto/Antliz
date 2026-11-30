"use client";

/**
 * The vault's cryptography. Runs only in the browser, using WebCrypto.
 *
 *   password ──PBKDF2-SHA256 (600k rounds, random salt)──▶ 64 bytes
 *       ├─ first 32: KEK, the key that wraps the vault key   (never leaves the phone)
 *       └─ last 32:  auth key, proof you know the password   (sent; the server stores only its argon2 hash)
 *
 *   vault key: random AES-256-GCM, made once at setup, stored on the server
 *   only wrapped by the KEK. Every message, photo and video is encrypted with
 *   it, each with a fresh random 96-bit IV.
 *
 * So the server, the database, Cloudflare and GitHub only ever hold ciphertext.
 * Changing the vault password re-wraps the same vault key; nothing is
 * re-encrypted. Forgetting the password loses everything: that is the point.
 */

export const ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: ArrayBuffer | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function random(n: number): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(new ArrayBuffer(n)));
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, 512));
  const kek = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
  return { kek, authKey: toB64(bits.slice(32)) };
}

export type KeyMaterial = { salt: string; iterations: number; wrappedKey: string; wrapIv: string; authKey: string };

async function wrap(vaultKey: CryptoKey, password: string): Promise<KeyMaterial> {
  const salt = random(16);
  const { kek, authKey } = await derive(password, salt, ITERATIONS);
  const raw = await crypto.subtle.exportKey("raw", vaultKey);
  const iv = random(12);
  const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kek, raw);
  return { salt: toB64(salt), iterations: ITERATIONS, wrappedKey: toB64(wrapped), wrapIv: toB64(iv), authKey };
}

/** First-time setup: a brand-new vault key, wrapped under the password. */
export async function createVault(password: string): Promise<{ material: KeyMaterial; key: CryptoKey }> {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  return { material: await wrap(key, password), key };
}

/** Same vault key, new password. */
export function rewrapVault(key: CryptoKey, newPassword: string): Promise<KeyMaterial> {
  return wrap(key, newPassword);
}

/** Step 1 of unlocking: the proof to send, and the KEK kept for step 2. */
export async function proveVault(password: string, saltB64: string, iterations: number) {
  return derive(password, fromB64(saltB64), iterations);
}

/** Step 2: unwrap the vault key the server returned. Fails if the password was wrong. */
export async function unwrapVault(kek: CryptoKey, wrappedKey: string, wrapIv: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(wrapIv) }, kek, fromB64(wrappedKey));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
}

export async function encryptText(key: CryptoKey, text: string): Promise<{ cipher: string; iv: string }> {
  const iv = random(12);
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text));
  return { cipher: toB64(cipher), iv: toB64(iv) };
}

export async function decryptText(key: CryptoKey, cipher: string, iv: string): Promise<string> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(cipher));
  return dec.decode(plain);
}

export type FileMeta = { mime: string; name: string; size: number };

/** A file becomes opaque bytes plus a sealed note of what it really is. */
export async function encryptFile(key: CryptoKey, file: File) {
  const iv = random(12);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await file.arrayBuffer());
  const meta = await encryptText(key, JSON.stringify({ mime: file.type || "application/octet-stream", name: file.name, size: file.size } satisfies FileMeta));
  return { blob: new Blob([data], { type: "application/octet-stream" }), iv: toB64(iv), metaCipher: meta.cipher, metaIv: meta.iv };
}

export async function decryptMeta(key: CryptoKey, metaCipher: string, metaIv: string): Promise<FileMeta> {
  return JSON.parse(await decryptText(key, metaCipher, metaIv)) as FileMeta;
}

export async function decryptFile(key: CryptoKey, bytes: ArrayBuffer, iv: string, mime: string): Promise<Blob> {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, bytes);
  return new Blob([plain], { type: mime });
}
