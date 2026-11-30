import type { Game } from "@prisma/client";
import type { GameDto } from "@/lib/games";

export function gameDto(g: Game): GameDto {
  return {
    id: g.id,
    kind: g.kind as GameDto["kind"],
    createdById: g.createdById,
    status: g.status as GameDto["status"],
    state: g.state as unknown as GameDto["state"],
    updatedAt: g.updatedAt.toISOString(),
  };
}
