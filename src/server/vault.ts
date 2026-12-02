import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { Prisma, User } from "@prisma/client";
import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import type { VaultMessage } from "@/lib/types";

/**
 * The vault's server half.
 *
 * What it knows: a hash of an "auth key" derived from the vault password, and
 * the vault's data key *wrapped* (AES-GCM encrypted) under a different key
 * derived from that same password. What it never sees: the password, the
 * unwrapped data key, or any plaintext. Proving the password earns a short
 * vault session; only then will it hand over the wrapped key and ciphertext.
 */

export const VAULT_COOKIE = "az_vault";
const VAULT_SESSION_MS = 15 * 60 * 1000;
export const MAX_FAILURES = 5;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function openVaultSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + VAULT_SESSION_MS);
  await db.vaultSession.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
  await db.vaultSession.create({ data: { userId, tokenHash: hash(token), expiresAt } });
  const jar = await cookies();
  jar.set(VAULT_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/v1/vault",
    expires: expiresAt,
  });
}

export async function closeVaultSession(userId: string): Promise<void> {
  await db.vaultSession.deleteMany({ where: { userId } });
  const jar = await cookies();
  jar.set(VAULT_COOKIE, "", { path: "/api/v1/vault", expires: new Date(0) });
}

/** Signed in *and* unlocked within the last 15 minutes, or a response to return. */
export async function vaultUser(): Promise<{ user: User } | { response: Response }> {
  const auth = await getSessionUser();
  if (!auth) return { response: problem.unauthorized() };
  const jar = await cookies();
  const token = jar.get(VAULT_COOKIE)?.value;
  if (!token) return { response: problem.forbidden("The vault is locked.") };
  const session = await db.vaultSession.findUnique({ where: { tokenHash: hash(token) } });
  if (!session || session.userId !== auth.user.id || session.expiresAt < new Date()) {
    return { response: problem.forbidden("The vault is locked.") };
  }
  // Sliding: in use, it stays open; left alone for 15 minutes, it shuts. The
  // phone itself locks much sooner (2 minutes idle, or leaving the app).
  if (session.expiresAt.getTime() - Date.now() < VAULT_SESSION_MS - 60_000) {
    const expiresAt = new Date(Date.now() + VAULT_SESSION_MS);
    await db.vaultSession.update({ where: { id: session.id }, data: { expiresAt } });
    jar.set(VAULT_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/api/v1/vault",
      expires: expiresAt,
    });
  }
  return { user: auth.user };
}

export const vaultInclude = {
  media: { where: { status: "READY", deletedAt: null }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.VaultMessageInclude;

type Row = Prisma.VaultMessageGetPayload<{ include: typeof vaultInclude }>;

export function toVaultDto(row: Row, viewerId: string): VaultMessage {
  const hidden = row.hiddenFor.includes(viewerId);
  const gone = hidden || row.deletedAt !== null || row.consumedAt !== null;
  return {
    id: row.id,
    seq: row.seq,
    authorId: row.authorId,
    cipher: gone ? null : row.cipher,
    iv: gone ? null : row.iv,
    viewOnce: row.viewOnce,
    consumed: row.consumedAt !== null,
    media: gone
      ? []
      : row.media.map((m) => ({ id: m.id, iv: m.iv, metaCipher: m.metaCipher, metaIv: m.metaIv, sizeBytes: m.sizeBytes })),
    createdAt: row.createdAt.toISOString(),
    deleted: row.deletedAt !== null,
    hidden,
    replyToId: row.replyToId,
  };
}
