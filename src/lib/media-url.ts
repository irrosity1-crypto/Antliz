import type { MediaRef } from "@/lib/types";

type Row = { id: string; mime: string; width: number | null; height: number | null };

export function mediaRef(row: Row): MediaRef {
  return {
    id: row.id,
    mime: row.mime,
    url: `/api/v1/media/${row.id}`,
    width: row.width,
    height: row.height,
  };
}
