import { superadminCredentials } from './config.ts';
import type { Prisma } from './generated/prisma/client.ts';
import { hashPassword } from './password.ts';

export async function bootstrapSuperadmin(db: Prisma.TransactionClient, env: NodeJS.ProcessEnv) {
  const credentials = superadminCredentials(env);
  if (!credentials) return;
  const { identifier, normalizedIdentifier, password } = credentials;
  const where = { normalizedIdentifier };
  const select = { isSuperadmin: true };
  let account = await db.user.findUnique({ where, select });
  if (!account) {
    const passwordHash = await hashPassword(password);
    await db.user.createMany({
      data: [{ identifier, normalizedIdentifier, passwordHash, isSuperadmin: true }],
      skipDuplicates: true,
    });
    account = await db.user.findUniqueOrThrow({ where, select });
  }
  if (!account.isSuperadmin) {
    throw new Error('SUPERADMIN_USERNAME belongs to a regular account. Choose an unused username.');
  }
}
