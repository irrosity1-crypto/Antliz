import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function Root() {
  if ((await db.user.count()) === 0) redirect("/setup");
  redirect((await getSessionUser()) ? "/home" : "/signin");
}
