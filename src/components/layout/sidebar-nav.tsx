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
  type LucideIcon,
} from 'lucide-react';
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
}

export function SidebarNav({ activeFolder, onFolderChange, onComposeClick }: SidebarNavProps) {
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <aside className="flex h-full w-60 flex-col border-r border-border bg-sidebar">
      {/* Logo / Brand */}
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Bot className="h-4.5 w-4.5 text-primary-foreground" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Inbox<span className="text-primary">AI</span>
          </h1>
        </div>
        <ThemeToggle />
      </div>

      {/* Compose Button */}
      <div className="px-3 pb-4">
        <button
          onClick={onComposeClick}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md active:scale-[0.98]"
        >
          <PenSquare className="h-4 w-4" />
          Compose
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
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all',
                isActive
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                  : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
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
            </button>
          );
        })}
      </nav>

      {/* User profile from session */}
      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3">
          {user?.image ? (
            <img
              src={user.image}
              alt={user.name || 'User'}
              className="h-8 w-8 rounded-full"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary/80 to-primary text-xs font-bold text-primary-foreground">
              {user?.name ? getInitials(user.name) : '?'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {user?.name || 'Not signed in'}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {user?.email || ''}
            </p>
          </div>
          <button
            onClick={() => (user ? signOut() : signIn('google'))}
            className="shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={user ? 'Sign out' : 'Sign in'}
          >
            {user ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
}

