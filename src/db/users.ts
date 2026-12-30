import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export interface SafeDbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'admin' | 'player';
  createdAt: Date;
}

export type DbUser = SafeDbUser;

export const OWNER_ADMIN_EMAIL = 'www.aqverion@gmail.com';

function toSafeUser(row: typeof users.$inferSelect): SafeDbUser {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    role: row.role === 'admin' ? 'admin' : 'player',
    createdAt: row.createdAt,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
): Promise<SafeDbUser> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing[0]) {
      const needsAdminUpgrade =
        normalizedEmail === OWNER_ADMIN_EMAIL && existing[0].role !== 'admin';
      const updated = await db
        .update(users)
        .set({
          email: normalizedEmail || existing[0].email,
          displayName: displayName ?? existing[0].displayName,
          role: needsAdminUpgrade ? 'admin' : existing[0].role,
        })
        .where(eq(users.uid, uid))
        .returning();
      return toSafeUser(updated[0]!);
    }

    // Strictly restrict automatic admin access to the owner email only
    const role = normalizedEmail === OWNER_ADMIN_EMAIL ? 'admin' : 'player';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail || sql`${users.email}`,
          displayName: displayName ?? sql`${users.displayName}`,
        },
      })
      .returning();

    return toSafeUser(inserted[0]!);
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to load user profile right now.', { cause: error });
  }
}

export async function getUserByEmailWithSecret(email: string) {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.email, normalized))
    .limit(1);
  return rows[0] ?? null;
}

export async function getUserById(id: number): Promise<SafeDbUser | null> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return rows[0] ? toSafeUser(rows[0]) : null;
}

export async function createEmailUser(
  email: string,
  displayName: string,
  passwordHash: string,
): Promise<SafeDbUser> {
  const normalized = email.trim().toLowerCase();
  const role = normalized === OWNER_ADMIN_EMAIL ? 'admin' : 'player';
  const uid = `email:${normalized}`;
  const [inserted] = await db
    .insert(users)
    .values({
      uid,
      email: normalized,
      displayName: displayName.trim(),
      passwordHash,
      role,
    })
    .returning();
  return toSafeUser(inserted!);
}

export async function listUsers(): Promise<SafeDbUser[]> {
  try {
    const rows = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users);
    return rows.map((row) => ({
      ...row,
      role: row.role === 'admin' ? 'admin' : 'player',
    }));
  } catch (error) {
    console.error('Failed to list users:', error);
    throw new Error('Unable to load users right now.', { cause: error });
  }
}

export async function updateUserRole(id: number, role: 'admin' | 'player'): Promise<SafeDbUser | null> {
  try {
    const [updated] = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, id))
      .returning();
    return updated ? toSafeUser(updated) : null;
  } catch (error) {
    console.error('Failed to update user role:', error);
    throw new Error('Unable to update user role right now.', { cause: error });
  }
}
