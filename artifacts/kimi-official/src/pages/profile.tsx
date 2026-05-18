import { useParams } from "wouter";
import { useGetUserById, useGetMe, useCreateConversation, getGetConversationsQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MessageCircle, MapPin, Calendar, Link as LinkIcon } from "lucide-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";

export default function Profile() {
  const params = useParams();
  const userId = parseInt(params.userId || "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useGetUserById(userId, {
    query: { enabled: !!userId }
  });
  
  const { data: currentUser } = useGetMe();
  const isMe = currentUser?.id === userId;
  
  const createConversation = useCreateConversation();

  const handleMessage = () => {
    if (isMe) return;
    createConversation.mutate({ data: { userId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        setLocation("/"); // Navigate to chat
      }
    });
  };

  if (isLoading) {
    return <div className="flex-1 flex items-center justify-center">Loading profile...</div>;
  }

  if (!user) {
    return <div className="flex-1 flex items-center justify-center text-muted-foreground">User not found</div>;
  }

  return (
    <div className="flex-1 overflow-y-auto bg-background">
      <div className="h-48 bg-gradient-to-r from-primary/20 to-primary/40 relative"></div>
      
      <div className="max-w-3xl mx-auto px-8 pb-12">
        <div className="relative -mt-20 flex justify-between items-end mb-6">
          <Avatar className="w-40 h-40 border-4 border-background shadow-xl">
            <AvatarImage src={user.avatarUrl || undefined} className="object-cover" />
            <AvatarFallback className="text-4xl bg-primary/10 text-primary">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
          
          {!isMe && (
            <Button size="lg" className="mb-4 shadow-md rounded-full px-6" onClick={handleMessage} disabled={createConversation.isPending}>
              <MessageCircle className="w-5 h-5 mr-2" />
              {createConversation.isPending ? "Starting..." : "Message"}
            </Button>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-foreground">{user.displayName}</h1>
            <p className="text-lg text-muted-foreground">@{user.username}</p>
          </div>

          {user.bio && (
            <div className="text-foreground/90 text-lg leading-relaxed max-w-2xl">
              {user.bio}
            </div>
          )}

          <div className="flex flex-wrap gap-4 pt-4 border-t text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>Joined {new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}