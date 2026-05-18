import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, messagesTable, messageReactionsTable, conversationParticipantsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, formatUser, formatUserPublic } from "../middlewares/auth";

const router = Router();

router.patch("/users/me", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  type ProfileUpdate = { displayName?: string; bio?: string; avatarUrl?: string; };
  const updates: ProfileUpdate = {};

  if (typeof req.body.displayName === "string" && req.body.displayName.trim()) {
    updates.displayName = req.body.displayName.trim();
  }
  if (typeof req.body.bio === "string") {
    updates.bio = req.body.bio.trim() || null as unknown as string;
  }
  if (typeof req.body.avatarUrl === "string") {
    updates.avatarUrl = req.body.avatarUrl.trim() || null as unknown as string;
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No updates provided" });
    return;
  }

  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(formatUser(user));
});

router.patch("/users/me/status", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const { isOnline } = req.body;
  await db.update(usersTable)
    .set({ isOnline: !!isOnline, lastSeenAt: new Date() })
    .where(eq(usersTable.id, userId));
  res.json({ message: "Status updated" });
});

router.patch("/users/me/mood", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const mood = req.body.mood != null ? String(req.body.mood).trim().slice(0, 100) : null;
  const [user] = await db.update(usersTable)
    .set({ mood: mood || null })
    .where(eq(usersTable.id, userId))
    .returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json(formatUser(user));
});

router.post("/conversations/:conversationId/messages/:messageId/react", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  const messageId = Number(req.params.messageId);
  const emoji = String(req.body.emoji ?? "").trim();

  if (!emoji) {
    res.status(400).json({ error: "Emoji required" });
    return;
  }

  const participant = await db
    .select()
    .from(conversationParticipantsTable)
    .where(and(
      eq(conversationParticipantsTable.conversationId, conversationId),
      eq(conversationParticipantsTable.userId, userId)
    ))
    .limit(1);

  if (participant.length === 0) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.insert(messageReactionsTable).values({ messageId, userId, emoji }).onConflictDoNothing();
  const reactions = await db.select().from(messageReactionsTable).where(eq(messageReactionsTable.messageId, messageId));

  res.json(reactions);
});

router.delete("/conversations/:conversationId/messages/:messageId/react", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const messageId = Number(req.params.messageId);
  const emoji = String(req.body.emoji ?? "").trim();

  await db.delete(messageReactionsTable).where(
    and(eq(messageReactionsTable.messageId, messageId), eq(messageReactionsTable.userId, userId), eq(messageReactionsTable.emoji, emoji))
  );

  const reactions = await db.select().from(messageReactionsTable).where(eq(messageReactionsTable.messageId, messageId));
  res.json(reactions);
});

router.get("/conversations/:conversationId/messages/:messageId/reactions", requireAuth, async (req, res) => {
  const messageId = Number(req.params.messageId);
  const reactions = await db.select().from(messageReactionsTable).where(eq(messageReactionsTable.messageId, messageId));
  res.json(reactions);
});

router.get("/conversations/:conversationId/messages/search", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  const q = String(req.query.q ?? "").trim();

  if (!q) { res.json([]); return; }

  const participant = await db
    .select()
    .from(conversationParticipantsTable)
    .where(and(eq(conversationParticipantsTable.conversationId, conversationId), eq(conversationParticipantsTable.userId, userId)))
    .limit(1);

  if (participant.length === 0) { res.status(403).json({ error: "Forbidden" }); return; }

  const messages = await db.select().from(messagesTable)
    .where(and(
      eq(messagesTable.conversationId, conversationId),
      sql`LOWER(${messagesTable.content}) LIKE LOWER(${'%' + q + '%'})`
    ))
    .limit(20);

  res.json(messages);
});

export default router;
