import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });

// password_hash is never returned unless a query asks for it with omit: { password_hash: false }
export const prisma = new PrismaClient({ adapter, omit: { user: { password_hash: true } } });
