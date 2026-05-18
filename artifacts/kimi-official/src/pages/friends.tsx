import { useState } from "react";
import { useGetFriends, useGetFriendRequests, useSearchUsers, useSendFriendRequest, useAcceptFriendRequest, useRejectFriendRequest, useRemoveFriend, getGetFriendsQueryKey, getGetFriendRequestsQueryKey, getSearchUsersQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, UserPlus, UserMinus, Check, X } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";

export default function Friends() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: friends, isLoading: isFriendsLoading } = useGetFriends();
  const { data: requests, isLoading: isRequestsLoading } = useGetFriendRequests();
  const { data: searchResults, isLoading: isSearchLoading } = useSearchUsers({ q: debouncedQuery }, {
    query: { enabled: debouncedQuery.length > 2 }
  });

  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const rejectRequest = useRejectFriendRequest();
  const removeFriend = useRemoveFriend();

  // Simple debounce for search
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

  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-hidden">
      <div className="h-[72px] border-b flex items-center px-8 shrink-0 bg-card">
        <h1 className="text-2xl font-bold">Friends</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-8">
        <div className="max-w-4xl mx-auto">
          <Tabs defaultValue="all" className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-md mb-8 h-12">
              <TabsTrigger value="all" className="text-base">All Friends</TabsTrigger>
              <TabsTrigger value="requests" className="text-base relative">
                Requests
                {requests && requests.received.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive rounded-full text-[10px] text-destructive-foreground flex items-center justify-center font-bold">
                    {requests.received.length}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="add" className="text-base">Add Friend</TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-4">
              {isFriendsLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading...</div>
              ) : friends?.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-secondary/20">
                  <p className="text-lg font-medium text-foreground mb-2">You don't have any friends yet</p>
                  <p className="text-muted-foreground">Go to the Add Friend tab to find people you know.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {friends?.map(friend => (
                    <div key={friend.id} className="flex items-center justify-between p-4 border rounded-xl bg-card hover:border-primary/30 transition-colors">
                      <Link href={`/profile/${friend.id}`} className="flex items-center gap-4 cursor-pointer flex-1">
                        <Avatar className="w-12 h-12">
                          <AvatarImage src={friend.avatarUrl || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary">{friend.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div>
                          <h3 className="font-semibold text-lg">{friend.displayName}</h3>
                          <p className="text-sm text-muted-foreground">@{friend.username}</p>
                        </div>
                      </Link>
                      <Button variant="ghost" size="icon" onClick={() => handleRemove(friend.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                        <UserMinus className="w-5 h-5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="requests" className="space-y-8">
              <div>
                <h2 className="text-xl font-semibold mb-4 text-foreground/80">Pending Requests ({requests?.received.length || 0})</h2>
                {requests?.received.length === 0 ? (
                  <p className="text-muted-foreground py-4">No pending friend requests.</p>
                ) : (
                  <div className="space-y-3">
                    {requests?.received.map(req => (
                      <div key={req.id} className="flex items-center justify-between p-4 border rounded-xl bg-card">
                        <div className="flex items-center gap-4">
                          <Avatar className="w-10 h-10">
                            <AvatarImage src={req.fromUser?.avatarUrl || undefined} />
                            <AvatarFallback>{req.fromUser?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-medium">{req.fromUser?.displayName}</h3>
                            <p className="text-sm text-muted-foreground">@{req.fromUser?.username}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleAccept(req.id)} className="bg-primary hover:bg-primary/90 text-primary-foreground">
                            <Check className="w-4 h-4 mr-1" /> Accept
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => handleReject(req.id)}>
                            <X className="w-4 h-4 mr-1" /> Decline
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {requests && requests.sent.length > 0 && (
                <div>
                  <h2 className="text-lg font-semibold mb-4 text-foreground/60">Sent Requests</h2>
                  <div className="space-y-3">
                    {requests.sent.map(req => (
                      <div key={req.id} className="flex items-center justify-between p-3 border rounded-xl bg-secondary/30 opacity-70">
                        <div className="flex items-center gap-3">
                          <Avatar className="w-8 h-8">
                            <AvatarFallback>{req.toUser?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <span className="font-medium">{req.toUser?.displayName}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">Pending</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="add" className="space-y-6">
              <div className="relative">
                <Search className="absolute left-3 top-3 w-5 h-5 text-muted-foreground" />
                <Input 
                  placeholder="Search users by username or name..." 
                  className="pl-10 h-12 text-lg bg-card"
                  value={searchQuery}
                  onChange={handleSearchChange}
                />
              </div>

              {debouncedQuery.length > 2 && (
                <div className="space-y-3">
                  {isSearchLoading ? (
                    <div className="text-center py-4 text-muted-foreground">Searching...</div>
                  ) : searchResults?.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">No users found matching "{debouncedQuery}"</div>
                  ) : (
                    searchResults?.map(user => (
                      <div key={user.id} className="flex items-center justify-between p-4 border rounded-xl bg-card">
                        <div className="flex items-center gap-4">
                          <Avatar className="w-12 h-12">
                            <AvatarImage src={user.avatarUrl || undefined} />
                            <AvatarFallback>{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div>
                            <h3 className="font-medium text-lg">{user.displayName}</h3>
                            <p className="text-sm text-muted-foreground">@{user.username}</p>
                          </div>
                        </div>
                        <Button 
                          variant="secondary" 
                          onClick={() => handleSendRequest(user.id)}
                          disabled={sendRequest.isPending}
                        >
                          <UserPlus className="w-4 h-4 mr-2" />
                          Add Friend
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}