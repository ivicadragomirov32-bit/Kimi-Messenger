import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, messagesTable, conversationsTable } from "@workspace/db";
import { eq, count, sql } from "drizzle-orm";
import { requireAdmin, formatUser } from "../middlewares/auth";

const router = Router();

router.get("/admin/stats", requireAdmin, async (req, res) => {
  const [[totalUsersResult], [totalMessagesResult], [totalConversationsResult], [bannedResult], [newUsersResult]] = await Promise.all([
    db.select({ count: count() }).from(usersTable),
    db.select({ count: count() }).from(messagesTable),
    db.select({ count: count() }).from(conversationsTable),
    db.select({ count: count() }).from(usersTable).where(eq(usersTable.isBanned, true)),
    db.select({ count: count() }).from(usersTable).where(
      sql`${usersTable.createdAt} > NOW() - INTERVAL '7 days'`
    ),
  ]);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [activeResult] = await db
    .select({ count: count() })
    .from(usersTable)
    .where(sql`${usersTable.lastSeenAt} > ${todayStart.toISOString()}`);

  res.json({
    totalUsers: totalUsersResult?.count ?? 0,
    totalMessages: totalMessagesResult?.count ?? 0,
    totalConversations: totalConversationsResult?.count ?? 0,
    activeUsersToday: activeResult?.count ?? 0,
    bannedUsers: bannedResult?.count ?? 0,
    newUsersThisWeek: newUsersResult?.count ?? 0,
  });
});

router.get("/admin/users", requireAdmin, async (req, res) => {
  const users = await db.select().from(usersTable).orderBy(usersTable.createdAt);

  res.json({
    users: users.map(formatUser),
    total: users.length,
    page: 1,
    limit: users.length,
  });
});

router.patch("/admin/users/:userId", requireAdmin, async (req, res) => {
  const userId = Number(req.params.userId);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  type UserUpdate = {
    role?: "user" | "admin";
    isBanned?: boolean;
    displayName?: string;
  };

  const updates: UserUpdate = {};
  if (req.body.role === "user" || req.body.role === "admin") {
    updates.role = req.body.role;
  }
  if (typeof req.body.isBanned === "boolean") {
    updates.isBanned = req.body.isBanned;
  }
  if (typeof req.body.displayName === "string") {
    updates.displayName = req.body.displayName;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No updates provided" });
    return;
  }

  const [user] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, userId))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUser(user));
});

router.delete("/admin/users/:userId", requireAdmin, async (req, res) => {
  const userId = Number(req.params.userId);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  if (userId === req.user!.id) {
    res.status(400).json({ error: "Cannot delete yourself" });
    return;
  }

  await db.delete(usersTable).where(eq(usersTable.id, userId));

  res.json({ message: "User deleted" });
});

export default router;
