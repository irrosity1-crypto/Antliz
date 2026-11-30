import { z } from "zod";

export const PLAN_CATEGORIES = ["date", "trip", "anniversary", "birthday", "event", "other"] as const;

export const PlanFields = z.object({
  title: z.string().trim().min(1).max(120),
  notes: z.string().trim().max(3000).optional(),
  category: z.enum(PLAN_CATEGORIES).default("date"),
  startsAt: z.string().datetime({ offset: true }),
  allDay: z.boolean().default(false),
  location: z.string().trim().max(160).optional(),
});
