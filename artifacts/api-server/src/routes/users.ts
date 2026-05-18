import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq, ilike, ne } from "drizzle-orm";
import { requireAuth, formatUserPublic } from "../middlewares/auth";

const router = Router();

router.get("/users/search", requireAuth, async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (!q) {
    res.json([]);
    return;
  }

  const users = await db
    .select()
    .from(usersTable)
    .where(ilike(usersTable.username, `%${q}%`))
    .limit(20);

  const filtered = users.filter((u) => u.id !== req.user!.id);
  res.json(filtered.map(formatUserPublic));
});

router.get("/users/:userId", requireAuth, async (req, res) => {
  const userId = Number(req.params.userId);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(formatUserPublic(user));
});

export default router;
