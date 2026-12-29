import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// One client per process; reused across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Online, the database's pooled address shares a few connections among many requests; DATABASE_URL
// (direct) is kept for migrations. Locally only DATABASE_URL is set.
const connectionString = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
