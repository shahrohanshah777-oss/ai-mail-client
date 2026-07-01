'use client';

import { Search, Star, Paperclip } from 'lucide-react';
import { Email } from '@/types/email';
import { cn } from '@/lib/utils';

/** Format date to a human-friendly relative string */
function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours < 24) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  if (diffHours < 48) {
    return 'Yesterday';
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Get initials from a name */
function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/** Deterministic color based on name */
function getAvatarColor(name: string): string {
  const colors = [
    'from-blue-500 to-indigo-600',
    'from-emerald-500 to-teal-600',
    'from-amber-500 to-orange-600',
    'from-purple-500 to-violet-600',
    'from-pink-500 to-rose-600',
    'from-cyan-500 to-sky-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

interface EmailListProps {
  emails: Email[];
  selectedEmailId: string | null;
  onSelectEmail: (emailId: string) => void;
  folderName: string;
}

export function EmailList({ emails, selectedEmailId, onSelectEmail, folderName }: EmailListProps) {
  return (
    <div className="flex h-full w-full flex-col border-r border-border bg-background">
      {/* Header with search */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4">
        <h2 className="text-lg font-semibold text-foreground">{folderName}</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search emails..."
            className="w-full rounded-lg border border-input bg-muted/50 py-2 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Email list */}
      <div className="flex-1 overflow-y-auto">
        {emails.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
            <div className="rounded-full bg-muted p-4">
              <Search className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">No emails found</p>
            <p className="text-xs text-muted-foreground">
              This folder is empty. New emails will appear here.
            </p>
          </div>
        ) : (
          emails.map((email) => (
            <button
              key={email.id}
              onClick={() => onSelectEmail(email.id)}
              className={cn(
                'group flex w-full gap-3 border-b border-border/50 px-4 py-3.5 text-left transition-all',
                selectedEmailId === email.id
                  ? 'bg-accent/80 shadow-sm'
                  : 'hover:bg-muted/60',
                !email.isRead && 'bg-primary/[0.03]',
              )}
            >
              {/* Avatar */}
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white',
                  getAvatarColor(email.from.name),
                )}
              >
                {getInitials(email.from.name)}
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'truncate text-sm',
                      !email.isRead ? 'font-semibold text-foreground' : 'font-medium text-foreground/80',
                    )}
                  >
                    {email.from.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDate(email.date)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <p
                    className={cn(
                      'truncate text-sm',
                      !email.isRead ? 'font-medium text-foreground/90' : 'text-foreground/70',
                    )}
                  >
                    {email.subject}
                  </p>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="flex-1 truncate text-xs text-muted-foreground">{email.snippet}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    {email.hasAttachments && (
                      <Paperclip className="h-3 w-3 text-muted-foreground" />
                    )}
                    {email.isStarred && <Star className="h-3 w-3 fill-amber-400 text-amber-400" />}
                    {!email.isRead && (
                      <div className="h-2 w-2 rounded-full bg-primary" />
                    )}
                  </div>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
