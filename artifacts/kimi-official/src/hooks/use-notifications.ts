import { useGetFriendRequests, useGetConversations } from "@workspace/api-client-react";

export function useNotifications() {
  const { data: requests } = useGetFriendRequests({
    query: { refetchInterval: 10000 }
  });
  
  const { data: conversations } = useGetConversations({
    query: { refetchInterval: 5000 }
  });

  const friendRequestCount = requests?.received?.length ?? 0;
  const unreadMessagesCount = conversations?.reduce((acc, c) => acc + (c.unreadCount ?? 0), 0) ?? 0;
  const totalCount = friendRequestCount + unreadMessagesCount;

  return { friendRequestCount, unreadMessagesCount, totalCount };
}