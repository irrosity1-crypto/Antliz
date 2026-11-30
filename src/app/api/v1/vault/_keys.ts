import { z } from "zod";

const b64 = z.string().regex(/^[A-Za-z0-9+/=_-]+$/).max(400);

/** What the browser sends when it sets or changes the vault password. */
export const KeyMaterial = z.object({
  salt: b64,
  iterations: z.number().int().min(300_000).max(5_000_000),
  wrappedKey: b64,
  wrapIv: b64,
  authKey: b64,
});
