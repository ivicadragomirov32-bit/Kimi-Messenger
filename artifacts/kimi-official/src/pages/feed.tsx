import { useState, useEffect } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, MessageCircle, Trash2, Send, Image, Plus, X, Eye, Bookmark, BookmarkCheck, Music, ExternalLink } from "lucide-react";

const token = () => localStorage.getItem("kimi_token") ?? "";
const apiFetch = (url: string, opts: RequestInit = {}) =>
  fetch(url, { ...opts, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}`, ...(opts.headers ?? {}) } });

type Author = { id: number; username: string; displayName: string; avatarUrl?: string | null; isOnline: boolean };
type Comment = { id: number; postId: number; userId: number; content: string; createdAt: string; author: Author | null };
type Post = {
  id: number; content: string; imageUrl?: string | null;
  songTitle?: string | null; songArtist?: string | null; songUrl?: string | null; songCoverUrl?: string | null;
  createdAt: string;
  author: Author | null; likeCount: number; likedByMe: boolean; savedByMe: boolean;
  commentCount: number; recentComments: Comment[];
};
type Story = { id: number; content?: string | null; imageUrl?: string | null; expiresAt: string; createdAt: string; author: Author | null; viewCount: number; viewedByMe: boolean };
type StoryGroup = { author: Author | null; stories: Story[] };

function timeAgo(dateStr: string) {
  const diff = (Date.now() - new Date(dateStr).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function StoryBubble({ group, onView }: { group: StoryGroup; onView: (story: Story) => void }) {
  const latest = group.stories[0];
  if (!latest) return null;
  const allViewed = group.stories.every(s => s.viewedByMe);
  return (
    <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => onView(latest)} className="flex flex-col items-center gap-1.5 shrink-0">
      <div className={`p-0.5 rounded-full ${allViewed ? "bg-muted" : "bg-gradient-to-tr from-primary via-purple-500 to-pink-500"}`}>
        <div className="bg-background p-0.5 rounded-full">
          <Avatar className="w-14 h-14">
            <AvatarImage src={group.author?.avatarUrl ?? undefined} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">{group.author?.displayName?.charAt(0).toUpperCase() ?? "?"}</AvatarFallback>
          </Avatar>
        </div>
      </div>
      <span className="text-xs text-muted-foreground font-medium truncate w-16 text-center">{group.author?.displayName?.split(" ")[0] ?? "Unknown"}</span>
    </motion.button>
  );
}

function SongCard({ songTitle, songArtist, songUrl, songCoverUrl }: { songTitle: string; songArtist?: string | null; songUrl?: string | null; songCoverUrl?: string | null }) {
  return (
    <div className="mx-4 mt-2 mb-1 flex items-center gap-3 bg-gradient-to-r from-primary/10 via-purple-500/5 to-pink-500/10 border border-primary/20 rounded-2xl p-3">
      <div className="relative shrink-0">
        {songCoverUrl ? (
          <img src={songCoverUrl} alt={songTitle} className="w-12 h-12 rounded-xl object-cover shadow-sm" onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
        ) : (
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/30 to-purple-500/30 flex items-center justify-center">
            <Music className="w-5 h-5 text-primary" />
          </div>
        )}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-1 -right-1 w-5 h-5 bg-primary rounded-full flex items-center justify-center shadow-sm"
        >
          <div className="w-1.5 h-1.5 bg-white rounded-full" />
        </motion.div>
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm leading-tight truncate">{songTitle}</p>
        {songArtist && <p className="text-xs text-muted-foreground truncate mt-0.5">{songArtist}</p>}
        <p className="text-xs text-primary/60 font-medium mt-0.5">🎵 Now listening</p>
      </div>
      {songUrl && (
        <a href={songUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors">
          <ExternalLink className="w-3.5 h-3.5 text-primary" />
        </a>
      )}
    </div>
  );
}

function PostCard({ post, currentUserId, onDelete, onLike, onSave, onComment }: {
  post: Post; currentUserId?: number;
  onDelete: (id: number) => void;
  onLike: (id: number) => void;
  onSave: (id: number) => void;
  onComment: (postId: number, content: string) => void;
}) {
  const [showComments, setShowComments] = useState(false);
  const [allComments, setAllComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [liked, setLiked] = useState(post.likedByMe);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [saved, setSaved] = useState(post.savedByMe);

  const handleToggleComments = async () => {
    setShowComments(v => !v);
    if (!showComments && allComments.length === 0) {
      setLoadingComments(true);
      try {
        const res = await apiFetch(`/api/posts/${post.id}/comments`);
        setAllComments(await res.json());
      } finally { setLoadingComments(false); }
    }
  };

  const handleLike = () => {
    setLiked(v => !v);
    setLikeCount(v => liked ? v - 1 : v + 1);
    onLike(post.id);
  };

  const handleSave = () => {
    setSaved(v => !v);
    onSave(post.id);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await apiFetch(`/api/posts/${post.id}/comments`, { method: "POST", body: JSON.stringify({ content: commentText.trim() }) });
      const newComment = await res.json();
      setAllComments(v => [...v, newComment]);
      setCommentText("");
      onComment(post.id, commentText.trim());
    } finally { setSubmittingComment(false); }
  };

  const isImageUrl = (url: string) => /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url);

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-card border rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-3">
          <Avatar className="w-10 h-10 border shadow-sm">
            <AvatarImage src={post.author?.avatarUrl ?? undefined} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">{post.author?.displayName?.charAt(0).toUpperCase() ?? "?"}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold text-[15px] leading-none">{post.author?.displayName ?? "Unknown"}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{timeAgo(post.createdAt)}</p>
          </div>
        </div>
        {(post.author?.id === currentUserId) && (
          <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={() => onDelete(post.id)}>
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Content */}
      {post.content && <p className="px-4 py-2 text-[15px] leading-relaxed whitespace-pre-wrap">{post.content}</p>}

      {/* Song Card */}
      {post.songTitle && (
        <SongCard songTitle={post.songTitle} songArtist={post.songArtist} songUrl={post.songUrl} songCoverUrl={post.songCoverUrl} />
      )}

      {/* Image */}
      {post.imageUrl && isImageUrl(post.imageUrl) && (
        <div className="mt-1">
          <img src={post.imageUrl} alt="post" className="w-full max-h-96 object-cover" onError={e => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
        </div>
      )}

      {/* Actions */}
      <div className="px-4 py-2 flex items-center gap-1 border-t mt-2">
        <Button variant="ghost" size="sm"
          className={`gap-1.5 rounded-xl flex-1 font-medium text-sm ${liked ? "text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" : "text-muted-foreground"}`}
          onClick={handleLike}
        >
          <motion.div whileTap={{ scale: 1.4 }} animate={liked ? { scale: [1, 1.4, 1] } : {}}>
            <Heart className={`w-4 h-4 ${liked ? "fill-rose-500" : ""}`} />
          </motion.div>
          {likeCount > 0 ? likeCount : ""} Like
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5 rounded-xl flex-1 font-medium text-sm text-muted-foreground" onClick={handleToggleComments}>
          <MessageCircle className="w-4 h-4" />
          {post.commentCount > 0 ? post.commentCount : ""} Comment
        </Button>
        <Button variant="ghost" size="sm"
          className={`gap-1.5 rounded-xl flex-1 font-medium text-sm ${saved ? "text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10" : "text-muted-foreground"}`}
          onClick={handleSave}
        >
          <motion.div whileTap={{ scale: 1.3 }}>
            {saved ? <BookmarkCheck className="w-4 h-4 fill-amber-500" /> : <Bookmark className="w-4 h-4" />}
          </motion.div>
          Save
        </Button>
      </div>

      {/* Comments section */}
      <AnimatePresence>
        {showComments && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="border-t bg-secondary/20">
            <div className="px-4 py-3 space-y-3 max-h-64 overflow-y-auto">
              {loadingComments ? (
                <p className="text-sm text-muted-foreground text-center py-2">Loading comments...</p>
              ) : allComments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-2">No comments yet. Be the first!</p>
              ) : (
                allComments.map(c => (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar className="w-7 h-7 shrink-0 mt-0.5">
                      <AvatarImage src={c.author?.avatarUrl ?? undefined} />
                      <AvatarFallback className="text-xs bg-primary/10 text-primary">{c.author?.displayName?.charAt(0).toUpperCase() ?? "?"}</AvatarFallback>
                    </Avatar>
                    <div className="bg-card border rounded-xl px-3 py-1.5 flex-1 min-w-0">
                      <p className="text-xs font-semibold leading-none mb-1">{c.author?.displayName ?? "Unknown"}</p>
                      <p className="text-sm leading-snug break-words">{c.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleComment} className="flex gap-2 px-4 pb-3 pt-1">
              <Input value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Write a comment..." className="rounded-full text-sm bg-card" disabled={submittingComment} />
              <Button type="submit" size="icon" className="rounded-full shrink-0" disabled={!commentText.trim() || submittingComment}>
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function StoryModal({ story, onClose }: { story: Story; onClose: () => void }) {
  useEffect(() => { apiFetch(`/api/stories/${story.id}/view`, { method: "POST" }); }, [story.id]);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
        className="relative w-full max-w-sm mx-4 rounded-2xl overflow-hidden bg-card shadow-2xl" onClick={e => e.stopPropagation()}>
        <Button variant="ghost" size="icon" className="absolute top-3 right-3 z-10 bg-black/40 text-white rounded-full" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
        {story.imageUrl && <img src={story.imageUrl} alt="story" className="w-full object-cover max-h-[70vh]" />}
        {!story.imageUrl && (
          <div className="w-full h-64 bg-gradient-to-br from-primary/30 to-purple-500/30 flex items-center justify-center">
            <p className="text-2xl font-bold text-foreground px-6 text-center">{story.content}</p>
          </div>
        )}
        {story.imageUrl && story.content && (
          <div className="absolute bottom-16 left-0 right-0 px-4">
            <p className="text-white text-lg font-bold text-center drop-shadow-lg">{story.content}</p>
          </div>
        )}
        <div className="flex items-center gap-3 px-4 py-3 border-t">
          <Avatar className="w-8 h-8">
            <AvatarImage src={story.author?.avatarUrl ?? undefined} />
            <AvatarFallback className="text-xs bg-primary/10 text-primary">{story.author?.displayName?.charAt(0).toUpperCase() ?? "?"}</AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="font-semibold text-sm">{story.author?.displayName}</p>
            <p className="text-xs text-muted-foreground">{timeAgo(story.createdAt)}</p>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Eye className="w-3.5 h-3.5" /> {story.viewCount}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function Feed() {
  const { data: currentUser } = useGetMe();
  const { toast } = useToast();
  const [posts, setPosts] = useState<Post[]>([]);
  const [storyGroups, setStoryGroups] = useState<StoryGroup[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [postContent, setPostContent] = useState("");
  const [postImageUrl, setPostImageUrl] = useState("");
  const [showImageInput, setShowImageInput] = useState(false);
  const [showSongForm, setShowSongForm] = useState(false);
  const [songTitle, setSongTitle] = useState("");
  const [songArtist, setSongArtist] = useState("");
  const [songUrl, setSongUrl] = useState("");
  const [songCoverUrl, setSongCoverUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [activeStory, setActiveStory] = useState<Story | null>(null);
  const [showStoryForm, setShowStoryForm] = useState(false);
  const [storyContent, setStoryContent] = useState("");
  const [storyImageUrl, setStoryImageUrl] = useState("");
  const [submittingStory, setSubmittingStory] = useState(false);
  const [tab, setTab] = useState<"feed" | "saved">("feed");
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);

  const loadFeed = async () => {
    try {
      const [postsRes, storiesRes] = await Promise.all([apiFetch("/api/posts/feed"), apiFetch("/api/stories/feed")]);
      const [postsData, storiesData] = await Promise.all([postsRes.json(), storiesRes.json()]);
      setPosts(postsData);
      setStoryGroups(storiesData);
    } catch { toast({ title: "Failed to load feed", variant: "destructive" }); }
    finally { setLoadingPosts(false); }
  };

  const loadSaved = async () => {
    try {
      const res = await apiFetch("/api/posts/saved");
      setSavedPosts(await res.json());
    } catch { /* silent */ }
  };

  useEffect(() => {
    loadFeed();
    const interval = setInterval(loadFeed, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => { if (tab === "saved") loadSaved(); }, [tab]);

  const hasPostContent = postContent.trim() || postImageUrl.trim() || songTitle.trim();

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasPostContent) return;
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          content: postContent.trim(),
          imageUrl: postImageUrl.trim() || null,
          songTitle: songTitle.trim() || null,
          songArtist: songArtist.trim() || null,
          songUrl: songUrl.trim() || null,
          songCoverUrl: songCoverUrl.trim() || null,
        }),
      });
      const newPost = await res.json();
      setPosts(v => [newPost, ...v]);
      setPostContent(""); setPostImageUrl(""); setSongTitle(""); setSongArtist(""); setSongUrl(""); setSongCoverUrl("");
      setShowImageInput(false); setShowSongForm(false);
      toast({ title: "Post shared!" });
    } catch { toast({ title: "Failed to create post", variant: "destructive" }); }
    finally { setSubmitting(false); }
  };

  const handleDeletePost = async (postId: number) => {
    await apiFetch(`/api/posts/${postId}`, { method: "DELETE" });
    setPosts(v => v.filter(p => p.id !== postId));
    setSavedPosts(v => v.filter(p => p.id !== postId));
    toast({ title: "Post deleted" });
  };

  const handleLike = async (postId: number) => { await apiFetch(`/api/posts/${postId}/like`, { method: "POST" }); };

  const handleSave = async (postId: number) => {
    await apiFetch(`/api/posts/${postId}/save`, { method: "POST" });
    if (tab === "saved") loadSaved();
  };

  const handleComment = (postId: number) => {
    setPosts(v => v.map(p => p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p));
  };

  const handlePostStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyContent.trim() && !storyImageUrl.trim()) return;
    setSubmittingStory(true);
    try {
      await apiFetch("/api/stories", { method: "POST", body: JSON.stringify({ content: storyContent.trim() || null, imageUrl: storyImageUrl.trim() || null }) });
      setStoryContent(""); setStoryImageUrl(""); setShowStoryForm(false);
      toast({ title: "Story posted! Expires in 24h." });
      await loadFeed();
    } catch { toast({ title: "Failed to post story", variant: "destructive" }); }
    finally { setSubmittingStory(false); }
  };

  const displayPosts = tab === "feed" ? posts : savedPosts;

  return (
    <div className="flex-1 overflow-y-auto bg-background">
      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">

        {/* Stories row */}
        <div className="bg-card border rounded-2xl p-4">
          <div className="flex items-center gap-4 overflow-x-auto pb-1 scrollbar-hide">
            <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
              onClick={() => setShowStoryForm(v => !v)} className="flex flex-col items-center gap-1.5 shrink-0">
              <div className="w-14 h-14 bg-primary/10 border-2 border-dashed border-primary/40 rounded-full flex items-center justify-center hover:bg-primary/20 transition-colors">
                <Plus className="w-5 h-5 text-primary" />
              </div>
              <span className="text-xs text-muted-foreground font-medium">Add Story</span>
            </motion.button>
            {storyGroups.length === 0 && <p className="text-sm text-muted-foreground px-2">No stories yet</p>}
            {storyGroups.map((group, i) => <StoryBubble key={i} group={group} onView={setActiveStory} />)}
          </div>
          <AnimatePresence>
            {showStoryForm && (
              <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                onSubmit={handlePostStory} className="mt-4 space-y-2 border-t pt-4">
                <Input placeholder="Story text..." value={storyContent} onChange={e => setStoryContent(e.target.value)} className="rounded-xl" />
                <Input placeholder="Image URL (optional)..." value={storyImageUrl} onChange={e => setStoryImageUrl(e.target.value)} className="rounded-xl" />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" className="rounded-xl" disabled={(!storyContent.trim() && !storyImageUrl.trim()) || submittingStory}>Post Story</Button>
                  <Button type="button" variant="ghost" size="sm" className="rounded-xl" onClick={() => setShowStoryForm(false)}>Cancel</Button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Create post */}
        <div className="bg-card border rounded-2xl p-4 space-y-3">
          <div className="flex gap-3">
            <Avatar className="w-10 h-10 shrink-0">
              <AvatarImage src={currentUser?.avatarUrl ?? undefined} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold">{currentUser?.displayName?.charAt(0).toUpperCase() ?? "?"}</AvatarFallback>
            </Avatar>
            <Textarea
              placeholder={`What's on your mind, ${currentUser?.displayName?.split(" ")[0] ?? "there"}?`}
              value={postContent}
              onChange={e => setPostContent(e.target.value)}
              className="resize-none rounded-2xl bg-secondary/50 border-transparent focus-visible:ring-primary/30 min-h-[56px] text-[15px]"
              rows={2}
            />
          </div>

          <AnimatePresence>
            {showImageInput && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                <Input placeholder="Paste image URL..." value={postImageUrl} onChange={e => setPostImageUrl(e.target.value)} className="rounded-xl" />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showSongForm && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="bg-primary/5 border border-primary/20 rounded-2xl p-3 space-y-2">
                <p className="text-xs font-semibold text-primary flex items-center gap-1.5"><Music className="w-3.5 h-3.5" /> Now Listening</p>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Song title *" value={songTitle} onChange={e => setSongTitle(e.target.value)} className="rounded-xl text-sm" />
                  <Input placeholder="Artist name" value={songArtist} onChange={e => setSongArtist(e.target.value)} className="rounded-xl text-sm" />
                </div>
                <Input placeholder="Spotify / YouTube link (optional)" value={songUrl} onChange={e => setSongUrl(e.target.value)} className="rounded-xl text-sm" />
                <Input placeholder="Album cover image URL (optional)" value={songCoverUrl} onChange={e => setSongCoverUrl(e.target.value)} className="rounded-xl text-sm" />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between pt-1 border-t flex-wrap gap-2">
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="sm"
                className={`gap-1.5 rounded-xl text-sm font-medium ${showImageInput ? "text-primary bg-primary/10" : "text-muted-foreground"}`}
                onClick={() => setShowImageInput(v => !v)}>
                <Image className="w-4 h-4" /> Photo
              </Button>
              <Button type="button" variant="ghost" size="sm"
                className={`gap-1.5 rounded-xl text-sm font-medium ${showSongForm ? "text-primary bg-primary/10" : "text-muted-foreground"}`}
                onClick={() => setShowSongForm(v => !v)}>
                <Music className="w-4 h-4" /> Song
              </Button>
            </div>
            <Button onClick={handlePost} size="sm" className="rounded-xl px-5 font-semibold" disabled={!hasPostContent || submitting}>
              {submitting ? "Posting..." : "Post"}
            </Button>
          </div>
        </div>

        {/* Feed / Saved tabs */}
        <div className="flex gap-1 bg-card border rounded-2xl p-1">
          {(["feed", "saved"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all capitalize ${tab === t ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              {t === "saved" ? "🔖 Saved" : "📰 Feed"}
            </button>
          ))}
        </div>

        {/* Posts */}
        {loadingPosts && tab === "feed" ? (
          <div className="text-center text-muted-foreground py-12">Loading feed...</div>
        ) : displayPosts.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto text-3xl">{tab === "saved" ? "🔖" : "📰"}</div>
            <p className="font-semibold text-lg">{tab === "saved" ? "No saved posts" : "Your feed is empty"}</p>
            <p className="text-muted-foreground text-sm">{tab === "saved" ? "Bookmark posts to save them here" : "Add friends and share posts to see updates here."}</p>
          </div>
        ) : (
          displayPosts.map(post => (
            <PostCard key={post.id} post={post} currentUserId={currentUser?.id}
              onDelete={handleDeletePost} onLike={handleLike} onSave={handleSave} onComment={handleComment} />
          ))
        )}
      </div>

      <AnimatePresence>
        {activeStory && <StoryModal story={activeStory} onClose={() => setActiveStory(null)} />}
      </AnimatePresence>
    </div>
  );
}
