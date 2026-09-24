import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, or, and, desc, count } from 'drizzle-orm';
import { AppNotification } from '../../../src/types.ts';

export function mapNotificationRow(
  row: typeof schema.notifications.$inferSelect
): AppNotification {
  return {
    id: row.id,
    recipient_user_id: row.recipientUserId,
    recipient_faculty_id: row.recipientFacultyId || undefined,
    type: row.type as any,
    title: row.title,
    message: row.message,
    attendance_session_id: row.attendanceSessionId || undefined,
    is_read: row.isRead,
    created_at: row.createdAt.toISOString(),
    metadata: (row.metadata as any) || undefined,
  };
}

/**
 * Retrieves notifications strictly scoped to the authenticated user or their faculty ID.
 * Never exposes another user's notifications.
 */
export async function getNotificationsForUserFromPg(
  userId: string,
  facultyId?: string
): Promise<AppNotification[]> {
  const pg = getDb();
  const recipientCondition = facultyId
    ? or(
        eq(schema.notifications.recipientUserId, userId),
        eq(schema.notifications.recipientFacultyId, facultyId)
      )
    : eq(schema.notifications.recipientUserId, userId);

  const rows = await pg
    .select()
    .from(schema.notifications)
    .where(recipientCondition)
    .orderBy(desc(schema.notifications.createdAt));

  return rows.map(mapNotificationRow);
}

/**
 * Counts unread notifications strictly scoped to the authenticated user.
 */
export async function getUnreadNotificationCountFromPg(
  userId: string,
  facultyId?: string
): Promise<number> {
  const pg = getDb();
  const recipientCondition = facultyId
    ? or(
        eq(schema.notifications.recipientUserId, userId),
        eq(schema.notifications.recipientFacultyId, facultyId)
      )
    : eq(schema.notifications.recipientUserId, userId);

  const [res] = await pg
    .select({ total: count() })
    .from(schema.notifications)
    .where(and(recipientCondition, eq(schema.notifications.isRead, false)));

  return Number(res?.total || 0);
}

/**
 * Creates a notification in PostgreSQL.
 */
export async function createNotificationInPg(data: {
  recipientUserId: string;
  recipientFacultyId?: string;
  type: string;
  title: string;
  message: string;
  attendanceSessionId?: string;
  metadata?: any;
}): Promise<void> {
  const pg = getDb();
  await pg.insert(schema.notifications).values({
    id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    recipientUserId: data.recipientUserId,
    recipientFacultyId: data.recipientFacultyId || null,
    type: data.type,
    title: data.title,
    message: data.message,
    attendanceSessionId: data.attendanceSessionId || null,
    isRead: false,
    metadata: data.metadata || null,
    createdAt: new Date(),
  });
}
