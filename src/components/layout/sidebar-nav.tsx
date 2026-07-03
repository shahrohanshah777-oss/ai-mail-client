'use client';

import {
  Inbox,
  Send,
  FileText,
  Star,
  Archive,
  Trash2,
  Bot,
  PenSquare,
  LogOut,
  LogIn,
  Menu,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useSession, signOut, signIn } from 'next-auth/react';
import { mockFolders } from '@/lib/mock-data';
import { cn } from '@/lib/utils';
import { getInitials } from '@/lib/format';
import { ThemeToggle } from '@/components/theme-toggle';

const iconMap: Record<string, LucideIcon> = {
  inbox: Inbox,
  send: Send,
  'file-text': FileText,
  star: Star,
  archive: Archive,
  'trash-2': Trash2,
};

interface SidebarNavProps {
  activeFolder: string;
  onFolderChange: (folderId: string) => void;
  onComposeClick: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function SidebarNav({ activeFolder, onFolderChange, onComposeClick, isCollapsed = false, onToggleCollapse }: SidebarNavProps) {
  const { data: session } = useSession();
  const user = session?.user;
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  return (
    <>
    <aside className={cn(
      "flex h-full flex-col border-r border-border bg-sidebar transition-all duration-300",
      isCollapsed ? "w-[4.5rem]" : "w-52"
    )}>
      {/* Logo / Brand */}
      <div className={cn("flex items-center py-5", isCollapsed ? "justify-center px-0" : "justify-between px-5")}>
        <div className="flex items-center gap-2.5">
          {onToggleCollapse && (
            <button onClick={onToggleCollapse} className="p-1.5 hover:bg-muted rounded-md text-foreground transition-colors">
              <Menu className="h-5 w-5" />
            </button>
          )}
          {!isCollapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shrink-0">
                <Bot className="h-4.5 w-4.5 text-primary-foreground" />
              </div>
              <h1 className="text-lg font-semibold tracking-tight text-foreground truncate">
                M<span className="text-primary">A<span style={{ fontFamily: '"MS UI Gothic", sans-serif' }}>I</span></span>L
              </h1>
            </div>
          )}
        </div>
        {!isCollapsed && <ThemeToggle />}
      </div>

      {/* Compose Button */}
      <div className={cn("pb-4", isCollapsed ? "px-2" : "px-3")}>
        <button
          onClick={onComposeClick}
          title={isCollapsed ? "Compose" : undefined}
          data-testid="compose-button"
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg bg-primary font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md active:scale-[0.98]",
            isCollapsed ? "h-12 w-12 mx-auto rounded-xl p-0" : "w-full px-4 py-2.5 text-sm"
          )}
        >
          <PenSquare className={cn(isCollapsed ? "h-5 w-5" : "h-4 w-4")} />
          {!isCollapsed && "Compose"}
        </button>
      </div>

      {/* Folder List */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {mockFolders.map((folder) => {
          const Icon = iconMap[folder.icon] || Inbox;
          const isActive = activeFolder === folder.id;

          return (
            <button
              key={folder.id}
              onClick={() => onFolderChange(folder.id)}
              title={isCollapsed ? folder.name : undefined}
              data-testid={`folder-${folder.id}`}
              className={cn(
                'flex items-center gap-3 rounded-lg py-2 text-sm font-medium transition-all',
                isCollapsed ? 'w-10 h-10 px-0 mx-auto justify-center' : 'w-full px-3',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && (
                <>
                  <span className="flex-1 text-left">{folder.name}</span>
                  {folder.count && folder.count > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {folder.count}
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* User profile from session */}
      <div className={cn("border-t border-border py-4", isCollapsed ? "px-2 flex flex-col items-center gap-4" : "px-4")}>
        <div className={cn("flex items-center", isCollapsed ? "flex-col justify-center gap-3" : "gap-3")}>
          {user?.image ? (
            <img
              src={user.image}
              alt={user.name || 'User'}
              className="h-8 w-8 rounded-full shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/80 to-primary text-xs font-bold text-primary-foreground">
              {user?.name ? getInitials(user.name) : '?'}
            </div>
          )}
          
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {user?.name || 'Not signed in'}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user?.email || ''}
              </p>
            </div>
          )}
          
          <button
            onClick={() => (user ? setShowSignOutConfirm(true) : signIn('google'))}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={user ? 'Sign out' : 'Sign in'}
          >
            {user ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </aside>

    {/* Sign Out Confirmation Dialog */}
    {showSignOutConfirm && (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
        <div className="w-[320px] rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="flex items-center gap-2 border-b border-border px-5 py-4">
            <LogOut className="h-5 w-5 text-destructive" />
            <h3 className="font-semibold text-foreground">Sign Out</h3>
          </div>
          <div className="px-5 py-4 text-sm text-muted-foreground">
            Are you sure you want to sign out of MAIL?
          </div>
          <div className="flex items-center justify-end gap-2 bg-muted/50 px-5 py-3 rounded-b-2xl">
            <button
              onClick={() => setShowSignOutConfirm(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => signOut()}
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

