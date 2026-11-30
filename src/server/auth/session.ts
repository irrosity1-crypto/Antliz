import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { Session, User } from "@prisma/client";
import { db } from "@/server/db";

export const SESSION_COOKIE = "az_session";

const SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000;
const RENEW_BELOW_MS = 15 * 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  userId: string,
  meta: { ip?: string; userAgent?: string },
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 400),
    },
  });
  return { token, expiresAt };
}

export async function validateSession(
  token: string,
): Promise<{ user: User; session: Session } | null> {
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }

  const now = Date.now();
  const needsRenewal = session.expiresAt.getTime() - now < RENEW_BELOW_MS;
  const needsTouch = now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS;
  if (needsRenewal || needsTouch) {
    await db.session.update({
      where: { id: session.id },
      data: {
        lastSeenAt: new Date(),
        ...(needsRenewal ? { expiresAt: new Date(now + SESSION_TTL_MS) } : {}),
      },
    });
  }
  const { user, ...rest } = session;
  return { user, session: rest };
}

export async function revokeSession(token: string): Promise<void> {
  await db.session.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await db.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<{ user: User; session: Session } | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSession(token);
}
