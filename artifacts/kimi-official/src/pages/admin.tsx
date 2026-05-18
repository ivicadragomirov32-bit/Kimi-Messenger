import { useGetAdminStats, useGetAdminUsers, useUpdateAdminUser, useDeleteAdminUser, getGetAdminUsersQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Users, MessageSquare, ListTree, ShieldAlert, Trash2, UserPlus } from "lucide-react";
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
        toast({ title: isBanned ? "User banned" : "User unbanned", variant: isBanned ? "destructive" : "default" });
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
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard title="Total Users" value={stats?.totalUsers} icon={<Users className="w-6 h-6 text-blue-500" />} colorClass="border-blue-500" isLoading={isStatsLoading} />
          <StatCard title="New Users" value={stats?.newUsersThisWeek} icon={<UserPlus className="w-6 h-6 text-emerald-500" />} colorClass="border-emerald-500" isLoading={isStatsLoading} subtitle="This week" />
          <StatCard title="Messages" value={stats?.totalMessages} icon={<MessageSquare className="w-6 h-6 text-indigo-500" />} colorClass="border-indigo-500" isLoading={isStatsLoading} />
          <StatCard title="Conversations" value={stats?.totalConversations} icon={<ListTree className="w-6 h-6 text-purple-500" />} colorClass="border-purple-500" isLoading={isStatsLoading} />
          <StatCard title="Banned Users" value={stats?.bannedUsers} icon={<ShieldAlert className="w-6 h-6 text-red-500" />} colorClass="border-red-500" isLoading={isStatsLoading} />
        </div>

        {/* Users Table */}
        <Card className="shadow-lg border-0 rounded-2xl overflow-hidden">
          <CardHeader className="bg-card border-b px-6 py-5">
            <CardTitle className="text-xl">User Management</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isUsersLoading ? (
              <div className="py-12 text-center text-muted-foreground">Loading users...</div>
            ) : (
              <div className="w-full">
                <Table>
                  <TableHeader className="bg-secondary/50">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="px-6 py-4 font-semibold text-foreground">User</TableHead>
                      <TableHead className="py-4 font-semibold text-foreground">Email</TableHead>
                      <TableHead className="py-4 font-semibold text-foreground">Role</TableHead>
                      <TableHead className="py-4 font-semibold text-foreground">Status</TableHead>
                      <TableHead className="px-6 py-4 font-semibold text-foreground text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersData?.users.map((user, index) => (
                      <TableRow key={user.id} className={`${index % 2 === 0 ? 'bg-card' : 'bg-secondary/20'} hover:bg-secondary/50 transition-colors`}>
                        <TableCell className="px-6 py-4">
                          <div className="flex items-center gap-4">
                            <div className="relative">
                              <Avatar className="w-10 h-10 shadow-sm border border-background">
                                <AvatarImage src={user.avatarUrl || undefined} />
                                <AvatarFallback className="bg-primary/10 text-primary font-medium">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              {user.isBanned && (
                                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-destructive rounded-full border-2 border-background flex items-center justify-center">
                                  <ShieldAlert className="w-2 h-2 text-white" />
                                </span>
                              )}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold">{user.displayName}</span>
                              <span className="text-sm text-muted-foreground font-medium">@{user.username}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 text-muted-foreground font-medium">{user.email}</TableCell>
                        <TableCell className="py-4">
                          <Select 
                            value={user.role} 
                            onValueChange={(val: "user" | "admin") => handleRoleChange(user.id, val)}
                          >
                            <SelectTrigger className="w-[120px] h-9 rounded-xl">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="flex items-center gap-3">
                            <Switch 
                              checked={user.isBanned} 
                              onCheckedChange={(checked) => handleBanToggle(user.id, checked)}
                              className="data-[state=checked]:bg-destructive"
                            />
                            {user.isBanned ? (
                              <Badge variant="destructive" className="shadow-sm">Banned</Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400 border-green-200 dark:border-green-800 font-semibold shadow-sm">Active</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(user.id)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors">
                            <Trash2 className="w-5 h-5" />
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

function StatCard({ title, value, icon, colorClass, subtitle, isLoading }: { title: string; value?: number; icon: React.ReactNode; colorClass: string; subtitle?: string; isLoading: boolean }) {
  return (
    <Card className={`border-l-4 ${colorClass} shadow-md overflow-hidden rounded-2xl`}>
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-muted-foreground">{title}</p>
            <h3 className="text-3xl font-black">{isLoading ? "-" : value?.toLocaleString() ?? 0}</h3>
          </div>
          <div className={`p-3 rounded-xl bg-secondary/50`}>
            {icon}
          </div>
        </div>
        {subtitle && (
          <p className="text-xs font-medium text-muted-foreground mt-2">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}