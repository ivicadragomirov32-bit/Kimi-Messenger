import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, conversationsTable, conversationParticipantsTable, messagesTable } from "@workspace/db";
import { sendBotReply } from "./bot";
import { eq, and, or, desc, inArray } from "drizzle-orm";
import { requireAuth, formatUserPublic } from "../middlewares/auth";

const router = Router();

async function getConversationWithDetails(conversationId: number, currentUserId: number) {
  const participants = await db
    .select({ userId: conversationParticipantsTable.userId, lastReadAt: conversationParticipantsTable.lastReadAt })
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.conversationId, conversationId));

  const userIds = participants.map((p) => p.userId);
  if (userIds.length === 0) return null;

  const users = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.id, userIds));

  const [lastMsg] = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(1);

  const [conv] = await db
    .select()
    .from(conversationsTable)
    .where(eq(conversationsTable.id, conversationId))
    .limit(1);

  if (!conv) return null;

  const myParticipant = participants.find((p) => p.userId === currentUserId);
  const lastReadAt = myParticipant?.lastReadAt ?? new Date(0);

  const unreadMessages = lastMsg && lastMsg.createdAt > lastReadAt && lastMsg.senderId !== currentUserId ? 1 : 0;

  const senderUser = lastMsg ? users.find((u) => u.id === lastMsg.senderId) : undefined;

  return {
    id: conv.id,
    createdAt: conv.createdAt.toISOString(),
    participants: users.map(formatUserPublic),
    unreadCount: unreadMessages,
    lastMessage: lastMsg && !lastMsg.isDeleted ? {
      id: lastMsg.id,
      conversationId: lastMsg.conversationId,
      senderId: lastMsg.senderId,
      content: lastMsg.content,
      sender: senderUser ? formatUserPublic(senderUser) : undefined,
      isDeleted: lastMsg.isDeleted,
      createdAt: lastMsg.createdAt.toISOString(),
    } : undefined,
  };
}

router.get("/conversations", requireAuth, async (req, res) => {
  const userId = req.user!.id;

  const myParticipations = await db
    .select()
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.userId, userId));

  const conversationIds = myParticipations.map((p) => p.conversationId);
  if (conversationIds.length === 0) {
    res.json([]);
    return;
  }

  const conversations = await Promise.all(
    conversationIds.map((id) => getConversationWithDetails(id, userId))
  );

  const sorted = conversations
    .filter(Boolean)
    .sort((a, b) => {
      const aTime = a!.lastMessage?.createdAt ?? a!.createdAt;
      const bTime = b!.lastMessage?.createdAt ?? b!.createdAt;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });

  res.json(sorted);
});

router.post("/conversations", requireAuth, async (req, res) => {
  const myId = req.user!.id;
  const otherUserId = Number(req.body.userId);

  if (isNaN(otherUserId) || otherUserId === myId) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }

  const myConvIds = (await db
    .select({ conversationId: conversationParticipantsTable.conversationId })
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.userId, myId)))
    .map((p) => p.conversationId);

  if (myConvIds.length > 0) {
    const otherParticipation = await db
      .select()
      .from(conversationParticipantsTable)
      .where(
        and(
          eq(conversationParticipantsTable.userId, otherUserId),
          inArray(conversationParticipantsTable.conversationId, myConvIds)
        )
      )
      .limit(1);

    if (otherParticipation.length > 0) {
      const existing = await getConversationWithDetails(otherParticipation[0]!.conversationId, myId);
      res.json(existing);
      return;
    }
  }

  const [conv] = await db.insert(conversationsTable).values({}).returning();
  if (!conv) {
    res.status(500).json({ error: "Failed to create conversation" });
    return;
  }

  await db.insert(conversationParticipantsTable).values([
    { conversationId: conv.id, userId: myId },
    { conversationId: conv.id, userId: otherUserId },
  ]);

  const result = await getConversationWithDetails(conv.id, myId);
  res.json(result);
});

router.get("/conversations/:conversationId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);

  const participant = await db
    .select()
    .from(conversationParticipantsTable)
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, conversationId),
        eq(conversationParticipantsTable.userId, userId)
      )
    )
    .limit(1);

  if (participant.length === 0) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  const result = await getConversationWithDetails(conversationId, userId);
  if (!result) {
    res.status(404).json({ error: "Conversation not found" });
    return;
  }

  res.json(result);
});

router.get("/conversations/:conversationId/messages", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);

  const participant = await db
    .select()
    .from(conversationParticipantsTable)
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, conversationId),
        eq(conversationParticipantsTable.userId, userId)
      )
    )
    .limit(1);

  if (participant.length === 0) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.conversationId, conversationId))
    .orderBy(desc(messagesTable.createdAt))
    .limit(50);

  const senderIds = [...new Set(messages.map((m) => m.senderId))];
  const sendersMap = new Map<number, ReturnType<typeof formatUserPublic>>();

  if (senderIds.length > 0) {
    const senders = await db.select().from(usersTable).where(inArray(usersTable.id, senderIds));
    for (const s of senders) {
      sendersMap.set(s.id, formatUserPublic(s));
    }
  }

  await db
    .update(conversationParticipantsTable)
    .set({ lastReadAt: new Date() })
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, conversationId),
        eq(conversationParticipantsTable.userId, userId)
      )
    );

  const result = messages.reverse().map((m) => ({
    id: m.id,
    conversationId: m.conversationId,
    senderId: m.senderId,
    content: m.isDeleted ? "This message was deleted" : m.content,
    sender: sendersMap.get(m.senderId),
    isDeleted: m.isDeleted,
    createdAt: m.createdAt.toISOString(),
  }));

  res.json(result);
});

router.post("/conversations/:conversationId/messages", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const conversationId = Number(req.params.conversationId);
  const content = String(req.body.content ?? "").trim();

  if (!content) {
    res.status(400).json({ error: "Content required" });
    return;
  }

  const participant = await db
    .select()
    .from(conversationParticipantsTable)
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, conversationId),
        eq(conversationParticipantsTable.userId, userId)
      )
    )
    .limit(1);

  if (participant.length === 0) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [msg] = await db
    .insert(messagesTable)
    .values({ conversationId, senderId: userId, content })
    .returning();

  if (!msg) {
    res.status(500).json({ error: "Failed to send message" });
    return;
  }

  await db
    .update(conversationParticipantsTable)
    .set({ lastReadAt: new Date() })
    .where(
      and(
        eq(conversationParticipantsTable.conversationId, conversationId),
        eq(conversationParticipantsTable.userId, userId)
      )
    );

  const [sender] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  res.status(201).json({
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    content: msg.content,
    sender: sender ? formatUserPublic(sender) : undefined,
    isDeleted: msg.isDeleted,
    createdAt: msg.createdAt.toISOString(),
  });

  // Check if any participant is the bot, trigger async reply
  const allParticipants = await db
    .select({ userId: conversationParticipantsTable.userId })
    .from(conversationParticipantsTable)
    .where(eq(conversationParticipantsTable.conversationId, conversationId));

  const botUser = await db.select().from(usersTable).where(eq(usersTable.email, "kimibot@kimi.internal")).limit(1);
  if (botUser.length > 0 && allParticipants.some(p => p.userId === botUser[0]!.id) && userId !== botUser[0]!.id) {
    sendBotReply(conversationId).catch(() => {});
  }
});

router.delete("/conversations/:conversationId/messages/:messageId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const messageId = Number(req.params.messageId);

  const [msg] = await db
    .select()
    .from(messagesTable)
    .where(and(eq(messagesTable.id, messageId), eq(messagesTable.senderId, userId)))
    .limit(1);

  if (!msg) {
    res.status(404).json({ error: "Message not found" });
    return;
  }

  await db.update(messagesTable).set({ isDeleted: true }).where(eq(messagesTable.id, messageId));

  res.json({ message: "Message deleted" });
});

export default router;
