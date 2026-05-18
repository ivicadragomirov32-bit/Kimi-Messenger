import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, conversationsTable, conversationParticipantsTable, messagesTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import bcrypt from "bcryptjs";

const router = Router();

const BOT_EMAIL = "kimibot@kimi.internal";
const BOT_RESPONSES = [
  "Hey! I'm Kimi Bot. How can I help you today?",
  "That's interesting! Tell me more.",
  "I'm always here if you need to chat!",
  "Cool! I'm just a bot but I'm listening.",
  "Thanks for messaging me! I'm Kimi's built-in assistant.",
  "Sounds great! Hope you're having a wonderful day.",
  "I hear you! Is there anything I can help with?",
  "That's awesome! Keep it up!",
  "I'm here 24/7 — no breaks needed!",
  "Interesting! I love chatting with people.",
];

export async function ensureBotUser() {
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, BOT_EMAIL)).limit(1);
  if (existing.length > 0) return existing[0]!;

  const passwordHash = await bcrypt.hash("bot-no-login-" + Date.now(), 10);
  const [bot] = await db.insert(usersTable).values({
    username: "kimibot",
    email: BOT_EMAIL,
    passwordHash,
    displayName: "Kimi Bot",
    bio: "Your friendly Kimi assistant. Always online, always here for you!",
    role: "user",
    isBanned: false,
    isOnline: true,
  }).returning();

  return bot!;
}

export async function sendBotReply(conversationId: number) {
  const bot = await ensureBotUser();
  const randomReply = BOT_RESPONSES[Math.floor(Math.random() * BOT_RESPONSES.length)]!;

  const delay = 1500 + Math.random() * 1500;
  await new Promise((resolve) => setTimeout(resolve, delay));

  await db.insert(messagesTable).values({
    conversationId,
    senderId: bot.id,
    content: randomReply,
  });
}

router.get("/bot/info", async (_req, res) => {
  const bot = await ensureBotUser();
  res.json({
    id: bot.id,
    username: bot.username,
    displayName: bot.displayName,
    bio: bot.bio,
    isOnline: bot.isOnline,
  });
});

export default router;
