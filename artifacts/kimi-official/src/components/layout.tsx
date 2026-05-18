import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { MessageCircle, Users, Settings, LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLogout } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        logout();
      }
    });
  };

  if (!user) return <>{children}</>;

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <nav className="w-16 md:w-20 border-r bg-card flex flex-col items-center py-6 shrink-0 z-10">
        <Link href="/">
          <div className="w-10 h-10 bg-primary text-primary-foreground rounded-xl flex items-center justify-center font-bold text-xl mb-8 cursor-pointer hover:bg-primary/90 transition-colors">
            K
          </div>
        </Link>
        
        <div className="flex-1 flex flex-col items-center gap-4 w-full">
          <NavItem href="/" icon={<MessageCircle className="w-5 h-5" />} active={location === "/"} />
          <NavItem href="/friends" icon={<Users className="w-5 h-5" />} active={location.startsWith("/friends")} />
          {user.role === "admin" && (
            <NavItem href="/admin" icon={<Settings className="w-5 h-5" />} active={location.startsWith("/admin")} />
          )}
        </div>

        <div className="flex flex-col items-center gap-4 mt-auto">
          <Link href={`/profile/${user.id}`}>
            <Avatar className="w-10 h-10 border-2 border-transparent hover:border-primary transition-all cursor-pointer">
              <AvatarImage src={user.avatarUrl || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
            </Avatar>
          </Link>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="text-muted-foreground hover:text-destructive">
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </nav>
      <main className="flex-1 min-w-0 flex overflow-hidden">
        {children}
      </main>
    </div>
  );
}

function NavItem({ href, icon, active }: { href: string; icon: ReactNode; active: boolean }) {
  return (
    <Link href={href}>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center cursor-pointer transition-all ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
        {icon}
      </div>
    </Link>
  );
}
