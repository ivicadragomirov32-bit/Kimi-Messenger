import { useState } from "react";
import { useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { User, Calendar, Mail, Shield, Smile } from "lucide-react";

const profileSchema = z.object({
  displayName: z.string().min(2, "Display name must be at least 2 characters").max(50),
  bio: z.string().max(160).optional().nullable(),
  avatarUrl: z.string().url("Must be a valid URL").optional().nullable().or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const MOOD_EMOJIS = [
  "😀","😂","😍","🥰","😎","🤔","😴","🥳","😭","😤",
  "🔥","💯","🎉","✨","💪","🙏","❤️","💔","🌟","⭐",
  "🎵","🎸","🎮","📚","☕","🍕","🌈","🌙","☀️","🌊",
];

const apiFetch = (url: string, opts: RequestInit = {}) =>
  fetch(url, { ...opts, headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("kimi_token") ?? ""}`, ...(opts.headers ?? {}) } });

export default function Settings() {
  const { data: user } = useGetMe();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mood, setMood] = useState(user?.mood ?? "");
  const [moodInput, setMoodInput] = useState(user?.mood ?? "");
  const [savingMood, setSavingMood] = useState(false);
  const [showMoodPicker, setShowMoodPicker] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: user?.displayName || "",
      bio: user?.bio || "",
      avatarUrl: user?.avatarUrl || "",
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    setIsSubmitting(true);
    try {
      const res = await apiFetch("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({ displayName: values.displayName, bio: values.bio || null, avatarUrl: values.avatarUrl || null }),
      });
      if (!res.ok) throw new Error("Failed to update profile");
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      toast({ title: "Profile updated successfully" });
    } catch (error) {
      toast({ title: "Error updating profile", description: error instanceof Error ? error.message : "Unknown error", variant: "destructive" });
    } finally { setIsSubmitting(false); }
  };

  const saveMood = async () => {
    setSavingMood(true);
    try {
      await apiFetch("/api/users/me/mood", { method: "PATCH", body: JSON.stringify({ mood: moodInput || null }) });
      setMood(moodInput);
      setShowMoodPicker(false);
      await queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
      toast({ title: moodInput ? `Mood set to ${moodInput}` : "Mood cleared" });
    } catch {
      toast({ title: "Failed to update mood", variant: "destructive" });
    } finally { setSavingMood(false); }
  };

  const currentAvatarUrl = form.watch("avatarUrl") || user?.avatarUrl;
  const currentDisplayName = form.watch("displayName") || user?.displayName || "?";

  if (!user) return null;

  return (
    <div className="flex-1 overflow-y-auto bg-background p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-1">Settings</h1>
          <p className="text-muted-foreground">Manage your account settings and preferences.</p>
        </div>

        {/* Mood Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Smile className="w-5 h-5 text-primary" /> Mood Status</CardTitle>
            <CardDescription>Set an emoji that reflects how you're feeling. It appears on your profile.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-secondary/50 border rounded-2xl flex items-center justify-center text-4xl shadow-inner">
                {moodInput || <span className="text-muted-foreground text-2xl">?</span>}
              </div>
              <div className="flex-1 space-y-2">
                <Input
                  placeholder="Type emoji or text mood (e.g. 🎵 vibing)"
                  value={moodInput}
                  onChange={e => setMoodInput(e.target.value)}
                  className="rounded-xl"
                  maxLength={50}
                />
                <Button type="button" variant="outline" size="sm" className="rounded-xl text-xs gap-1.5"
                  onClick={() => setShowMoodPicker(v => !v)}>
                  <Smile className="w-3.5 h-3.5" /> Quick pick emoji
                </Button>
              </div>
            </div>

            {showMoodPicker && (
              <div className="flex flex-wrap gap-1.5 bg-secondary/30 rounded-2xl p-3 border">
                {MOOD_EMOJIS.map(e => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => { setMoodInput(e); setShowMoodPicker(false); }}
                    className="w-10 h-10 rounded-xl text-xl hover:bg-secondary transition-colors flex items-center justify-center"
                  >{e}</button>
                ))}
              </div>
            )}

            <div className="flex gap-2">
              <Button size="sm" className="rounded-xl" onClick={saveMood} disabled={savingMood}>
                {savingMood ? "Saving..." : "Save Mood"}
              </Button>
              {moodInput && (
                <Button size="sm" variant="outline" className="rounded-xl" onClick={() => { setMoodInput(""); }}>
                  Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Profile Card */}
        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Update your photo and personal details here.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-8 mb-8 items-center md:items-start">
              <div className="relative shrink-0">
                <Avatar className="w-32 h-32 border-4 border-background shadow-lg">
                  <AvatarImage src={currentAvatarUrl || undefined} className="object-cover" />
                  <AvatarFallback className="text-4xl bg-primary/10 text-primary">{currentDisplayName.charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
                {(mood || moodInput) && (
                  <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-card border-2 border-background rounded-full flex items-center justify-center text-xl shadow-md">
                    {mood || moodInput}
                  </div>
                )}
              </div>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 flex-1 w-full">
                  <FormField control={form.control} name="avatarUrl" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Avatar URL</FormLabel>
                      <FormControl><Input placeholder="https://example.com/avatar.jpg" {...field} value={field.value || ""} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="displayName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display Name</FormLabel>
                      <FormControl><Input placeholder="Your name" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="bio" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bio</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Tell us a little bit about yourself" className="resize-none" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving..." : "Save Changes"}</Button>
                </form>
              </Form>
            </div>
          </CardContent>
        </Card>

        {/* Account Info */}
        <Card>
          <CardHeader>
            <CardTitle>Account Info</CardTitle>
            <CardDescription>Read-only information about your account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { icon: <User className="w-5 h-5 text-muted-foreground" />, label: "Username", value: `@${user.username}` },
              { icon: <Mail className="w-5 h-5 text-muted-foreground" />, label: "Email", value: user.email },
              { icon: <Shield className="w-5 h-5 text-muted-foreground" />, label: "Role", value: user.role.charAt(0).toUpperCase() + user.role.slice(1) },
              { icon: <Calendar className="w-5 h-5 text-muted-foreground" />, label: "Joined", value: new Date(user.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) },
            ].map(({ icon, label, value }) => (
              <div key={label} className="flex items-center gap-3 bg-secondary/30 p-3 rounded-xl border">
                {icon}
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-sm text-muted-foreground">{value}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
