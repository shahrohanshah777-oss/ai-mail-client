'use client';

import {
  Reply,
  Forward,
  Star,
  Archive,
  Trash2,
  MoreHorizontal,
  Paperclip,
  ArrowLeft,
  Mail,
} from 'lucide-react';
import { Email } from '@/types/email';
import { cn } from '@/lib/utils';

function formatFullDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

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

interface EmailDetailProps {
  email: Email | null;
  onBack?: () => void;
}

export function EmailDetail({ email, onBack }: EmailDetailProps) {
  if (!email) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center gap-3 bg-background p-8">
        <div className="rounded-full bg-muted p-5">
          <Mail className="h-8 w-8 text-muted-foreground/60" />
        </div>
        <p className="text-sm font-medium text-foreground/70">Select an email to read</p>
        <p className="text-xs text-muted-foreground">
          Choose an email from the list to view its contents here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-1 flex-col bg-background">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b border-border px-4 py-3">
        {onBack && (
          <button
            onClick={onBack}
            className="mr-2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <div className="flex-1" />
        {[
          { icon: Reply, label: 'Reply' },
          { icon: Forward, label: 'Forward' },
          { icon: Archive, label: 'Archive' },
          { icon: Trash2, label: 'Delete' },
          { icon: MoreHorizontal, label: 'More' },
        ].map(({ icon: Icon, label }) => (
          <button
            key={label}
            title={label}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Icon className="h-4 w-4" />
          </button>
        ))}
      </div>

      {/* Email header */}
      <div className="border-b border-border px-6 py-5">
        <div className="flex items-start gap-4">
          <div
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white',
              getAvatarColor(email.from.name),
            )}
          >
            {getInitials(email.from.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-foreground">{email.subject}</h2>
              <button className="shrink-0 rounded-lg p-1 text-muted-foreground transition-colors hover:text-amber-500">
                <Star
                  className={cn(
                    'h-5 w-5',
                    email.isStarred && 'fill-amber-400 text-amber-400',
                  )}
                />
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-medium text-foreground">{email.from.name}</span>
              <span className="text-muted-foreground">&lt;{email.from.email}&gt;</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              <span>To: {email.to.map((t) => t.name || t.email).join(', ')}</span>
              <span>·</span>
              <span>{formatFullDate(email.date)}</span>
            </div>
            {/* Labels */}
            {email.labels.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {email.labels.map((label) => (
                  <span
                    key={label}
                    className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Email body */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {email.hasAttachments && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-4 py-2.5">
            <Paperclip className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              This email has attachments (preview not available with mock data)
            </span>
          </div>
        )}
        <div
          className="prose prose-sm max-w-none text-foreground/90 prose-headings:text-foreground prose-a:text-primary prose-strong:text-foreground"
          dangerouslySetInnerHTML={{ __html: email.body }}
        />
      </div>

      {/* Quick reply bar */}
      <div className="border-t border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Reply to this email..."
            className="flex-1 rounded-lg border border-input bg-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
          />
          <button className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.98]">
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
