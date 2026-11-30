import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";

/** For server components: the signed-in person, or off to sign in. */
export const requireUser = cache(async function requireUser(): Promise<User> {
  const auth = await getSessionUser();
  if (!auth) redirect("/signin");
  return auth.user;
});

/**
 * The two of you, as seen from whoever is signed in. There are only ever two
 * accounts, so "the partner" is simply the other one.
 */
export const requirePair = cache(async function requirePair(): Promise<{
  me: User;
  partner: User | null;
}> {
  const me = await requireUser();
  const partner = await db.user.findFirst({ where: { id: { not: me.id } } });
  return { me, partner };
});

/** For route handlers: the user, or a 401 response to return as-is. */
export async function apiUser(): Promise<{ user: User } | { response: Response }> {
  const auth = await getSessionUser();
  if (!auth) return { response: problem.unauthorized() };
  return { user: auth.user };
}

export async function partnerOf(userId: string): Promise<User | null> {
  return db.user.findFirst({ where: { id: { not: userId } } });
}
