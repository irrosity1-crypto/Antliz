import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/SignInForm";
import { getSessionUser } from "@/server/auth/session";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function SignIn() {
  if ((await db.user.count()) === 0) redirect("/setup");
  if (await getSessionUser()) redirect("/home");
  return <SignInForm />;
}
