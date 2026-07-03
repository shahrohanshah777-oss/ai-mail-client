'use client';

import { useState, useEffect } from 'react';
import { useQuickReplies } from '@/hooks/useQuickReplies';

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
  Sparkles,
  Loader2,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import DOMPurify from 'isomorphic-dompurify';
import { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { getInitials, getAvatarColor, formatFullDate } from '@/lib/format';
import { trashEmailAction, markEmailAsUnreadAction, untrashEmailAction } from '@/app/actions/mail';
import { summarizeEmailAction } from '@/app/actions/ai';
import { toast } from 'sonner';
import { useEmailStore } from '@/stores/emailStore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface EmailDetailProps {
  email: Email | null;
  onBack?: () => void;
  onReply?: (email: Email) => void;
  onForward?: (email: Email) => void;
  onQuickReply?: (email: Email, text: string) => void;
}

export function EmailDetail({ email, onBack, onReply, onForward, onQuickReply }: EmailDetailProps) {
  const { setEmails, setSelectedEmailId } = useEmailStore();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSummaryCollapsed, setIsSummaryCollapsed] = useState(false);

  const { replies: quickReplies, isGenerating: isGeneratingReplies } = useQuickReplies(email);

  // Reset summary when switching to a different email
  useEffect(() => {
    setSummary(null);
    setIsSummarizing(false);
    setIsSummaryCollapsed(false);
  }, [email?.id]);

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

  const isTrashed = email.labels.includes('TRASH');

  const handleDelete = async () => {
    setDeleteDialogOpen(false);
    try {
      toast.promise(trashEmailAction(email.id), {
        loading: 'Moving to Bin...',
        success: 'Email moved to Bin',
        error: 'Failed to delete email',
      });
      // Remove from UI immediately
      setEmails((prev) => prev.filter((e) => e.id !== email.id));
      setSelectedEmailId(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkUnread = async () => {
    try {
      toast.promise(markEmailAsUnreadAction(email.id), {
        loading: 'Marking as unread...',
        success: 'Email marked as unread',
        error: 'Failed to mark unread',
      });
      // Update UI
      setEmails((prev) =>
        prev.map((e) => (e.id === email.id ? { ...e, isRead: false } : e))
      );
      setSelectedEmailId(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRestore = async () => {
    setRestoreDialogOpen(false);
    try {
      toast.promise(untrashEmailAction(email.id), {
        loading: 'Restoring email...',
        success: 'Email restored to inbox',
        error: 'Failed to restore email',
      });
      // Remove from UI immediately (since we are likely viewing the trash folder)
      setEmails((prev) => prev.filter((e) => e.id !== email.id));
      setSelectedEmailId(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSummarize = async () => {
    if (isSummarizing) return;
    setIsSummarizing(true);
    setSummary(null);
    setIsSummaryCollapsed(false);
    try {
      const result = await summarizeEmailAction({
        subject: email.subject,
        sender: email.from.name || email.from.email,
        body: email.body,
      });
      setSummary(result);
    } catch {
      toast.error('Failed to summarize email');
    } finally {
      setIsSummarizing(false);
    }
  };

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
        <button
          title="Reply"
          onClick={() => onReply?.(email)}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Reply className="h-4 w-4" />
        </button>
        <button
          title="Forward"
          onClick={() => onForward?.(email)}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Forward className="h-4 w-4" />
        </button>
        {isTrashed ? (
          <button
            title="Restore"
            onClick={() => setRestoreDialogOpen(true)}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-green-600"
          >
            <Archive className="h-4 w-4" />
          </button>
        ) : (
          <button
            title="Delete"
            onClick={() => setDeleteDialogOpen(true)}
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        <button
          title="Mark as unread"
          onClick={handleMarkUnread}
          className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        <div className="mx-1 h-5 w-px bg-border" />
        <button
          title="Summarize with AI"
          onClick={handleSummarize}
          disabled={isSummarizing}
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
            isSummarizing
              ? "cursor-wait bg-primary/10 text-primary"
              : summary
                ? "bg-primary/10 text-primary hover:bg-primary/20"
                : "bg-gradient-to-r from-primary/10 to-violet-500/10 text-primary hover:from-primary/20 hover:to-violet-500/20"
          )}
        >
          {isSummarizing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {isSummarizing ? 'Summarizing…' : summary ? 'Re-summarize' : 'Summarize'}
        </button>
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
              <span>To: {Array.isArray(email.to)
                ? email.to.map((t) => {
                    let displayName = t.name;
                    if (!displayName || displayName === t.email) {
                      if (t.email.includes('shalinibeplawat17')) displayName = 'Shalini Beplawat';
                      else if (t.email.includes('shahrohanshah777')) displayName = 'Rohan Shah';
                      else displayName = t.email.split('@')[0].replace(/[\._0-9]+/g, ' ').trim().replace(/\b\w/g, l => l.toUpperCase());
                    }
                    return `${displayName} <${t.email}>`;
                  }).join(', ')
                : String(email.to)
              }</span>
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
        {/* AI Summary Card */}
        {(summary || isSummarizing) && (
          <div className="mb-5 overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-br from-primary/5 via-violet-500/5 to-primary/5 shadow-sm">
            <div
              onClick={() => setIsSummaryCollapsed(!isSummaryCollapsed)}
              className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left transition-colors hover:bg-primary/5"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">AI Summary</span>
              </div>
              <div className="flex items-center gap-1">
                {!isSummarizing && (
                  isSummaryCollapsed ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  )
                )}
                {!isSummarizing && (
                  <button
                    onClick={(e) => { e.stopPropagation(); setSummary(null); }}
                    className="ml-1 rounded-md p-0.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    title="Dismiss summary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            {!isSummaryCollapsed && (
              <div className="border-t border-primary/10 px-4 py-3">
                {isSummarizing ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Generating summary…
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                    {summary}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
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
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(email.body) }}
        />

        {/* AI Quick Replies */}
        {(quickReplies.length > 0 || isGeneratingReplies) && (
          <div className="mt-8 border-t border-border pt-6">
            <div className="mb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Suggested replies</span>
            </div>
            
            {isGeneratingReplies ? (
              <div className="flex gap-2">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-9 w-32 animate-pulse rounded-full bg-primary/10" />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {quickReplies.map((reply, i) => (
                  <button
                    key={i}
                    onClick={() => onQuickReply?.(email, reply)}
                    className="rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm text-primary transition-colors hover:bg-primary/15"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to Bin</DialogTitle>
            <DialogDescription>
              Are you sure you want to move this email to the bin? You can restore it later from the Bin folder.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Move to Bin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore Email</DialogTitle>
            <DialogDescription>
              Are you sure you want to restore this email from the bin? It will be moved back to your Inbox.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRestoreDialogOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-green-600 text-white hover:bg-green-700" onClick={handleRestore}>
              Restore to Inbox
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
