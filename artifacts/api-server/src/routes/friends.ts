import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, friendRequestsTable, friendshipsTable } from "@workspace/db";
import { eq, or, and } from "drizzle-orm";
import { requireAuth, formatUserPublic } from "../middlewares/auth";

const router = Router();

router.get("/friends", requireAuth, async (req, res) => {
  const userId = req.user!.id;

  const friendships = await db
    .select()
    .from(friendshipsTable)
    .where(or(eq(friendshipsTable.userId1, userId), eq(friendshipsTable.userId2, userId)));

  const friendIds = friendships.map((f) =>
    f.userId1 === userId ? f.userId2 : f.userId1
  );

  if (friendIds.length === 0) {
    res.json([]);
    return;
  }

  const friends = await db
    .select()
    .from(usersTable)
    .where(
      friendIds.length === 1
        ? eq(usersTable.id, friendIds[0]!)
        : or(...friendIds.map((id) => eq(usersTable.id, id)))!
    );

  res.json(friends.map(formatUserPublic));
});

router.get("/friends/requests", requireAuth, async (req, res) => {
  const userId = req.user!.id;

  const received = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.toUserId, userId), eq(friendRequestsTable.status, "pending")));

  const sent = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.fromUserId, userId), eq(friendRequestsTable.status, "pending")));

  const userIds = [
    ...received.map((r) => r.fromUserId),
    ...sent.map((r) => r.toUserId),
  ];

  const usersMap = new Map<number, ReturnType<typeof formatUserPublic>>();
  if (userIds.length > 0) {
    const uniqueIds = [...new Set(userIds)];
    const users = await db
      .select()
      .from(usersTable)
      .where(
        uniqueIds.length === 1
          ? eq(usersTable.id, uniqueIds[0]!)
          : or(...uniqueIds.map((id) => eq(usersTable.id, id)))!
      );
    for (const u of users) {
      usersMap.set(u.id, formatUserPublic(u));
    }
  }

  const formatReq = (r: typeof friendRequestsTable.$inferSelect, fromUser: ReturnType<typeof formatUserPublic> | undefined, toUser: ReturnType<typeof formatUserPublic> | undefined) => ({
    id: r.id,
    fromUserId: r.fromUserId,
    toUserId: r.toUserId,
    status: r.status,
    fromUser,
    toUser,
    createdAt: r.createdAt.toISOString(),
  });

  res.json({
    received: received.map((r) => formatReq(r, usersMap.get(r.fromUserId), usersMap.get(r.toUserId))),
    sent: sent.map((r) => formatReq(r, usersMap.get(r.fromUserId), usersMap.get(r.toUserId))),
  });
});

router.post("/friends/request", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const toUserId = Number(req.body.toUserId);

  if (isNaN(toUserId) || toUserId === userId) {
    res.status(400).json({ error: "Invalid user" });
    return;
  }

  const existing = await db
    .select()
    .from(friendRequestsTable)
    .where(
      or(
        and(eq(friendRequestsTable.fromUserId, userId), eq(friendRequestsTable.toUserId, toUserId)),
        and(eq(friendRequestsTable.fromUserId, toUserId), eq(friendRequestsTable.toUserId, userId))
      )
    )
    .limit(1);

  if (existing.length > 0) {
    res.status(400).json({ error: "Request already exists" });
    return;
  }

  const alreadyFriends = await db
    .select()
    .from(friendshipsTable)
    .where(
      or(
        and(eq(friendshipsTable.userId1, userId), eq(friendshipsTable.userId2, toUserId)),
        and(eq(friendshipsTable.userId1, toUserId), eq(friendshipsTable.userId2, userId))
      )
    )
    .limit(1);

  if (alreadyFriends.length > 0) {
    res.status(400).json({ error: "Already friends" });
    return;
  }

  const [request] = await db
    .insert(friendRequestsTable)
    .values({ fromUserId: userId, toUserId })
    .returning();

  res.status(201).json(request);
});

router.patch("/friends/requests/:requestId/accept", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const requestId = Number(req.params.requestId);

  const [request] = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.id, requestId), eq(friendRequestsTable.toUserId, userId), eq(friendRequestsTable.status, "pending")))
    .limit(1);

  if (!request) {
    res.status(404).json({ error: "Request not found" });
    return;
  }

  await db.update(friendRequestsTable).set({ status: "accepted" }).where(eq(friendRequestsTable.id, requestId));

  await db.insert(friendshipsTable).values({
    userId1: request.fromUserId,
    userId2: request.toUserId,
  });

  res.json({ message: "Friend request accepted" });
});

router.patch("/friends/requests/:requestId/reject", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const requestId = Number(req.params.requestId);

  const [request] = await db
    .select()
    .from(friendRequestsTable)
    .where(and(eq(friendRequestsTable.id, requestId), eq(friendRequestsTable.toUserId, userId), eq(friendRequestsTable.status, "pending")))
    .limit(1);

  if (!request) {
    res.status(404).json({ error: "Request not found" });
    return;
  }

  await db.update(friendRequestsTable).set({ status: "rejected" }).where(eq(friendRequestsTable.id, requestId));

  res.json({ message: "Friend request rejected" });
});

router.delete("/friends/:userId", requireAuth, async (req, res) => {
  const myId = req.user!.id;
  const friendId = Number(req.params.userId);

  await db
    .delete(friendshipsTable)
    .where(
      or(
        and(eq(friendshipsTable.userId1, myId), eq(friendshipsTable.userId2, friendId)),
        and(eq(friendshipsTable.userId1, friendId), eq(friendshipsTable.userId2, myId))
      )
    );

  res.json({ message: "Friend removed" });
});

export default router;
