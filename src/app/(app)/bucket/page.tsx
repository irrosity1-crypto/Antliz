import { BucketList } from "@/components/bucket/BucketList";
import { PageTitle } from "@/components/shell/PageTitle";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";

export const metadata = { title: "Bucket list" };

export default async function BucketPage() {
  const { me, partner } = await requirePair();
  const items = await db.bucketItem.findMany({ orderBy: [{ doneAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }] });
  const names: Record<string, string> = { [me.id]: "You", ...(partner ? { [partner.id]: partner.displayName } : {}) };
  const done = items.filter((i) => i.doneAt).length;
  return (
    <>
      <PageTitle title="Bucket list" subtitle={items.length ? `${done} of ${items.length} done together` : "Everything we want to do, together."} />
      <BucketList
        items={items.map((i) => ({
          id: i.id,
          text: i.text,
          emoji: i.emoji,
          doneAt: i.doneAt?.toISOString() ?? null,
          doneBy: i.doneById ? names[i.doneById] ?? null : null,
        }))}
      />
    </>
  );
}
