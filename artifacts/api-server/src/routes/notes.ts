import { Router } from "express";
import { db } from "@workspace/db";
import { notesTable } from "@workspace/db";
import { eq, and, desc, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

const NOTE_COLORS = ["default", "red", "orange", "yellow", "green", "blue", "purple", "pink"];

// GET /notes — all my notes
router.get("/notes", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const notes = await db
    .select()
    .from(notesTable)
    .where(eq(notesTable.userId, userId))
    .orderBy(desc(notesTable.isPinned), desc(notesTable.updatedAt));

  res.json(notes.map(n => ({ ...n, createdAt: n.createdAt.toISOString(), updatedAt: n.updatedAt.toISOString() })));
});

// GET /notes/public/:userId — public notes of a user
router.get("/notes/public/:userId", requireAuth, async (req, res) => {
  const targetUserId = Number(req.params.userId);
  const notes = await db
    .select()
    .from(notesTable)
    .where(and(eq(notesTable.userId, targetUserId), eq(notesTable.isPublic, true)))
    .orderBy(desc(notesTable.isPinned), desc(notesTable.updatedAt));

  res.json(notes.map(n => ({ ...n, createdAt: n.createdAt.toISOString(), updatedAt: n.updatedAt.toISOString() })));
});

// POST /notes
router.post("/notes", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const title = String(req.body.title ?? "").trim();
  const content = String(req.body.content ?? "").trim();
  const color = NOTE_COLORS.includes(req.body.color) ? String(req.body.color) : "default";
  const isPinned = !!req.body.isPinned;
  const isPublic = !!req.body.isPublic;

  if (!content) {
    res.status(400).json({ error: "Content required" });
    return;
  }

  const [note] = await db
    .insert(notesTable)
    .values({ userId, title, content, color, isPinned, isPublic })
    .returning();

  if (!note) { res.status(500).json({ error: "Failed to create note" }); return; }
  res.status(201).json({ ...note, createdAt: note.createdAt.toISOString(), updatedAt: note.updatedAt.toISOString() });
});

// PATCH /notes/:noteId
router.patch("/notes/:noteId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const noteId = Number(req.params.noteId);

  const [existing] = await db.select().from(notesTable).where(and(eq(notesTable.id, noteId), eq(notesTable.userId, userId))).limit(1);
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  type NoteUpdate = { title?: string; content?: string; color?: string; isPinned?: boolean; isPublic?: boolean; updatedAt?: Date };
  const updates: NoteUpdate = { updatedAt: new Date() };

  if (typeof req.body.title === "string") updates.title = req.body.title.trim();
  if (typeof req.body.content === "string") {
    if (!req.body.content.trim()) { res.status(400).json({ error: "Content cannot be empty" }); return; }
    updates.content = req.body.content.trim();
  }
  if (NOTE_COLORS.includes(req.body.color)) updates.color = req.body.color;
  if (typeof req.body.isPinned === "boolean") updates.isPinned = req.body.isPinned;
  if (typeof req.body.isPublic === "boolean") updates.isPublic = req.body.isPublic;

  const [updated] = await db.update(notesTable).set(updates).where(eq(notesTable.id, noteId)).returning();
  if (!updated) { res.status(500).json({ error: "Update failed" }); return; }
  res.json({ ...updated, createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() });
});

// DELETE /notes/:noteId
router.delete("/notes/:noteId", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const noteId = Number(req.params.noteId);

  const [existing] = await db.select().from(notesTable).where(and(eq(notesTable.id, noteId), eq(notesTable.userId, userId))).limit(1);
  if (!existing) { res.status(404).json({ error: "Not found" }); return; }

  await db.delete(notesTable).where(eq(notesTable.id, noteId));
  res.json({ message: "Deleted" });
});

export default router;
