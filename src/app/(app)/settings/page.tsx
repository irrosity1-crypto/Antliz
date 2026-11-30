import { ShieldCheck } from "lucide-react";
import { AppSetup } from "@/components/shell/AppSetup";
import { AvatarPicker } from "@/components/settings/AvatarPicker";
import { PageTitle } from "@/components/shell/PageTitle";
import { NotificationsCard, PasswordForm, ProfileForm, SignOut } from "@/components/settings/SettingsForms";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { me } = await requirePair();
  const couple = await db.couple.findUnique({ where: { id: 1 } });
  return (
    <>
      <PageTitle title="Settings" subtitle={`Signed in as @${me.username}`} />
      <AvatarPicker name={me.displayName} avatarId={me.avatarId} />
      <AppSetup compact />
      <ProfileForm displayName={me.displayName} togetherSince={couple?.togetherSince?.toISOString().slice(0, 10) ?? null} />
      <NotificationsCard />
      <PasswordForm />
      <section className="flex gap-3 rounded-3xl bg-nebula-50 p-5 text-body-sm text-nebula-700">
        <ShieldCheck className="shrink-0" size={20} />
        <p>
          Only two accounts can ever exist. Search engines are told never to index this site. The vault is end-to-end
          encrypted: its password never leaves your phone, and the server stores only scrambled bytes.
        </p>
      </section>
      <SignOut />
    </>
  );
}
