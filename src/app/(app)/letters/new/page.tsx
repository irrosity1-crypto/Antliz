import { LetterForm } from "@/components/letters/LetterForm";
import { PageTitle } from "@/components/shell/PageTitle";
import { requirePair } from "@/server/auth/guard";

export const metadata = { title: "Write a letter" };

export default async function NewLetter() {
  const { partner } = await requirePair();
  return (
    <>
      <PageTitle title="Write a letter" subtitle="Sealed until the day you choose." />
      <LetterForm partnerName={partner?.displayName ?? "you"} />
    </>
  );
}
