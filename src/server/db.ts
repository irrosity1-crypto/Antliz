import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

// Interactive-transaction options for multi-write transactions. Neon's
// per-query network latency makes Prisma's 5s default too tight.
export const TX_OPTS = { timeout: 15000, maxWait: 10000 } as const;
