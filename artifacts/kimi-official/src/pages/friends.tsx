import { useState } from "react";
import { useGetFriends, useGetFriendRequests, useSearchUsers, useSendFriendRequest, useAcceptFriendRequest, useRejectFriendRequest, useRemoveFriend, getGetFriendsQueryKey, getGetFriendRequestsQueryKey, getSearchUsersQueryKey, useCreateConversation, getGetConversationsQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, UserPlus, UserMinus, Check, X, Users as UsersIcon, MessageSquare } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

export default function Friends() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: friends, isLoading: isFriendsLoading } = useGetFriends();
  const { data: requests, isLoading: isRequestsLoading } = useGetFriendRequests();
  const { data: searchResults, isLoading: isSearchLoading } = useSearchUsers({ q: debouncedQuery }, {
    query: { enabled: debouncedQuery.length > 2 } as any
  });

  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const rejectRequest = useRejectFriendRequest();
  const removeFriend = useRemoveFriend();
  const createConversation = useCreateConversation();

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
    const timeoutId = setTimeout(() => {
      setDebouncedQuery(e.target.value);
    }, 500);
    return () => clearTimeout(timeoutId);
  };

  const handleSendRequest = (userId: number) => {
    sendRequest.mutate({ data: { toUserId: userId } }, {
      onSuccess: () => {
        toast({ title: "Friend request sent!" });
        queryClient.invalidateQueries({ queryKey: getSearchUsersQueryKey({ q: debouncedQuery }) });
      }
    });
  };

  const handleAccept = (requestId: number) => {
    acceptRequest.mutate({ requestId }, {
      onSuccess: () => {
        toast({ title: "Friend request accepted!" });
        queryClient.invalidateQueries({ queryKey: getGetFriendRequestsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetFriendsQueryKey() });
      }
    });
  };

  const handleReject = (requestId: number) => {
    rejectRequest.mutate({ requestId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetFriendRequestsQueryKey() });
      }
    });
  };

  const handleRemove = (userId: number) => {
    removeFriend.mutate({ userId }, {
      onSuccess: () => {
        toast({ title: "Friend removed." });
        queryClient.invalidateQueries({ queryKey: getGetFriendsQueryKey() });
      }
    });
  };

  const handleMessage = (userId: number) => {
    createConversation.mutate({ data: { userId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        setLocation("/");
      }
    });
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
      <div className="h-[76px] border-b flex items-center px-8 shrink-0 bg-card/80 backdrop-blur-md sticky top-0 z-10">
        <h1 className="text-3xl font-bold tracking-tight">Friends</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-4xl mx-auto">
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-md mb-8 h-14 p-1.5 bg-secondary/50 rounded-2xl">
              <TabsTrigger value="all" className="text-base rounded-xl data-[state=active]:shadow-sm">All Friends</TabsTrigger>
              <TabsTrigger value="requests" className="text-base relative rounded-xl data-[state=active]:shadow-sm">
                Requests
                {requests && requests.received.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive rounded-full text-[10px] text-destructive-foreground flex items-center justify-center font-bold ring-2 ring-background">
                    {requests.received.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="add" className="text-base rounded-xl data-[state=active]:shadow-sm">Add Friend</TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-6">
              {isFriendsLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading friends...</div>
              ) : friends?.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mb-6">
                    <UsersIcon className="w-10 h-10 text-primary/60" />
                  </div>
                  <h2 className="text-2xl font-bold text-foreground mb-2">No friends yet</h2>
                  <p className="text-muted-foreground text-lg max-w-sm">Head over to the Add Friend tab to connect with people you know.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <AnimatePresence>
                    {friends?.map(friend => (
                      <motion.div 
                        key={friend.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="flex items-center justify-between p-4 border rounded-2xl bg-card hover:shadow-md transition-all group"
                      >
                        <Link href={`/profile/${friend.id}`} className="flex items-center gap-4 cursor-pointer flex-1">
                          <div className="relative">
                            <Avatar className="w-14 h-14 border-2 border-background shadow-sm">
                              <AvatarImage src={friend.avatarUrl || undefined} />
                              <AvatarFallback className="bg-primary/10 text-primary text-lg font-medium">{friend.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            {friend.isOnline && (
                              <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-card rounded-full"></span>
                            )}
                          </div>
                          <div>
                            <h3 className="font-bold text-lg leading-tight">{friend.displayName}</h3>
                            <p className="text-sm text-muted-foreground font-medium">@{friend.username}</p>
                          </div>
                        </Link>
                        <div className="flex items-center gap-1">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => handleMessage(friend.id)} 
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-primary hover:bg-primary/10 transition-all rounded-full"
                          >
                            <MessageSquare className="w-5 h-5" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => handleRemove(friend.id)} 
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all rounded-full"
                          >
                            <UserMinus className="w-5 h-5" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </TabsContent>

            <TabsContent value="requests" className="space-y-10">
              <div>
                <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                  Pending Requests 
                  <span className="bg-primary/10 text-primary text-sm px-2.5 py-0.5 rounded-full">{requests?.received.length || 0}</span>
                </h2>
                {requests?.received.length === 0 ? (
                  <div className="p-8 text-center bg-secondary/30 rounded-2xl border border-dashed">
                    <p className="text-muted-foreground font-medium">No pending friend requests.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <AnimatePresence>
                      {requests?.received.map(req => (
                        <motion.div 
                          key={req.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="flex items-center justify-between p-5 border rounded-2xl bg-card shadow-sm"
                        >
                          <div className="flex items-center gap-4">
                            <Avatar className="w-12 h-12">
                              <AvatarImage src={req.fromUser?.avatarUrl || undefined} />
                              <AvatarFallback className="bg-primary/10 text-primary font-medium">{req.fromUser?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div>
                              <h3 className="font-bold text-lg">{req.fromUser?.displayName}</h3>
                              <p className="text-sm text-muted-foreground font-medium">@{req.fromUser?.username}</p>
                            </div>
                          </div>
                          <div className="flex gap-3">
                            <Button onClick={() => handleAccept(req.id)} className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl px-5 shadow-sm">
                              <Check className="w-4 h-4 mr-2" /> Accept
                            </Button>
                            <Button variant="outline" onClick={() => handleReject(req.id)} className="rounded-xl px-5">
                              <X className="w-4 h-4 mr-2" /> Decline
                            </Button>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {requests && requests.sent.length > 0 && (
                <div>
                  <h2 className="text-lg font-bold mb-4 text-muted-foreground">Sent Requests</h2>
                  <div className="space-y-3">
                    {requests.sent.map(req => (
                      <div key={req.id} className="flex items-center justify-between p-4 border border-dashed rounded-2xl bg-secondary/20">
                        <div className="flex items-center gap-4">
                          <Avatar className="w-10 h-10 grayscale">
                            <AvatarFallback>{req.toUser?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="font-semibold text-foreground/70">{req.toUser?.displayName}</span>
                        </div>
                        <span className="text-sm font-medium px-3 py-1 bg-secondary rounded-full text-muted-foreground">Pending</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="add" className="space-y-8">
              <div className="max-w-2xl mx-auto space-y-6">
                <div className="text-center space-y-2 mb-8">
                  <h2 className="text-2xl font-bold">Find Friends</h2>
                  <p className="text-muted-foreground">Search by username or display name to connect</p>
                </div>
                
                <div className="relative shadow-sm">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                  <Input 
                    placeholder="Search users..." 
                    className="pl-12 h-14 text-lg bg-card rounded-2xl border-2 focus-visible:border-primary focus-visible:ring-0 transition-colors"
                    value={searchQuery}
                    onChange={handleSearchChange}
                  />
                </div>

                {debouncedQuery.length > 2 && (
                  <div className="space-y-4 pt-4">
                    {isSearchLoading ? (
                      <div className="text-center py-8 text-muted-foreground">Searching...</div>
                    ) : searchResults?.length === 0 ? (
                      <div className="text-center py-8 bg-secondary/30 rounded-2xl border border-dashed">
                        <p className="text-muted-foreground font-medium">No users found matching "{debouncedQuery}"</p>
                      </div>
                    ) : (
                      <AnimatePresence>
                        {searchResults?.map(user => (
                          <motion.div 
                            key={user.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center justify-between p-5 border rounded-2xl bg-card hover:shadow-md transition-all"
                          >
                            <div className="flex items-center gap-4">
                              <Avatar className="w-12 h-12">
                                <AvatarImage src={user.avatarUrl || undefined} />
                                <AvatarFallback className="bg-primary/10 text-primary font-medium">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              <div>
                                <h3 className="font-bold text-lg">{user.displayName}</h3>
                                <p className="text-sm text-muted-foreground font-medium">@{user.username}</p>
                              </div>
                            </div>
                            <Button 
                              variant="secondary" 
                              className="rounded-xl font-medium hover:bg-primary hover:text-primary-foreground transition-colors"
                              onClick={() => handleSendRequest(user.id)}
                              disabled={sendRequest.isPending}
                            >
                              <UserPlus className="w-4 h-4 mr-2" />
                              Add
                            </Button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}