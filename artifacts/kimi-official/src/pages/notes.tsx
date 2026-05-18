import { useState, useEffect } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Pin, PinOff, Globe, Lock, Trash2, Pencil, X, Check, Search } from "lucide-react";

const token = () => localStorage.getItem("kimi_token") ?? "";
const apiFetch = (url: string, opts: RequestInit = {}) =>
  fetch(url, { ...opts, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}`, ...(opts.headers ?? {}) } });

type Note = {
  id: number; userId: number; title: string; content: string;
  color: string; isPinned: boolean; isPublic: boolean;
  createdAt: string; updatedAt: string;
};

const COLORS: Record<string, { bg: string; border: string; label: string }> = {
  default: { bg: "bg-card", border: "border-border", label: "Default" },
  red:     { bg: "bg-rose-50 dark:bg-rose-950/40",    border: "border-rose-200 dark:border-rose-800",    label: "Red" },
  orange:  { bg: "bg-orange-50 dark:bg-orange-950/40", border: "border-orange-200 dark:border-orange-800", label: "Orange" },
  yellow:  { bg: "bg-yellow-50 dark:bg-yellow-950/40", border: "border-yellow-200 dark:border-yellow-800", label: "Yellow" },
  green:   { bg: "bg-emerald-50 dark:bg-emerald-950/40", border: "border-emerald-200 dark:border-emerald-800", label: "Green" },
  blue:    { bg: "bg-blue-50 dark:bg-blue-950/40",    border: "border-blue-200 dark:border-blue-800",    label: "Blue" },
  purple:  { bg: "bg-purple-50 dark:bg-purple-950/40", border: "border-purple-200 dark:border-purple-800", label: "Purple" },
  pink:    { bg: "bg-pink-50 dark:bg-pink-950/40",    border: "border-pink-200 dark:border-pink-800",    label: "Pink" },
};

const COLOR_DOTS: Record<string, string> = {
  default: "bg-muted-foreground/40",
  red: "bg-rose-400", orange: "bg-orange-400", yellow: "bg-yellow-400",
  green: "bg-emerald-400", blue: "bg-blue-400", purple: "bg-purple-400", pink: "bg-pink-400",
};

function NoteCard({
  note, onUpdate, onDelete,
}: {
  note: Note;
  onUpdate: (id: number, data: Partial<Note>) => Promise<void>;
  onDelete: (id: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [saving, setSaving] = useState(false);
  const c = COLORS[note.color] ?? COLORS.default!;

  const handleSave = async () => {
    if (!content.trim()) return;
    setSaving(true);
    await onUpdate(note.id, { title, content });
    setSaving(false);
    setEditing(false);
  };

  const handleCancel = () => {
    setTitle(note.title);
    setContent(note.content);
    setEditing(false);
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`${c.bg} ${c.border} border rounded-2xl p-4 flex flex-col gap-2 group relative shadow-sm`}
    >
      {note.isPinned && (
        <div className="absolute top-3 right-3 text-amber-500">
          <Pin className="w-3.5 h-3.5 fill-amber-500" />
        </div>
      )}

      {editing ? (
        <>
          <Input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="border-0 bg-transparent px-0 text-base font-semibold shadow-none focus-visible:ring-0 h-7"
          />
          <Textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            className="border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 resize-none min-h-[80px]"
            autoFocus
          />
          <div className="flex gap-2 pt-1">
            <Button size="sm" className="rounded-xl h-7 px-3 text-xs gap-1" onClick={handleSave} disabled={!content.trim() || saving}>
              <Check className="w-3 h-3" /> Save
            </Button>
            <Button size="sm" variant="ghost" className="rounded-xl h-7 px-3 text-xs gap-1" onClick={handleCancel}>
              <X className="w-3 h-3" /> Cancel
            </Button>
          </div>
        </>
      ) : (
        <>
          {note.title && <h3 className="font-semibold text-sm leading-none pr-5">{note.title}</h3>}
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words flex-1">{note.content}</p>
          <div className="flex items-center justify-between pt-1 border-t border-current/10 mt-1">
            <span className="text-[10px] text-muted-foreground">
              {new Date(note.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button size="icon" variant="ghost" className="w-6 h-6 rounded-lg"
                onClick={() => onUpdate(note.id, { isPinned: !note.isPinned })}
                title={note.isPinned ? "Unpin" : "Pin"}>
                {note.isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
              </Button>
              <Button size="icon" variant="ghost" className="w-6 h-6 rounded-lg"
                onClick={() => onUpdate(note.id, { isPublic: !note.isPublic })}
                title={note.isPublic ? "Make private" : "Make public"}>
                {note.isPublic ? <Globe className="w-3 h-3 text-green-500" /> : <Lock className="w-3 h-3" />}
              </Button>
              <Button size="icon" variant="ghost" className="w-6 h-6 rounded-lg"
                onClick={() => setEditing(true)} title="Edit">
                <Pencil className="w-3 h-3" />
              </Button>
              <Button size="icon" variant="ghost" className="w-6 h-6 rounded-lg text-destructive hover:text-destructive"
                onClick={() => onDelete(note.id)} title="Delete">
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}

export default function Notes() {
  const { data: currentUser } = useGetMe();
  const { toast } = useToast();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newColor, setNewColor] = useState("default");
  const [newIsPublic, setNewIsPublic] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [filterColor, setFilterColor] = useState("all");

  const loadNotes = async () => {
    try {
      const res = await apiFetch("/api/notes");
      setNotes(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadNotes(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/notes", {
        method: "POST",
        body: JSON.stringify({ title: newTitle, content: newContent, color: newColor, isPublic: newIsPublic }),
      });
      const note = await res.json();
      setNotes(v => [note, ...v]);
      setNewTitle(""); setNewContent(""); setNewColor("default"); setNewIsPublic(false);
      setShowForm(false);
      toast({ title: "Note saved!" });
    } catch {
      toast({ title: "Failed to save note", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (id: number, data: Partial<Note>) => {
    const res = await apiFetch(`/api/notes/${id}`, { method: "PATCH", body: JSON.stringify(data) });
    const updated = await res.json();
    setNotes(v => v.map(n => n.id === id ? updated : n));
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/notes/${id}`, { method: "DELETE" });
    setNotes(v => v.filter(n => n.id !== id));
    toast({ title: "Note deleted" });
  };

  const filtered = notes
    .filter(n => filterColor === "all" || n.color === filterColor)
    .filter(n => !search || n.title.toLowerCase().includes(search.toLowerCase()) || n.content.toLowerCase().includes(search.toLowerCase()));

  const pinned = filtered.filter(n => n.isPinned);
  const unpinned = filtered.filter(n => !n.isPinned);

  return (
    <div className="flex-1 overflow-y-auto bg-background">
      <div className="max-w-4xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Notes</h1>
            <p className="text-sm text-muted-foreground mt-0.5">{notes.length} note{notes.length !== 1 ? "s" : ""}</p>
          </div>
          <Button onClick={() => setShowForm(v => !v)} className="rounded-xl gap-2 shadow-md shadow-primary/20">
            <Plus className="w-4 h-4" />
            New Note
          </Button>
        </div>

        {/* Create form */}
        <AnimatePresence>
          {showForm && (
            <motion.form
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              onSubmit={handleCreate}
              className={`${COLORS[newColor]?.bg ?? ""} ${COLORS[newColor]?.border ?? ""} border rounded-2xl p-4 space-y-3 shadow-sm overflow-hidden`}
            >
              <Input
                placeholder="Title (optional)"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                className="border-0 bg-transparent px-0 font-semibold text-base shadow-none focus-visible:ring-0 h-8"
              />
              <Textarea
                placeholder="Write your note here..."
                value={newContent}
                onChange={e => setNewContent(e.target.value)}
                className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 resize-none min-h-[100px] text-[15px]"
                autoFocus
              />
              <div className="flex items-center justify-between flex-wrap gap-3 pt-1 border-t border-current/10">
                {/* Color picker */}
                <div className="flex items-center gap-1.5">
                  {Object.entries(COLOR_DOTS).map(([key, dot]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewColor(key)}
                      className={`w-5 h-5 rounded-full ${dot} transition-transform ${newColor === key ? "scale-125 ring-2 ring-offset-1 ring-foreground/30" : "hover:scale-110"}`}
                      title={COLORS[key]?.label}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="rounded-xl h-8 px-3 text-xs gap-1.5"
                    onClick={() => setNewIsPublic(v => !v)}
                  >
                    {newIsPublic ? <Globe className="w-3.5 h-3.5 text-green-500" /> : <Lock className="w-3.5 h-3.5" />}
                    {newIsPublic ? "Public" : "Private"}
                  </Button>
                  <Button type="submit" size="sm" className="rounded-xl h-8 px-4 text-xs" disabled={!newContent.trim() || submitting}>
                    Save Note
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="rounded-xl h-8 px-3 text-xs" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Search + filter */}
        <div className="flex gap-3 mb-5 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search notes..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 rounded-xl bg-card"
            />
          </div>
          <div className="flex gap-1 flex-wrap">
            <Button
              size="sm"
              variant={filterColor === "all" ? "default" : "outline"}
              className="rounded-xl h-9 px-3 text-xs"
              onClick={() => setFilterColor("all")}
            >All</Button>
            {Object.entries(COLOR_DOTS).slice(1).map(([key, dot]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterColor(filterColor === key ? "all" : key)}
                className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all ${filterColor === key ? "border-foreground/40 bg-secondary" : "border-border hover:bg-secondary/60"}`}
                title={COLORS[key]?.label}
              >
                <div className={`w-4 h-4 rounded-full ${dot}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Notes grid */}
        {loading ? (
          <div className="text-center text-muted-foreground py-16">Loading notes...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 space-y-3">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-3xl">📝</div>
            <p className="font-semibold text-lg">{search || filterColor !== "all" ? "No notes match" : "No notes yet"}</p>
            <p className="text-muted-foreground text-sm">
              {search || filterColor !== "all" ? "Try a different search or filter" : "Click \"New Note\" to capture your thoughts"}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pinned.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Pin className="w-3 h-3" /> Pinned
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <AnimatePresence>
                    {pinned.map(note => (
                      <NoteCard key={note.id} note={note} onUpdate={handleUpdate} onDelete={handleDelete} />
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
            {unpinned.length > 0 && (
              <div>
                {pinned.length > 0 && (
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 mt-4">Other</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <AnimatePresence>
                    {unpinned.map(note => (
                      <NoteCard key={note.id} note={note} onUpdate={handleUpdate} onDelete={handleDelete} />
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
