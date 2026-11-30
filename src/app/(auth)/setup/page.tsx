import { redirect } from "next/navigation";
import { SetupForm } from "@/components/auth/SetupForm";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function Setup() {
  if ((await db.user.count()) > 0) redirect("/signin");
  return <SetupForm />;
}
