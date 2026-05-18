import { useState, useEffect, useRef } from "react";
import { useGetConversations, useListMessages, useSendMessage, useGetMe, getListMessagesQueryKey, getGetConversationsQueryKey } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Send, Menu, MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function Chat() {
  const { data: currentUser } = useGetMe();
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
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

  return (
    <div className="flex w-full h-full divide-x relative">
      {/* Sidebar - Conversations List */}
      <div className={`w-full md:w-80 lg:w-96 flex-col bg-background/50 backdrop-blur-sm ${activeConversationId ? 'hidden md:flex' : 'flex'}`}>
        <div className="p-4 border-b h-[72px] flex items-center shrink-0">
          <h1 className="text-xl font-bold tracking-tight">Messages</h1>
        </div>
        <div className="p-2 overflow-y-auto flex-1">
          {isConvosLoading ? (
            <div className="p-4 text-center text-muted-foreground">Loading...</div>
          ) : conversations?.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">No conversations yet</div>
          ) : (
            conversations?.map((conv) => {
              const otherUser = conv.participants.find(p => p.id !== currentUser?.id);
              const isActive = conv.id === activeConversationId;
              
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConversationId(conv.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all mb-1 ${isActive ? 'bg-secondary' : 'hover:bg-secondary/50'}`}
                >
                  <div className="relative">
                    <Avatar className="w-12 h-12">
                      <AvatarImage src={otherUser?.avatarUrl || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary">{otherUser?.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    {otherUser?.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-background rounded-full"></span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <h3 className="font-semibold text-[15px] truncate">{otherUser?.displayName || 'Unknown'}</h3>
                      {conv.lastMessage && (
                        <span className="text-xs text-muted-foreground whitespace-nowrap ml-2">
                          {new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className={`text-sm truncate ${conv.unreadCount ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                      {conv.lastMessage ? (
                        conv.lastMessage.senderId === currentUser?.id ? `You: ${conv.lastMessage.content}` : conv.lastMessage.content
                      ) : (
                        "Started a conversation"
                      )}
                    </p>
                  </div>
                  {!!conv.unreadCount && conv.unreadCount > 0 && (
                    <div className="w-5 h-5 bg-primary rounded-full flex items-center justify-center text-[10px] font-bold text-primary-foreground">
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
      <div className={`flex-1 flex-col bg-card ${!activeConversationId ? 'hidden md:flex' : 'flex'} w-full md:w-auto h-full absolute top-0 left-0 right-0 md:relative z-10 md:z-auto`}>
        {activeConversationId ? (
          <>
            {/* Chat Header */}
            <div className="h-[72px] border-b flex items-center px-4 shrink-0 bg-background/50 backdrop-blur-sm sticky top-0 z-10">
              <Button variant="ghost" size="icon" className="md:hidden mr-2" onClick={() => setActiveConversationId(null)}>
                <Menu className="w-5 h-5" />
              </Button>
              <div className="flex items-center gap-3">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={partner?.avatarUrl || undefined} />
                  <AvatarFallback className="bg-primary/10 text-primary">{partner?.displayName?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="font-semibold">{partner?.displayName || 'Unknown User'}</h2>
                  <p className="text-xs text-muted-foreground">{partner?.isOnline ? 'Online' : 'Offline'}</p>
                </div>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {isMessagesLoading ? (
                <div className="text-center text-muted-foreground">Loading messages...</div>
              ) : (
                messages?.map((msg, idx) => {
                  const isMe = msg.senderId === currentUser?.id;
                  const showAvatar = !isMe && (idx === messages.length - 1 || messages[idx + 1]?.senderId !== msg.senderId);
                  
                  return (
                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} gap-2`}>
                      {!isMe && (
                        <div className="w-8 shrink-0 flex items-end">
                          {showAvatar && (
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={msg.sender?.avatarUrl || undefined} />
                              <AvatarFallback className="text-xs">{msg.sender?.displayName?.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      )}
                      
                      <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[70%]`}>
                        <div 
                          className={`px-4 py-2.5 rounded-2xl ${
                            isMe 
                              ? 'bg-primary text-primary-foreground rounded-br-sm' 
                              : 'bg-secondary text-secondary-foreground rounded-bl-sm'
                          }`}
                        >
                          <p className="text-[15px] leading-relaxed break-words">{msg.content}</p>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-1 px-1">
                          {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 border-t bg-background shrink-0">
              <form onSubmit={handleSendMessage} className="flex gap-2 items-center bg-secondary/50 p-1.5 rounded-full border border-transparent focus-within:border-primary/30 transition-all">
                <Input 
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Message..." 
                  className="flex-1 border-0 focus-visible:ring-0 shadow-none bg-transparent h-10 px-4"
                  disabled={sendMessageMutation.isPending}
                />
                <Button 
                  type="submit" 
                  size="icon" 
                  className="rounded-full shrink-0 w-10 h-10 transition-transform active:scale-95" 
                  disabled={!message.trim() || sendMessageMutation.isPending}
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground space-y-4">
            <div className="w-16 h-16 bg-secondary rounded-full flex items-center justify-center">
              <MessageCircle className="w-8 h-8 text-primary/40" />
            </div>
            <p className="text-lg">Select a conversation to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
}