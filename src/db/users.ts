import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { users } from './schema.ts';

export type DbUser = typeof users.$inferSelect;

const OWNER_ADMIN_EMAIL = 'www.aqverion@gmail.com';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
): Promise<DbUser> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing[0]) {
      const needsAdminUpgrade =
        email.toLowerCase() === OWNER_ADMIN_EMAIL && existing[0].role !== 'admin';
      const updated = await db
        .update(users)
        .set({
          email: email || existing[0].email,
          displayName: displayName ?? existing[0].displayName,
          role: needsAdminUpgrade ? 'admin' : existing[0].role,
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0]!;
    }

    // First user registered or owner email receives admin role
    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users);
    const isFirstUser = (countRows[0]?.count ?? 0) === 0;
    const role =
      isFirstUser || email.toLowerCase() === OWNER_ADMIN_EMAIL ? 'admin' : 'player';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || sql`${users.email}`,
          displayName: displayName ?? sql`${users.displayName}`,
        },
      })
      .returning();

    return inserted[0]!;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to load user profile right now.', { cause: error });
  }
}

export async function listUsers() {
  try {
    return await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users);
  } catch (error) {
    console.error('Failed to list users:', error);
    throw new Error('Unable to load users right now.', { cause: error });
  }
}

export async function updateUserRole(id: number, role: 'admin' | 'player') {
  try {
    const [updated] = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update user role:', error);
    throw new Error('Unable to update user role right now.', { cause: error });
  }
}
