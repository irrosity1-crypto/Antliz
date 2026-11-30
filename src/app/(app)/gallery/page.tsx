import { Gallery } from "@/components/gallery/Gallery";
import { requirePair } from "@/server/auth/guard";
import { db } from "@/server/db";
import { mediaRef } from "@/lib/media-url";
import type { GalleryEntry } from "@/lib/types";

export const metadata = { title: "Gallery" };

export default async function GalleryPage() {
  await requirePair();
  const rows = await db.galleryItem.findMany({
    where: { media: { deletedAt: null, status: "READY" } },
    include: { media: true },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const items: GalleryEntry[] = rows.map((r) => ({
    id: r.id,
    media: mediaRef(r.media),
    favorite: r.favorite,
    album: r.album,
    caption: r.caption,
    addedById: r.addedById,
    createdAt: r.createdAt.toISOString(),
  }));
  return <Gallery items={items} />;
}
