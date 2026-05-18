import { useGetAdminStats, useGetAdminUsers, useUpdateAdminUser, useDeleteAdminUser, getGetAdminUsersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Users, MessageSquare, ListTree, ShieldAlert, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function Admin() {
  const { data: stats, isLoading: isStatsLoading } = useGetAdminStats();
  const { data: usersData, isLoading: isUsersLoading } = useGetAdminUsers();
  const updateMutation = useUpdateAdminUser();
  const deleteMutation = useDeleteAdminUser();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleRoleChange = (userId: number, newRole: "user" | "admin") => {
    updateMutation.mutate({ userId, data: { role: newRole } }, {
      onSuccess: () => {
        toast({ title: "Role updated" });
        queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
      }
    });
  };

  const handleBanToggle = (userId: number, isBanned: boolean) => {
    updateMutation.mutate({ userId, data: { isBanned } }, {
      onSuccess: () => {
        toast({ title: isBanned ? "User banned" : "User unbanned" });
        queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
      }
    });
  };

  const handleDelete = (userId: number) => {
    if (confirm("Are you sure you want to completely delete this user? This cannot be undone.")) {
      deleteMutation.mutate({ userId }, {
        onSuccess: () => {
          toast({ title: "User deleted" });
          queryClient.invalidateQueries({ queryKey: getGetAdminUsersQueryKey() });
        }
      });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-background p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Users" value={stats?.totalUsers} icon={<Users className="w-5 h-5 text-blue-500" />} isLoading={isStatsLoading} />
          <StatCard title="Messages" value={stats?.totalMessages} icon={<MessageSquare className="w-5 h-5 text-green-500" />} isLoading={isStatsLoading} />
          <StatCard title="Conversations" value={stats?.totalConversations} icon={<ListTree className="w-5 h-5 text-purple-500" />} isLoading={isStatsLoading} />
          <StatCard title="Banned Users" value={stats?.bannedUsers} icon={<ShieldAlert className="w-5 h-5 text-red-500" />} isLoading={isStatsLoading} />
        </div>

        {/* Users Table */}
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle>User Management</CardTitle>
          </CardHeader>
          <CardContent>
            {isUsersLoading ? (
              <div className="py-8 text-center text-muted-foreground">Loading users...</div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersData?.users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={user.avatarUrl || undefined} />
                              <AvatarFallback>{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <span className="font-medium">{user.displayName}</span>
                              <span className="text-xs text-muted-foreground">@{user.username}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{user.email}</TableCell>
                        <TableCell>
                          <Select 
                            value={user.role} 
                            onValueChange={(val: "user" | "admin") => handleRoleChange(user.id, val)}
                          >
                            <SelectTrigger className="w-28 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Switch 
                              checked={user.isBanned} 
                              onCheckedChange={(checked) => handleBanToggle(user.id, checked)}
                            />
                            {user.isBanned ? (
                              <Badge variant="destructive">Banned</Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Active</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(user.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, isLoading }: { title: string; value?: number; icon: React.ReactNode; isLoading: boolean }) {
  return (
    <Card>
      <CardContent className="p-6 flex items-center gap-4">
        <div className="p-3 bg-secondary rounded-xl">
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <h3 className="text-2xl font-bold mt-1">{isLoading ? "-" : value?.toLocaleString() ?? 0}</h3>
        </div>
      </CardContent>
    </Card>
  );
}