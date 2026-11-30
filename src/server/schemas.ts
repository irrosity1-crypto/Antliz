import { z } from "zod";

export const PLAN_CATEGORIES = [
  "date", "trip", "anniversary", "birthday", "event", "other",
  "shopping", "food", "movie", "church", "sport", "study", "chill",
] as const;

/** Fields a plan has. No defaults here: an edit must only touch what it sends. */
export const PlanFieldsBase = z.object({
  title: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(3000).optional(),
  category: z.enum(PLAN_CATEGORIES),
  startsAt: z.string().datetime({ offset: true }),
  allDay: z.boolean(),
  location: z.string().trim().max(160).optional(),
});

/** Creating a plan: the same fields, with sensible defaults. */
export const PlanFields = PlanFieldsBase.extend({
  category: z.enum(PLAN_CATEGORIES).default("other"),
  allDay: z.boolean().default(false),
});
