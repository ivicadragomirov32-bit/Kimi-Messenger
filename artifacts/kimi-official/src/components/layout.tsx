import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { MessageSquare, Users, Shield, LogOut, Moon, Sun, Settings, Newspaper, BookMarked } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLogout } from "@workspace/api-client-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { useNotifications } from "@/hooks/use-notifications";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "framer-motion";

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const logoutMutation = useLogout();
  const { theme, setTheme } = useTheme();
  const { unreadMessagesCount, friendRequestCount } = useNotifications();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        logout();
      }
    });
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  if (!user) return <>{children}</>;

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <nav className="w-16 md:w-20 bg-sidebar text-sidebar-foreground flex flex-col items-center py-6 shrink-0 z-10 shadow-xl border-r border-sidebar-border">
        <Link href="/">
          <motion.div 
            whileHover={{ scale: 1.06 }} 
            whileTap={{ scale: 0.94 }}
            className="w-12 h-12 bg-gradient-to-br from-primary to-purple-400 text-white rounded-xl flex items-center justify-center font-bold text-2xl mb-8 cursor-pointer shadow-lg shadow-primary/20"
          >
            K
          </motion.div>
        </Link>
        
        <div className="flex-1 flex flex-col items-center gap-4 w-full">
          <NavItem 
            href="/" 
            icon={<MessageSquare className="w-5 h-5" />} 
            label="Chat"
            active={location === "/"} 
            badge={unreadMessagesCount}
          />
          <NavItem 
            href="/feed" 
            icon={<Newspaper className="w-5 h-5" />} 
            label="Feed"
            active={location.startsWith("/feed")} 
          />
          <NavItem 
            href="/notes" 
            icon={<BookMarked className="w-5 h-5" />} 
            label="Notes"
            active={location.startsWith("/notes")} 
          />
          <NavItem 
            href="/friends" 
            icon={<Users className="w-5 h-5" />} 
            label="Friends"
            active={location.startsWith("/friends")} 
            badge={friendRequestCount}
          />
          <NavItem 
            href="/settings" 
            icon={<Settings className="w-5 h-5" />} 
            label="Settings"
            active={location.startsWith("/settings")} 
          />
          {user.role === "admin" && (
            <NavItem 
              href="/admin" 
              icon={<Shield className="w-5 h-5" />} 
              label="Admin"
              active={location.startsWith("/admin")} 
            />
          )}
        </div>

        <div className="flex flex-col items-center gap-4 mt-auto">
          <Tooltip>
            <TooltipTrigger asChild>
              <motion.button 
                whileHover={{ scale: 1.06 }} 
                whileTap={{ scale: 0.94 }}
                onClick={toggleTheme} 
                className="w-12 h-12 rounded-xl flex items-center justify-center text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
              >
                {theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </motion.button>
            </TooltipTrigger>
            <TooltipContent side="right" className="ml-2">
              Toggle Theme
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Link href={`/profile/${user.id}`}>
                <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
                  <Avatar className="w-10 h-10 border-2 border-transparent hover:border-primary transition-all cursor-pointer shadow-md">
                    <AvatarImage src={user.avatarUrl || undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary-foreground">{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                </motion.div>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right" className="ml-2">
              {user.displayName}
            </TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <motion.button 
                whileHover={{ scale: 1.06 }} 
                whileTap={{ scale: 0.94 }}
                onClick={handleLogout} 
                className="w-12 h-12 rounded-xl flex items-center justify-center text-sidebar-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="w-5 h-5" />
              </motion.button>
            </TooltipTrigger>
            <TooltipContent side="right" className="ml-2">
              Logout
            </TooltipContent>
          </Tooltip>
        </div>
      </nav>
      <main className="flex-1 min-w-0 flex overflow-hidden">
        {children}
      </main>
    </div>
  );
}

function NavItem({ href, icon, label, active, badge }: { href: string; icon: ReactNode; label: string; active: boolean; badge?: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link href={href}>
          <motion.div 
            whileHover={{ scale: 1.06 }} 
            whileTap={{ scale: 0.94 }}
            className={`relative w-12 h-12 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
              active 
                ? "bg-primary text-white shadow-md shadow-primary/20" 
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            }`}
          >
            {icon}
            {!!badge && badge > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground ring-2 ring-sidebar border-none">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </motion.div>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" className="ml-2">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}