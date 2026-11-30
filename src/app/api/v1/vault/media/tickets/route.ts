import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { problem } from "@/server/http/problem";
import { guard } from "@/server/http/rate-limit";
import { jsonBody } from "@/server/http/request";
import { presignUpload } from "@/server/media/r2";
import { vaultUser } from "@/server/vault";

const MAX_BYTES = 250 * 1024 * 1024;
const b64 = z.string().regex(/^[A-Za-z0-9+/=_-]+$/);

/**
 * Storage for an already-encrypted file. The server sees only its size: the
 * type, name and contents are sealed inside the bytes and the meta blob.
 */
export async function POST(req: Request) {
  const auth = await vaultUser();
  if ("response" in auth) return auth.response;
  const limited = guard("vault-ticket", auth.user.id, { limit: 60, windowSeconds: 60 });
  if (limited) return limited;
  const parsed = z
    .object({ sizeBytes: z.number().int().positive(), iv: b64.max(40), metaCipher: b64.max(4000), metaIv: b64.max(40) })
    .safeParse(await jsonBody(req));
  if (!parsed.success) return problem.validation(parsed.error);
  if (parsed.data.sizeBytes > MAX_BYTES) return problem.badRequest("That file is too big for the vault (max 250 MB).");

  const media = await db.vaultMedia.create({
    data: { ownerId: auth.user.id, storageKey: `v/${randomUUID()}`, ...parsed.data },
  });
  const url = await presignUpload(media.storageKey, "application/octet-stream");
  return Response.json({ mediaId: media.id, upload: { url, headers: { "Content-Type": "application/octet-stream" } } });
}
