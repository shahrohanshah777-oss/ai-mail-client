'use client';

import { Search, Inbox, Menu, Loader2, Trash2 } from 'lucide-react';
import { Email } from '@/types/email';
import { EmailListItem } from './email-list-item';
import { EmailListSkeleton } from './email-list-skeleton';
import { useEmailStore } from '@/stores/emailStore';
import { emptyTrashAction } from '@/app/actions/mail';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface EmailListProps {
  emails: Email[];
  selectedEmailId: string | null;
  onSelectEmail: (emailId: string) => void;
  folderName: string;
  isLoading?: boolean;
  hasNextPage?: boolean;
  isFetchingMore?: boolean;
  onLoadMore?: () => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onMenuClick?: () => void;
}

export function EmailList({
  emails,
  selectedEmailId,
  onSelectEmail,
  folderName,
  isLoading = false,
  hasNextPage = false,
  isFetchingMore = false,
  onLoadMore,
  searchQuery = '',
  onSearchChange,
  onMenuClick,
}: EmailListProps) {
  const { activeCategory, setActiveCategory, setEmails, emails: storeEmails } = useEmailStore();
  const [isEmptying, setIsEmptying] = useState(false);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  const categories = ['All', 'Primary', 'Promotions', 'Social', 'Updates', 'Forums', 'Spam'];

  const handleEmptyBin = async () => {
    setIsEmptying(true);
    try {
      await emptyTrashAction();
      // Optimistically clear the local store
      setEmails(storeEmails.filter(e => !e.labels.includes('TRASH')));
      toast.success('Bin emptied successfully');
      setShowEmptyConfirm(false);
    } catch (error) {
      toast.error('Failed to empty bin');
    } finally {
      setIsEmptying(false);
    }
  };

  const filteredEmails = emails.filter((email) => {
    if (activeCategory === 'All') return true;
    return email.aiCategory === activeCategory;
  });

  // Group emails by threadId
  const threadGroups = new Map<string, Email[]>();
  filteredEmails.forEach(email => {
    const group = threadGroups.get(email.threadId) || [];
    group.push(email);
    threadGroups.set(email.threadId, group);
  });

  // Keep only the most recent email for each thread, but pass the count
  const groupedEmails = Array.from(threadGroups.values()).map(group => {
    // Sort by date descending
    group.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return {
      ...group[0],
      threadCount: group.length
    };
  });

  return (
    <div className="flex h-full w-full flex-col border-r border-border bg-background">
      {/* Header with search */}
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onMenuClick}
              className="md:hidden flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background transition-colors hover:bg-muted"
            >
              <Menu className="h-4 w-4 text-foreground" />
              <span className="sr-only">Open menu</span>
            </button>
            <h2 className="text-lg font-semibold text-foreground">{folderName}</h2>
          </div>
          <div className="flex items-center gap-2">
            {folderName === 'Bin' && groupedEmails.length > 0 && (
              <button
                onClick={() => setShowEmptyConfirm(true)}
                disabled={isEmptying}
                className="flex items-center gap-1.5 rounded-lg bg-destructive/10 px-3 py-1.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-50"
              >
                {isEmptying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Empty bin now
              </button>
            )}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
              {isLoading ? '...' : `${groupedEmails.length} emails`}
            </span>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search emails..."
            data-testid="search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full rounded-lg border border-input bg-muted/50 py-2 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border bg-muted/20 px-4 py-2 scrollbar-hide">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setActiveCategory(category)}
            className={cn(
              "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors",
              activeCategory === category
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Email list body */}
      <div className="flex-1 overflow-y-auto" data-testid="email-list">
        {isLoading ? (
          <EmailListSkeleton />
        ) : groupedEmails.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="rounded-full bg-muted p-4">
              <Inbox className="h-6 w-6 text-muted-foreground/60" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No emails found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                This folder is empty. New emails will appear here.
              </p>
            </div>
          </div>
        ) : (
          <div className="pb-4">
            {groupedEmails.map((email) => (
              <EmailListItem
                key={email.id}
                email={email}
                isSelected={selectedEmailId === email.id}
                onClick={() => onSelectEmail(email.id)}
              />
            ))}
            
            {hasNextPage && (
              <div className="flex justify-center pt-4 pb-2">
                <button
                  onClick={onLoadMore}
                  disabled={isFetchingMore}
                  className="flex items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium text-foreground shadow-sm transition-all hover:bg-muted active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                >
                  {isFetchingMore ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    'Load more'
                  )}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Empty Bin Confirmation Dialog */}
      {showEmptyConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-[340px] rounded-2xl border border-border bg-background shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center justify-center space-y-4 px-6 py-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                <Trash2 className="h-6 w-6 text-destructive" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">Empty Bin</h3>
                <p className="text-xs text-muted-foreground">
                  Are you sure you want to permanently delete all messages in the bin? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 border-t border-border px-5 py-4">
              <button
                onClick={() => setShowEmptyConfirm(false)}
                disabled={isEmptying}
                className="flex-1 rounded-xl border border-border bg-muted px-4 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/80 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleEmptyBin}
                disabled={isEmptying}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-destructive px-4 py-2.5 text-xs font-semibold text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50"
              >
                {isEmptying ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Emptying...
                  </>
                ) : (
                  'Empty Bin'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
