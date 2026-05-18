import { useState, useEffect, useRef } from "react";
import { useGetConversations, useListMessages, useSendMessage, useGetMe, getListMessagesQueryKey, getGetConversationsQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Send, Menu, MessageCircle, Smile } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

export default function Chat() {
  const { data: currentUser } = useGetMe();
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: conversations, isLoading: isConvosLoading } = useGetConversations({
    query: {
      refetchInterval: 5000
    }
  });

  const { data: messages, isLoading: isMessagesLoading } = useListMessages(activeConversationId as number, {
    query: {
      enabled: !!activeConversationId,
      refetchInterval: 3000
    }
  });

  const sendMessageMutation = useSendMessage();

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // Select first conversation if none selected
  useEffect(() => {
    if (conversations && conversations.length > 0 && !activeConversationId) {
      setActiveConversationId(conversations[0].id);
    }
  }, [conversations, activeConversationId]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !activeConversationId) return;

    sendMessageMutation.mutate(
      { conversationId: activeConversationId, data: { content: message.trim() } },
      {
        onSuccess: () => {
          setMessage("");
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(activeConversationId) });
          queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        }
      }
    );
  };

  const activeConversation = conversations?.find(c => c.id === activeConversationId);
  const partner = activeConversation?.participants.find(p => p.id !== currentUser?.id);

  const filteredConversations = conversations?.filter(c => {
    const p = c.participants.find(user => user.id !== currentUser?.id);
    return p?.displayName.toLowerCase().includes(searchQuery.toLowerCase()) || 
           p?.username.toLowerCase().includes(searchQuery.toLowerCase());
  });

  return (
    <div className="flex w-full h-full divide-x relative bg-background">
      {/* Sidebar - Conversations List */}
      <div className={`w-full md:w-80 lg:w-96 flex-col bg-card ${activeConversationId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b shrink-0 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              placeholder="Search conversations..." 
              className="pl-9 bg-secondary/50 border-transparent focus-visible:ring-primary/50"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="p-3 overflow-y-auto flex-1 space-y-1">
          {isConvosLoading ? (
            <div className="p-4 text-center text-muted-foreground">Loading...</div>
          ) : filteredConversations?.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">No conversations found</div>
          ) : (
            filteredConversations?.map((conv) => {
              const otherUser = conv.participants.find(p => p.id !== currentUser?.id);
              const isActive = conv.id === activeConversationId;
              
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConversationId(conv.id)}
                  className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-all ${
                    isActive 
                      ? 'bg-gradient-to-r from-primary/10 to-purple-500/5 dark:from-primary/20 dark:to-purple-500/10' 
                      : 'hover:bg-secondary/60'
                  }`}
                >
                  <div className="relative">
                    <Avatar className="w-12 h-12 border shadow-sm">
                      <AvatarImage src={otherUser?.avatarUrl || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary">{otherUser?.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    {otherUser?.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-background rounded-full"></span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h3 className="font-semibold text-[15px] truncate">{otherUser?.displayName || 'Unknown'}</h3>
                      {conv.lastMessage && (
                        <span className="text-[11px] text-muted-foreground whitespace-nowrap ml-2">
                          {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className={`text-sm truncate ${conv.unreadCount ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                      {conv.lastMessage ? (
                         conv.lastMessage.content
                      ) : (
                        "Started a conversation"
                      )}
                    </p>
                  </div>
                  {!!conv.unreadCount && conv.unreadCount > 0 && (
                    <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center text-[10px] font-bold text-primary-foreground shadow-sm">
                      {conv.unreadCount}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`flex-1 flex-col bg-background ${!activeConversationId ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full absolute top-0 left-0 right-0 md:relative z-10 md:z-auto`}>
        {activeConversationId ? (
          <>
            {/* Chat Header */}
            <div className="h-[76px] border-b flex items-center px-6 shrink-0 bg-card/80 backdrop-blur-md sticky top-0 z-10">
              <Button variant="ghost" size="icon" className="md:hidden mr-3 -ml-2" onClick={() => setActiveConversationId(null)}>
                <Menu className="w-5 h-5" />
              </Button>
              <div className="flex items-center gap-3">
                <Avatar className="w-10 h-10 border shadow-sm">
                  <AvatarImage src={partner?.avatarUrl || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary">{partner?.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="font-bold text-base leading-none mb-1">{partner?.displayName || 'Unknown User'}</h2>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${partner?.isOnline ? 'bg-green-500' : 'bg-muted-foreground'}`}></span>
                    <p className="text-xs text-muted-foreground font-medium">{partner?.isOnline ? 'Online now' : 'Offline'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-6 flex flex-col">
              {isMessagesLoading ? (
                <div className="text-center text-muted-foreground m-auto">Loading messages...</div>
              ) : (
                <div className="space-y-4 mt-auto">
                  <AnimatePresence initial={false}>
                    {messages?.map((msg, idx) => {
                      const isMe = msg.senderId === currentUser?.id;
                      const prevMsg = messages[idx - 1];
                      const nextMsg = messages[idx + 1];
                      
                      // Group logic
                      const isSameSenderAsPrev = prevMsg && prevMsg.senderId === msg.senderId;
                      const isSameSenderAsNext = nextMsg && nextMsg.senderId === msg.senderId;
                      
                      // Time gap logic (e.g. > 10 mins = new group)
                      const timeGap = prevMsg ? new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() : 0;
                      const isNewTimeGroup = timeGap > 10 * 60 * 1000;
                      
                      const showAvatar = !isMe && (!isSameSenderAsNext || isNewTimeGroup);
                      const shouldGroup = isSameSenderAsPrev && !isNewTimeGroup;

                      // Date separator logic (different day)
                      const prevDate = prevMsg ? new Date(prevMsg.createdAt).toLocaleDateString() : null;
                      const currDate = new Date(msg.createdAt).toLocaleDateString();
                      const showDateSeparator = prevDate !== currDate;
                      
                      return (
                        <div key={msg.id} className="flex flex-col">
                          {showDateSeparator && (
                            <div className="flex justify-center my-6">
                              <span className="bg-secondary/50 text-muted-foreground text-xs font-medium px-3 py-1 rounded-full">
                                {new Date(msg.createdAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                          )}
                          
                          <motion.div 
                            initial={{ opacity: 0, y: 10 }} 
                            animate={{ opacity: 1, y: 0 }}
                            className={`flex ${isMe ? 'justify-end' : 'justify-start'} gap-2 ${shouldGroup ? 'mt-1' : 'mt-4'}`}
                          >
                            {!isMe && (
                              <div className="w-8 shrink-0 flex items-end">
                                {showAvatar && (
                                  <Avatar className="w-8 h-8 shadow-sm">
                                    <AvatarImage src={msg.sender?.avatarUrl || undefined} />
                                    <AvatarFallback className="text-xs bg-primary/10 text-primary">{msg.sender?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                                  </Avatar>
                                )}
                              </div>
                            )}
                            
                            <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[75%]`}>
                              <div 
                                className={`px-4 py-2.5 shadow-sm ${
                                  isMe 
                                    ? 'bg-gradient-to-br from-primary to-purple-500 text-white rounded-2xl rounded-tr-sm' 
                                    : 'bg-card border rounded-2xl rounded-tl-sm'
                                }`}
                              >
                                <p className="text-[15px] leading-relaxed break-words">{msg.content}</p>
                              </div>
                              {!isSameSenderAsNext || isNewTimeGroup ? (
                                <span className="text-[11px] text-muted-foreground/70 mt-1.5 px-1 font-medium">
                                  {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              ) : null}
                            </div>
                          </motion.div>
                        </div>
                      );
                    })}
                  </AnimatePresence>
                  <div ref={messagesEndRef} className="h-2" />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-background shrink-0">
              <form onSubmit={handleSendMessage} className="flex gap-2 items-center bg-card border shadow-sm p-2 rounded-full focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary/50 transition-all max-w-4xl mx-auto">
                <Button type="button" variant="ghost" size="icon" className="rounded-full shrink-0 text-muted-foreground hover:text-primary">
                  <Smile className="w-5 h-5" />
                </Button>
                <Input 
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Type a message..." 
                  className="flex-1 border-0 focus-visible:ring-0 shadow-none bg-transparent h-10 px-2 text-[15px]"
                  disabled={sendMessageMutation.isPending}
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  className="rounded-full shrink-0 w-10 h-10 bg-primary text-primary-foreground shadow-md transition-transform active:scale-95" 
                  disabled={!message.trim() || sendMessageMutation.isPending}
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-6 bg-card/30">
            <div className="w-24 h-24 bg-primary/10 rounded-full flex items-center justify-center shadow-inner">
              <MessageCircle className="w-12 h-12 text-primary/60" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-2xl font-bold text-foreground">Your Messages</h3>
              <p className="text-lg">Select a conversation to start chatting</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}