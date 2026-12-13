import './env.ts';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';
import { databaseUrl } from './config.ts';

export function connectDatabase() {
  const adapter = new PrismaPg({
    connectionString: databaseUrl(process.env.DATABASE_URL),
    max: process.env.VERCEL ? 3 : 10,
    connectionTimeoutMillis: 10000,
    query_timeout: 10000,
  });
  return new PrismaClient({ adapter });
}
