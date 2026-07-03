'use client';

import { Star, Paperclip } from 'lucide-react';
import { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { getInitials, getAvatarColor, formatRelativeDate } from '@/lib/format';

interface EmailListItemProps {
  email: Email & { threadCount?: number };
  isSelected: boolean;
  onClick: () => void;
}

export function EmailListItem({ email, isSelected, onClick }: EmailListItemProps) {
  return (
    <button
      onClick={onClick}
      data-testid={`email-item-${email.id}`}
      className={cn(
        'group flex w-full gap-3 border-b border-border/50 px-4 py-3.5 text-left transition-all',
        isSelected
          ? 'bg-accent/80 shadow-sm'
          : 'hover:bg-muted/60',
        !email.isRead && !isSelected && 'bg-primary/[0.03]',
      )}
    >
      {/* Avatar */}
      <div
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-bold text-white shadow-sm',
          getAvatarColor(email.from.name),
        )}
      >
        {getInitials(email.from.name)}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={cn(
                  'truncate text-sm',
                  !email.isRead ? 'font-semibold text-foreground' : 'font-medium text-foreground/80',
                )}
              >
                {email.from.name}
              </span>
              {email.threadCount && email.threadCount > 1 && (
                <span className="shrink-0 text-xs text-muted-foreground font-medium">
                  {email.threadCount}
                </span>
              )}
            </div>
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatRelativeDate(email.date)}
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
          {email.aiCategory && (
            <span className={cn(
              "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none",
              email.aiCategory === 'Primary' && "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
              email.aiCategory === 'Promotions' && "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
              email.aiCategory === 'Social' && "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
              email.aiCategory === 'Updates' && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
              email.aiCategory === 'Forums' && "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
              email.aiCategory === 'Spam' && "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
            )}>
              {email.aiCategory}
            </span>
          )}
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
  );
}
