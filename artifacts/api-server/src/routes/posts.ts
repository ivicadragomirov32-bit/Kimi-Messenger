import { Router } from "express";
import { db } from "@workspace/db";
import {
  postsTable, storiesTable, postCommentsTable, postLikesTable,
  storyViewsTable, usersTable, friendshipsTable, savedPostsTable,
} from "@workspace/db";
import { eq, and, desc, inArray, sql } from "drizzle-orm";
import { requireAuth, formatUserPublic } from "../middlewares/auth";

const router = Router();

async function getFriendIds(userId: number): Promise<number[]> {
  const rows = await db
    .select()
    .from(friendshipsTable)
    .where(
      sql`(${friendshipsTable.userId1} = ${userId} OR ${friendshipsTable.userId2} = ${userId})`
    );
  return rows.map(r => r.userId1 === userId ? r.userId2 : r.userId1);
}

async function enrichPost(post: typeof postsTable.$inferSelect, currentUserId: number) {
  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, post.userId)).limit(1);
  const likes = await db.select().from(postLikesTable).where(eq(postLikesTable.postId, post.id));
  const comments = await db.select().from(postCommentsTable).where(eq(postCommentsTable.postId, post.id)).orderBy(desc(postCommentsTable.createdAt)).limit(3);

  const enrichedComments = await Promise.all(
    comments.map(async (c) => {
      const [commenter] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
      return {
        ...c,
        createdAt: c.createdAt.toISOString(),
        author: commenter ? formatUserPublic(commenter) : null,
      };
    })
  );

  const saved = await db.select().from(savedPostsTable)
    .where(and(eq(savedPostsTable.postId, post.id), eq(savedPostsTable.userId, currentUserId)))
    .limit(1);

  return {
    id: post.id,
    content: post.content,
    imageUrl: post.imageUrl,
    songTitle: post.songTitle,
    songArtist: post.songArtist,
    songUrl: post.songUrl,
    songCoverUrl: post.songCoverUrl,
    createdAt: post.createdAt.toISOString(),
    author: author ? formatUserPublic(author) : null,
    likeCount: likes.length,
    likedByMe: likes.some(l => l.userId === currentUserId),
    savedByMe: saved.length > 0,
    commentCount: enrichedComments.length,
    recentComments: enrichedComments.reverse(),
  };
}

// GET /posts/feed — posts from friends + self
router.get("/posts/feed", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const friendIds = await getFriendIds(userId);
  const authorIds = [...friendIds, userId];

  const posts = await db
    .select()
    .from(postsTable)
    .where(and(inArray(postsTable.userId, authorIds), eq(postsTable.isDeleted, false)))
    .orderBy(desc(postsTable.createdAt))
    .limit(50);

  const enriched = await Promise.all(posts.map(p => enrichPost(p, userId)));
  res.json(enriched);
});

// GET /posts/user/:userId
router.get("/posts/user/:userId", requireAuth, async (req, res) => {
  const currentUserId = req.user!.id;
  const targetUserId = Number(req.params.userId);

  const posts = await db
    .select()
    .from(postsTable)
    .where(and(eq(postsTable.userId, targetUserId), eq(postsTable.isDeleted, false)))
    .orderBy(desc(postsTable.createdAt))
    .limit(30);

  const enriched = await Promise.all(posts.map(p => enrichPost(p, currentUserId)));
  res.json(enriched);
});

// POST /posts
router.post("/posts", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const content = String(req.body.content ?? "").trim();
  const imageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : null;
  const songTitle = req.body.songTitle ? String(req.body.songTitle).trim() : null;
  const songArtist = req.body.songArtist ? String(req.body.songArtist).trim() : null;
  const songUrl = req.body.songUrl ? String(req.body.songUrl).trim() : null;
  const songCoverUrl = req.body.songCoverUrl ? String(req.body.songCoverUrl).trim() : null;

  if (!content && !imageUrl && !songTitle) {
    res.status(400).json({ error: "Content, image, or song required" });
    return;
  }

  const [post] = await db.insert(postsTable).values({
    userId, content: content || "", imageUrl, songTitle, songArtist, songUrl, songCoverUrl
  }).returning();
  if (!post) { res.status(500).json({ error: "Failed to create post" }); return; }

  res.status(201).json(await enrichPost(post, userId));
});

// POST /posts/:postId/save  — toggle saved
router.post("/posts/:postId/save", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const postId = Number(req.params.postId);

  const existing = await db.select().from(savedPostsTable)
    .where(and(eq(savedPostsTable.postId, postId), eq(savedPostsTable.userId, userId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(savedPostsTable).where(and(eq(savedPostsTable.postId, postId), eq(savedPostsTable.userId, userId)));
    res.json({ saved: false });
  } else {
    await db.insert(savedPostsTable).values({ postId, userId }).onConflictDoNothing();
    res.json({ saved: true });
  }
});

// GET /posts/saved — my saved posts
router.get("/posts/saved", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const savedRows = await db.select().from(savedPostsTable)
    .where(eq(savedPostsTable.userId, userId))
    .orderBy(desc(savedPostsTable.savedAt));

  const posts = await Promise.all(
    savedRows.map(async (s) => {
      const [post] = await db.select().from(postsTable)
        .where(and(eq(postsTable.id, s.postId), eq(postsTable.isDeleted, false)))
        .limit(1);
      if (!post) return null;
      return enrichPost(post, userId);
    })
  );

  res.json(posts.filter(Boolean));
});

// DELETE /posts/:postId
router.delete("/posts/:postId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const postId = Number(req.params.postId);

  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId)).limit(1);
  if (!post || (post.userId !== userId && req.user!.role !== "admin")) {
    res.status(403).json({ error: "Forbidden" }); return;
  }

  await db.update(postsTable).set({ isDeleted: true }).where(eq(postsTable.id, postId));
  res.json({ message: "Deleted" });
});

// POST /posts/:postId/like
router.post("/posts/:postId/like", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const postId = Number(req.params.postId);

  const existing = await db.select().from(postLikesTable)
    .where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, userId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(postLikesTable).where(and(eq(postLikesTable.postId, postId), eq(postLikesTable.userId, userId)));
    const count = await db.select().from(postLikesTable).where(eq(postLikesTable.postId, postId));
    res.json({ liked: false, likeCount: count.length });
  } else {
    await db.insert(postLikesTable).values({ postId, userId }).onConflictDoNothing();
    const count = await db.select().from(postLikesTable).where(eq(postLikesTable.postId, postId));
    res.json({ liked: true, likeCount: count.length });
  }
});

// GET /posts/:postId/comments
router.get("/posts/:postId/comments", requireAuth, async (req, res) => {
  const postId = Number(req.params.postId);
  const comments = await db.select().from(postCommentsTable)
    .where(eq(postCommentsTable.postId, postId))
    .orderBy(desc(postCommentsTable.createdAt));

  const enriched = await Promise.all(comments.map(async (c) => {
    const [author] = await db.select().from(usersTable).where(eq(usersTable.id, c.userId)).limit(1);
    return { ...c, createdAt: c.createdAt.toISOString(), author: author ? formatUserPublic(author) : null };
  }));

  res.json(enriched.reverse());
});

// POST /posts/:postId/comments
router.post("/posts/:postId/comments", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const postId = Number(req.params.postId);
  const content = String(req.body.content ?? "").trim();

  if (!content) { res.status(400).json({ error: "Content required" }); return; }

  const [comment] = await db.insert(postCommentsTable).values({ postId, userId, content }).returning();
  if (!comment) { res.status(500).json({ error: "Failed to post comment" }); return; }

  const [author] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  res.status(201).json({ ...comment, createdAt: comment.createdAt.toISOString(), author: author ? formatUserPublic(author) : null });
});

// DELETE /posts/:postId/comments/:commentId
router.delete("/posts/:postId/comments/:commentId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const commentId = Number(req.params.commentId);

  const [comment] = await db.select().from(postCommentsTable).where(eq(postCommentsTable.id, commentId)).limit(1);
  if (!comment || (comment.userId !== userId && req.user!.role !== "admin")) {
    res.status(403).json({ error: "Forbidden" }); return;
  }

  await db.delete(postCommentsTable).where(eq(postCommentsTable.id, commentId));
  res.json({ message: "Deleted" });
});

// --- STORIES ---

// GET /stories/feed — active stories from friends + self
router.get("/stories/feed", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const friendIds = await getFriendIds(userId);
  const authorIds = [...friendIds, userId];

  const now = new Date();
  const stories = await db
    .select()
    .from(storiesTable)
    .where(and(
      inArray(storiesTable.userId, authorIds),
      sql`${storiesTable.expiresAt} > ${now}`
    ))
    .orderBy(desc(storiesTable.createdAt));

  const enriched = await Promise.all(stories.map(async (s) => {
    const [author] = await db.select().from(usersTable).where(eq(usersTable.id, s.userId)).limit(1);
    const views = await db.select().from(storyViewsTable).where(eq(storyViewsTable.storyId, s.id));
    const viewedByMe = views.some(v => v.userId === userId);
    return {
      id: s.id,
      content: s.content,
      imageUrl: s.imageUrl,
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
      author: author ? formatUserPublic(author) : null,
      viewCount: views.length,
      viewedByMe,
    };
  }));

  // Group by user
  const grouped: Record<number, { author: ReturnType<typeof formatUserPublic> | null; stories: typeof enriched }> = {};
  for (const s of enriched) {
    const uid = stories.find(st => st.id === s.id)!.userId;
    if (!grouped[uid]) grouped[uid] = { author: s.author, stories: [] };
    grouped[uid]!.stories.push(s);
  }

  res.json(Object.values(grouped));
});

// POST /stories
router.post("/stories", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const content = req.body.content ? String(req.body.content).trim() : null;
  const imageUrl = req.body.imageUrl ? String(req.body.imageUrl).trim() : null;

  if (!content && !imageUrl) {
    res.status(400).json({ error: "Content or image required" });
    return;
  }

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  const [story] = await db.insert(storiesTable).values({ userId, content, imageUrl, expiresAt }).returning();
  res.status(201).json(story);
});

// POST /stories/:storyId/view
router.post("/stories/:storyId/view", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const storyId = Number(req.params.storyId);
  await db.insert(storyViewsTable).values({ storyId, userId }).onConflictDoNothing();
  res.json({ message: "Viewed" });
});

export default router;
