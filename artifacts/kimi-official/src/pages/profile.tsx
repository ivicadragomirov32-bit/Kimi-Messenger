import { useParams } from "wouter";
import { useGetUserById, useGetMe, useCreateConversation, useSendFriendRequest, useGetFriends, getGetConversationsQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { MessageCircle, Calendar, UserPlus, Check } from "lucide-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

export default function Profile() {
  const params = useParams();
  const userId = parseInt(params.userId || "0", 10);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: user, isLoading } = useGetUserById(userId, {
    query: { enabled: !!userId } as any
  });
  
  const { data: currentUser } = useGetMe();
  const { data: friends } = useGetFriends();
  
  const isMe = currentUser?.id === userId;
  const isFriend = friends?.some(f => f.id === userId);
  
  const createConversation = useCreateConversation();
  const sendRequest = useSendFriendRequest();

  const handleMessage = () => {
    if (isMe) return;
    createConversation.mutate({ data: { userId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        setLocation("/"); // Navigate to chat
      }
    });
  };

  const handleAddFriend = () => {
    if (isMe) return;
    sendRequest.mutate({ data: { toUserId: userId } }, {
      onSuccess: () => {
        toast({ title: "Friend request sent!" });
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
      <div className="h-64 bg-gradient-to-br from-primary/40 via-purple-500/30 to-indigo-600/20 relative shadow-inner">
        <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(to_bottom,transparent,black)]"></div>
      </div>
      
      <div className="max-w-4xl mx-auto px-8 pb-12">
        <div className="relative -mt-24 flex justify-between items-end mb-8">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="relative"
          >
            <Avatar className="w-48 h-48 border-8 border-background shadow-2xl rounded-3xl">
              <AvatarImage src={user.avatarUrl || undefined} className="object-cover rounded-2xl" />
              <AvatarFallback className="text-6xl font-bold bg-primary/10 text-primary rounded-2xl">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
            {user.isOnline && (
              <span className="absolute bottom-4 right-4 w-6 h-6 bg-green-500 border-4 border-background rounded-full shadow-md"></span>
            )}
          </motion.div>
          
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="flex gap-3 mb-6"
          >
            {isMe ? (
              <Button size="lg" variant="outline" className="rounded-xl px-6 font-semibold shadow-sm" onClick={() => setLocation("/settings")}>
                Edit Profile
              </Button>
            ) : (
              <>
                <Button size="lg" className="rounded-xl px-6 font-semibold shadow-xl shadow-primary/20 bg-gradient-to-r from-primary to-purple-500 hover:from-primary/90 hover:to-purple-500/90" onClick={handleMessage} disabled={createConversation.isPending}>
                  <MessageCircle className="w-5 h-5 mr-2" />
                  {createConversation.isPending ? "Starting..." : "Message"}
                </Button>
                
                {isFriend ? (
                  <Button size="lg" variant="secondary" className="rounded-xl px-6 font-semibold pointer-events-none opacity-80" disabled>
                    <Check className="w-5 h-5 mr-2" />
                    Friends
                  </Button>
                ) : (
                  <Button size="lg" variant="outline" className="rounded-xl px-6 font-semibold shadow-sm" onClick={handleAddFriend} disabled={sendRequest.isPending}>
                    <UserPlus className="w-5 h-5 mr-2" />
                    {sendRequest.isPending ? "Sending..." : "Add Friend"}
                  </Button>
                )}
              </>
            )}
          </motion.div>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="space-y-8"
        >
          <div>
            <h1 className="text-4xl font-black text-foreground tracking-tight flex items-center gap-3">
              {user.displayName}
            </h1>
            <p className="text-xl text-muted-foreground font-medium mt-1">@{user.username}</p>
          </div>

          {user.bio ? (
            <div className="bg-secondary/30 rounded-2xl p-6 border border-secondary">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">About</h3>
              <p className="text-foreground/90 text-lg leading-relaxed">
                {user.bio}
              </p>
            </div>
          ) : (
             <div className="bg-secondary/30 rounded-2xl p-6 border border-secondary text-center">
              <p className="text-muted-foreground italic">No bio provided</p>
            </div>
          )}

          <div className="flex flex-wrap gap-6 pt-6 border-t text-muted-foreground">
            <div className="flex items-center gap-2 bg-secondary/50 px-4 py-2 rounded-xl">
              <Calendar className="w-5 h-5 text-primary" />
              <span className="font-medium">Joined {new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}