import { VaultGate } from "@/components/vault/VaultGate";
import { requirePair } from "@/server/auth/guard";

export const metadata = { title: "Vault" };

export default async function VaultPage() {
  const { me, partner } = await requirePair();
  return <VaultGate me={{ id: me.id, displayName: me.displayName }} partnerName={partner?.displayName ?? "Them"} partnerAvatarId={partner?.avatarId} />;
}
