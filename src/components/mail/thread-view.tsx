'use client';

import { useState, useEffect, Fragment } from 'react';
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
  Send,
  Pencil,
} from 'lucide-react';
import DOMPurify from 'isomorphic-dompurify';
import { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { getInitials, getAvatarColor, formatFullDate, formatRelativeDate } from '@/lib/format';
import { trashEmailAction, markEmailAsUnreadAction, untrashEmailAction, toggleStarEmailAction, sendEmailAction } from '@/app/actions/mail';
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

interface ThreadViewProps {
  thread: Email[] | null;
  isLoading?: boolean;
  onBack?: () => void;
  onReply?: (email: Email) => void;
  onForward?: (email: Email) => void;
  onQuickReply?: (email: Email, text: string) => void;
}

export function ThreadView({ thread, isLoading, onBack, onReply, onForward, onQuickReply }: ThreadViewProps) {
  const { setEmails, setSelectedEmailId, activeFolder, setActiveThread } = useEmailStore();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isSummaryCollapsed, setIsSummaryCollapsed] = useState(false);
  const [isMiddleCollapsed, setIsMiddleCollapsed] = useState(true);
  const [localStars, setLocalStars] = useState<Record<string, boolean>>({});
  const [draftSendConfirm, setDraftSendConfirm] = useState<{ to: string; subject: string; body: string } | null>(null);
  const [isSendingDraft, setIsSendingDraft] = useState(false);

  const store = useEmailStore();

  const htmlToPlainText = (html: string): string => {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    temp.querySelectorAll('script, style').forEach(el => el.remove());
    return (temp.textContent || temp.innerText || '').replace(/\s+/g, ' ').trim();
  };

  // Sort thread by date ascending so oldest is first, newest is last
  const sortedThread = [...(thread || [])].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const latestEmail = sortedThread[sortedThread.length - 1];

  const cleanSnippet = (snippet: string) => {
    if (!snippet) return '';
    // Remove "On <date> <person> wrote:" pattern
    const match = snippet.match(/^(.*?)(?:On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[\s,]+.*?(?:wrote|wrote:)|>|--)/i);
    let text = match ? match[1].trim() : snippet.trim();
    
    // Decode basic HTML entities
    const entities: Record<string, string> = {
      '&#39;': "'",
      '&quot;': '"',
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>'
    };
    text = text.replace(/&#39;|&quot;|&amp;|&lt;|&gt;/g, (m) => entities[m] || m);
    
    return text || '...';
  };

  const { replies: quickReplies, isGenerating: isGeneratingReplies } = useQuickReplies(latestEmail);

  // Reset summary when switching to a different thread
  useEffect(() => {
    setSummary(null);
    setIsSummarizing(false);
    setIsSummaryCollapsed(false);
    setIsMiddleCollapsed(true);
  }, [latestEmail?.threadId]);

  if (isLoading) {
    return (
      <div className="flex h-full flex-1 flex-col items-center justify-center gap-3 bg-background p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary/60" />
        <p className="text-sm font-medium text-foreground/70">Loading mail...</p>
      </div>
    );
  }

  if (!thread || thread.length === 0 || !latestEmail) {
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

  const isTrashed = latestEmail.labels.includes('TRASH');

  const handleDelete = async () => {
    setDeleteDialogOpen(false);
    try {
      toast.promise(trashEmailAction(latestEmail.id), {
        loading: 'Moving to Bin...',
        success: 'Email moved to Bin',
        error: 'Failed to delete email',
      });
      // Remove from UI immediately
      setEmails((prev) => prev.filter((e) => e.id !== latestEmail.id));
      setSelectedEmailId(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkUnread = async () => {
    try {
      toast.promise(markEmailAsUnreadAction(latestEmail.id), {
        loading: 'Marking as unread...',
        success: 'Email marked as unread',
        error: 'Failed to mark unread',
      });
      // Update UI
      setEmails((prev) =>
        prev.map((e) => (e.id === latestEmail.id ? { ...e, isRead: false } : e))
      );
      setSelectedEmailId(null);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRestore = async () => {
    setRestoreDialogOpen(false);
    try {
      toast.promise(untrashEmailAction(latestEmail.id), {
        loading: 'Restoring email...',
        success: 'Email restored to inbox',
        error: 'Failed to restore email',
      });
      // Remove from UI immediately (since we are likely viewing the trash folder)
      setEmails((prev) => prev.filter((e) => e.id !== latestEmail.id));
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
        subject: latestEmail.subject,
        sender: latestEmail.from.name || latestEmail.from.email,
        body: latestEmail.body,
      });
      setSummary(result);
    } catch {
      toast.error('Failed to summarize email');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleToggleStar = async (e: React.MouseEvent, msg: Email) => {
    e.stopPropagation();
    const currentStatus = localStars[msg.id] ?? msg.isStarred;
    const newStatus = !currentStatus;
    
    // Optimistic UI update
    setLocalStars(prev => ({ ...prev, [msg.id]: newStatus }));
    
    try {
      await toggleStarEmailAction(msg.id, newStatus);
      if (newStatus) {
        toast.success('Conversation starred');
      }

      // Optimistically remove from list if we unstar while in the starred folder
      if (!newStatus && activeFolder === 'starred') {
        setEmails((prev) => prev.filter((e) => e.id !== msg.id));
        
        // Update the active thread to remove this message, or close it if empty
        const remainingThread = sortedThread.filter(e => e.id !== msg.id);
        if (remainingThread.length === 0) {
          setSelectedEmailId(null);
          setActiveThread(null);
        } else {
          setActiveThread(remainingThread);
        }
      }
    } catch {
      toast.error('Failed to update star status');
      // Revert on error
      setLocalStars(prev => ({ ...prev, [msg.id]: currentStatus }));
    }
  };

  return (
    <div className="flex h-full flex-1 flex-col bg-background min-w-0">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b border-border px-4 py-3">
        {onBack && (
          <button
            onClick={onBack}
            className="mr-2 md:hidden rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        <div className="flex-1" />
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

      {/* Subject Header */}
      <div className="px-6 py-5">
        <h2 className="text-[22px] font-normal text-foreground" data-testid="thread-subject">{latestEmail.subject}</h2>
        {latestEmail.labels.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {latestEmail.labels.map((label) => (
              <span
                key={label}
                className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
              >
                {label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* AI Summary Card (Placed before messages) */}
      <div className="px-6">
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
      </div>

      {/* Thread messages */}
      <div className="flex-1 overflow-y-auto pb-6 min-w-0">
        <div className="flex flex-col relative min-w-0">
          {sortedThread.map((msg, index) => {
            const isLast = index === sortedThread.length - 1;
            const isFirst = index === 0;
            const isSecondToLast = index === sortedThread.length - 2;
            const shouldHide = sortedThread.length > 3 && isMiddleCollapsed && !isFirst && !isSecondToLast && !isLast;
            
            const renderBubble = isFirst && isMiddleCollapsed && sortedThread.length > 3;

            if (shouldHide) return null;
            
            return (
              <Fragment key={msg.id}>
                <details 
                  className={cn(
                    "group bg-background marker:content-[''] overflow-hidden",
                    (!isLast && !renderBubble) && "border-b border-border/50"
                  )}
                  open={isLast}
                >
                  {/* Collapsed View (Summary) */}
                  {!isLast ? (
                    <summary className="flex cursor-pointer items-start gap-3 px-6 py-2.5 text-sm transition-colors hover:bg-muted/30 group-open:hidden list-none break-words whitespace-normal min-w-0">
                      <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white shadow-sm mt-0.5", getAvatarColor(msg.from.name))}>
                        {getInitials(msg.from.name)}
                      </div>
                      <div className="flex flex-wrap gap-x-2 gap-y-0 flex-1 min-w-0 leading-relaxed text-[13px]">
                        <span className="font-bold text-foreground shrink-0">{msg.from.name || msg.from.email}</span>
                        <span className="text-muted-foreground">{cleanSnippet(msg.snippet)}</span>
                      </div>
                    </summary>
                  ) : (
                    <summary className="hidden list-none"></summary>
                  )}

                  {/* Expanded View */}
                  <div className={cn("hidden group-open:block", !isLast && "pb-4")}>
                    {/* Expand Header */}
                    <div 
                      className={cn(
                        "flex items-start gap-3 px-6 py-4",
                        !isLast && "cursor-pointer hover:bg-muted/10 transition-colors"
                      )}
                      onClick={(e) => {
                        if (!isLast) {
                          e.currentTarget.parentElement?.parentElement?.removeAttribute('open');
                        }
                      }}
                    >
                      <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white shadow-sm mt-0.5', getAvatarColor(msg.from.name))}>
                        {getInitials(msg.from.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-foreground text-sm">{msg.from.name}</span>
                              <span className="text-xs text-muted-foreground">&lt;{msg.from.email}&gt;</span>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                              <span>to {Array.isArray(msg.to) ? msg.to.map(t => t.name || t.email).join(', ') : String(msg.to)}</span>
                              <ChevronDown className="h-3 w-3" />
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 pt-1">
                            <span className="text-xs text-muted-foreground font-medium">{formatFullDate(msg.date)}</span>
                            <div className="flex gap-0.5 ml-2 items-center">
                              <button 
                                title={localStars[msg.id] ?? msg.isStarred ? "Unstar" : "Star"}
                                onClick={(e) => handleToggleStar(e, msg)}
                                className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                              >
                                <Star className={cn("h-4 w-4", (localStars[msg.id] ?? msg.isStarred) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40 hover:text-amber-400/70")} />
                              </button>
                              <button 
                                title="Reply"
                                data-testid="reply-button"
                                onClick={(e) => { e.stopPropagation(); onReply?.(msg); }}
                                className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors hover:text-foreground"
                              >
                                <Reply className="h-4 w-4" />
                              </button>
                              <button 
                                title="Forward"
                                data-testid="forward-button"
                                onClick={(e) => { e.stopPropagation(); onForward?.(msg); }}
                                className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors hover:text-foreground"
                              >
                                <Forward className="h-4 w-4" />
                              </button>
                              {isTrashed ? (
                                <button 
                                  title="Restore"
                                  onClick={(e) => { e.stopPropagation(); setRestoreDialogOpen(true); }}
                                  className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors hover:text-green-600"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              ) : (
                                <button 
                                  title="Delete"
                                  onClick={(e) => { e.stopPropagation(); setDeleteDialogOpen(true); }}
                                  className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors hover:text-red-500"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                              <button 
                                title="Mark as unread"
                                onClick={(e) => { e.stopPropagation(); handleMarkUnread(); }}
                                className="text-muted-foreground hover:bg-muted p-1.5 rounded-full transition-colors hover:text-foreground"
                              >
                                <Mail className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Body */}
                    <div className="px-4 md:px-6 pl-[3rem] md:pl-[4.5rem] w-full min-w-0">
                      {msg.hasAttachments && (
                        <div className="mb-4 flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 w-fit">
                          <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            Attachments not available
                          </span>
                        </div>
                      )}
                      <div className="w-full overflow-x-auto min-w-0">
                        <div
                          className="prose prose-sm max-w-none text-foreground/90 prose-headings:text-foreground prose-a:text-primary prose-strong:text-foreground min-w-0 w-full [&_img]:!max-w-full [&_img]:!h-auto"
                          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(msg.body) }}
                        />
                      </div>

                      {/* Draft Send & Edit buttons */}
                      {msg.labels.includes('DRAFT') && (
                        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border/50">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const to = msg.to.map(t => t.email).join(', ');
                              const body = htmlToPlainText(msg.body);
                              setDraftSendConfirm({ to, subject: msg.subject, body });
                            }}
                            className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-all hover:bg-primary/90 active:scale-[0.97]"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Send
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const to = msg.to.map(t => t.email).join(', ');
                              const body = htmlToPlainText(msg.body);
                              store.setComposeData({ to, subject: msg.subject, body });
                              store.setComposeOpen(true);
                            }}
                            className="flex items-center gap-1.5 rounded-lg bg-background px-4 py-2 text-xs font-medium text-foreground transition-all hover:bg-muted border border-border/60 active:scale-[0.97]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </details>
                
                {/* Collapsed Threads Expander Bubble */}
                {renderBubble && (
                  <div className="relative flex items-center px-6 py-2">
                    <div className="absolute inset-x-0 top-1/2 h-px bg-border/50 -translate-y-1/2" />
                    <button
                      onClick={() => setIsMiddleCollapsed(false)}
                      className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-background text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted shadow-sm hover:text-foreground"
                    >
                      {sortedThread.length - 3}
                    </button>
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        {/* AI Quick Replies (At bottom of thread) */}
        <div className="px-6 pl-[4.5rem]">
          {(quickReplies.length > 0 || isGeneratingReplies) && (
            <div className="mt-6 pt-4">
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
                    onClick={() => onQuickReply?.(latestEmail, reply)}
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

      {/* Draft Send Confirmation Dialog */}
      {draftSendConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-[340px] rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-2 border-b border-border px-5 py-4">
              <Send className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Send Draft</h3>
            </div>
            <div className="space-y-3 px-5 py-4">
              <p className="text-xs text-muted-foreground">Are you sure you want to send this draft?</p>
              <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs space-y-1.5">
                <div className="flex gap-2">
                  <span className="text-muted-foreground font-medium w-12 shrink-0">To:</span>
                  <span className="font-semibold text-foreground truncate">{draftSendConfirm.to}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-muted-foreground font-medium w-12 shrink-0">Subject:</span>
                  <span className="font-semibold text-foreground truncate">{draftSendConfirm.subject}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
              <button
                onClick={() => setDraftSendConfirm(null)}
                disabled={isSendingDraft}
                className="rounded-lg border border-border bg-muted px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  setIsSendingDraft(true);
                  try {
                    const formattedBody = draftSendConfirm.body.replace(/\n/g, '<br/>');
                    await sendEmailAction(draftSendConfirm.to, draftSendConfirm.subject, formattedBody);
                    setDraftSendConfirm(null);
                    toast.success('Email sent successfully!');
                    // Remove from UI
                    setEmails((prev) => prev.filter((e) => e.id !== latestEmail.id));
                    setSelectedEmailId(null);
                  } catch (err: any) {
                    toast.error(`Failed to send: ${err.message}`);
                  } finally {
                    setIsSendingDraft(false);
                  }
                }}
                disabled={isSendingDraft}
                className="flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {isSendingDraft ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-3 w-3" />
                    Confirm Send
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
