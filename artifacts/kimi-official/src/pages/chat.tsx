import { useState, useEffect, useRef } from "react";
import { useGetConversations, useListMessages, useSendMessage, useGetMe, getListMessagesQueryKey, getGetConversationsQueryKey, useCreateConversation } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Send, Menu, MessageCircle, Smile, Sparkles } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 mt-2">
      <div className="bg-card border rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1.5 items-center">
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className="w-2 h-2 bg-muted-foreground/60 rounded-full"
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </div>
      <span className="text-xs text-muted-foreground">typing...</span>
    </div>
  );
}

const EMOJI_CATEGORIES = [
  { name: "Smileys", emojis: ["😀", "😂", "😍", "🥰", "😎", "😭", "😤", "🤔", "😴", "🥳"] },
  { name: "Gestures", emojis: ["👍", "👎", "❤️", "🔥", "💯", "🎉", "✨", "👋", "🙏", "💪"] },
  { name: "Nature", emojis: ["🌟", "⭐", "🌈", "🌸", "🍀", "🌙", "☀️", "🌊", "🦋", "🐶"] },
  { name: "Food", emojis: ["🍕", "🍔", "🍜", "🍰", "🍺", "🎂", "🍎", "🍉", "🍓", "☕"] },
];

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

const isImageUrl = (url: string) => /^https?:\/\/.+\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url);

export default function Chat() {
  const { data: currentUser } = useGetMe();
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [reactions, setReactions] = useState<Map<number, {emoji: string; count: number}[]>>(new Map());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const previousMessageCount = useRef<number>(0);
  const queryClient = useQueryClient();
  const createConversationMutation = useCreateConversation();

  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "denied") {
      Notification.requestPermission();
    }
  }, []);

  const { data: conversations, isLoading: isConvosLoading } = useGetConversations({
    query: {
      refetchInterval: 5000
    } as any
  });

  const { data: messages, isLoading: isMessagesLoading } = useListMessages(activeConversationId as number, {
    query: {
      enabled: !!activeConversationId,
      refetchInterval: 3000
    } as any
  });

  const sendMessageMutation = useSendMessage();

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
    
    if (messages && messages.length > 0) {
      const newMsg = messages[messages.length - 1];
      if (messages.length > previousMessageCount.current && previousMessageCount.current > 0) {
        if ("Notification" in window && Notification.permission === "granted" && document.hidden && newMsg.senderId !== currentUser?.id) {
          new Notification(`New message from ${newMsg.sender?.displayName}`, {
            body: newMsg.content.substring(0, 100),
            icon: "/favicon.svg"
          });
        }
      }
      previousMessageCount.current = messages.length;
    }
  }, [messages, currentUser?.id]);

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
          
          if (partner?.displayName === "Kimi Bot") {
            setIsTyping(true);
            setTimeout(() => setIsTyping(false), 3500);
          }
        }
      }
    );
  };

  const handleReact = async (msgId: number, emoji: string) => {
    if (!activeConversationId) return;
    const token = localStorage.getItem("kimi_token");
    
    // Optimistic update
    setReactions(prev => {
      const newReactions = new Map(prev);
      const msgReactions = newReactions.get(msgId) || [];
      const existing = msgReactions.find(r => r.emoji === emoji);
      if (existing) {
        existing.count += 1;
      } else {
        msgReactions.push({ emoji, count: 1 });
      }
      newReactions.set(msgId, [...msgReactions]);
      return newReactions;
    });

    try {
      await fetch(`/api/conversations/${activeConversationId}/messages/${msgId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ emoji })
      });
    } catch (e) {
      console.error("Failed to react to message");
    }
  };

  const handleStartBotChat = async () => {
    try {
      const token = localStorage.getItem("kimi_token");
      const botRes = await fetch("/api/bot/info", { headers: { Authorization: `Bearer ${token}` } });
      const bot = await botRes.json();
      createConversationMutation.mutate({ data: { userId: bot.id } }, {
        onSuccess: (conv) => {
          setActiveConversationId(conv.id);
          queryClient.invalidateQueries({ queryKey: getGetConversationsQueryKey() });
        }
      });
    } catch (e) {
      console.error("Failed to start bot chat", e);
    }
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
                            
                            <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[75%] group relative`}>
                              <AnimatePresence>
                                <motion.div 
                                  className={`absolute ${isMe ? '-left-12 -top-8' : '-right-12 -top-8'} bg-card border shadow-lg rounded-full px-2 py-1 gap-1 hidden group-hover:flex z-10`}
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                >
                                  {QUICK_REACTIONS.map(emoji => (
                                    <button 
                                      key={emoji} 
                                      onClick={() => handleReact(msg.id, emoji)}
                                      className="hover:scale-125 transition-transform text-base"
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                </motion.div>
                              </AnimatePresence>

                              <div 
                                className={`px-4 py-2.5 shadow-sm ${
                                  isMe 
                                    ? 'bg-gradient-to-br from-primary to-purple-500 text-white rounded-2xl rounded-tr-sm' 
                                    : 'bg-card border rounded-2xl rounded-tl-sm'
                                }`}
                              >
                                {isImageUrl(msg.content) ? (
                                  <img 
                                    src={msg.content} 
                                    alt="User upload" 
                                    className="max-w-xs rounded-xl mt-1 shadow-sm object-cover" 
                                    onError={(e) => { e.currentTarget.style.display='none'; }} 
                                  />
                                ) : (
                                  <p className="text-[15px] leading-relaxed break-words">{msg.content}</p>
                                )}
                              </div>
                              
                              <div className="flex items-center gap-1 mt-1 flex-wrap-reverse">
                                {reactions.get(msg.id)?.map(r => (
                                  <span key={r.emoji} className="bg-secondary border text-xs px-1.5 py-0.5 rounded-full cursor-pointer hover:bg-accent flex items-center gap-1">
                                    {r.emoji} <span className="text-[10px]">{r.count}</span>
                                  </span>
                                ))}
                                {(!isSameSenderAsNext || isNewTimeGroup) && (
                                  <span className="text-[11px] text-muted-foreground/70 px-1 font-medium">
                                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        </div>
                      );
                    })}
                  </AnimatePresence>
                  {isTyping && <TypingIndicator />}
                  <div ref={messagesEndRef} className="h-2" />
                </div>
              )}
            </div>

            {/* Input Area */}
            <div className="p-4 bg-background shrink-0 relative">
              <AnimatePresence>
                {showEmojiPicker && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: 8 }} 
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 8 }}
                    className="absolute bottom-full mb-2 left-4 z-50 rounded-2xl bg-card border shadow-xl p-3 w-72"
                  >
                    <div className="max-h-64 overflow-y-auto pr-2 space-y-4">
                      {EMOJI_CATEGORIES.map(cat => (
                        <div key={cat.name}>
                          <p className="text-xs font-semibold text-muted-foreground mb-1">{cat.name}</p>
                          <div className="grid grid-cols-5 gap-1">
                            {cat.emojis.map(emoji => (
                              <button 
                                key={emoji} 
                                type="button"
                                className="w-8 h-8 flex items-center justify-center text-xl hover:bg-secondary rounded-lg transition-colors"
                                onClick={() => {
                                  setMessage(prev => prev + emoji);
                                  setShowEmojiPicker(false);
                                }}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <form onSubmit={handleSendMessage} className="flex gap-2 items-center bg-card border shadow-sm p-2 rounded-full focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary/50 transition-all max-w-4xl mx-auto">
                <Button 
                  type="button" 
                  variant="ghost" 
                  size="icon" 
                  className="rounded-full shrink-0 text-muted-foreground hover:text-primary"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                >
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
            <Button onClick={handleStartBotChat} variant="outline" className="mt-4 gap-2 rounded-full">
              <Sparkles className="w-4 h-4" />
              Chat with Kimi Bot
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}