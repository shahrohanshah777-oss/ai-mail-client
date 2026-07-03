'use client';

import { useMemo, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { EmailList } from '@/components/mail/email-list';
import { ThreadView } from '@/components/mail/thread-view';
import { ComposeModal } from '@/components/mail/compose-modal';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { mockFolders } from '@/lib/mock-data';
import { fetchEmailsAction, markEmailAsReadAction, fetchThreadAction } from '@/app/actions/mail';
import { Email } from '@/types/email';
import { useDebounce } from '@/hooks/use-debounce';
import { useEmailStore } from '@/stores/emailStore';
import { useEmailSync } from '@/hooks/useEmailSync';
import { useEmailClassifier } from '@/hooks/useEmailClassifier';
import { useMediaQuery } from '@/hooks/use-media-query';

export default function Home() {
  const {
    activeFolder, setActiveFolder,
    setActiveCategory,
    activeThread, setActiveThread,
    selectedEmailId, setSelectedEmailId,
    isChatOpen, setChatOpen,
    isComposeOpen, setComposeOpen,
    emails, setEmails,
    isLoading, setIsLoading,
    nextPageToken, setNextPageToken,
    isFetchingMore, setIsFetchingMore,
    searchQuery, setSearchQuery,
    composeData, setComposeData,
  } = useEmailStore();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);

  // Start polling in the background (polls every 30 seconds by default)
  useEmailSync();
  
  // Categorize emails
  useEmailClassifier();

  const isDesktop = useMediaQuery('(min-width: 768px)');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  // Fetch initial emails when the active folder or search query changes
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setNextPageToken(undefined);
    
    fetchEmailsAction(activeFolder, undefined, debouncedSearchQuery)
      .then((data) => {
        if (isMounted) {
          setEmails(data.emails);
          setNextPageToken(data.nextPageToken);
          setIsLoading(false);
          // Auto-select the first email if we have data and we are not on mobile
          if (data.emails.length > 0 && window.innerWidth >= 768) {
            const firstEmail = data.emails[0];
            setSelectedEmailId(firstEmail.id);
            setActiveThread(null);
            fetchThreadAction(firstEmail.threadId)
              .then((thread) => {
                if (isMounted) setActiveThread(thread);
              })
              .catch((err) => console.error('Failed to fetch initial thread:', err));
          } else {
            setSelectedEmailId(null);
            setActiveThread(null);
          }
        }
      })
      .catch((err) => {
        console.error(err);
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [activeFolder, debouncedSearchQuery, setEmails, setNextPageToken, setIsLoading, setSelectedEmailId]);

  const handleLoadMore = async () => {
    if (!nextPageToken || isFetchingMore) return;
    
    setIsFetchingMore(true);
    try {
      const data = await fetchEmailsAction(activeFolder, nextPageToken, debouncedSearchQuery);
      setEmails((prev) => [...prev, ...data.emails]);
      setNextPageToken(data.nextPageToken);
    } catch (error) {
      console.error('Failed to load more emails', error);
    } finally {
      setIsFetchingMore(false);
    }
  };

  const handleSelectEmail = async (id: string) => {
    setSelectedEmailId(id);

    // Find the email to check if it's currently unread
    const email = emails.find((e) => e.id === id);
    if (email && !email.isRead) {
      // Optimistically update local state so the badge disappears instantly
      setEmails((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                isRead: true,
                labels: e.labels.filter((l) => l !== 'UNREAD'),
              }
            : e
        )
      );

      // Fire and forget server action to update Gmail on the backend
      try {
        await markEmailAsReadAction(id);
      } catch (err) {
        console.error('Failed to mark as read on server', err);
      }
    }
    
    // Fetch thread
    try {
      setActiveThread(null); // Show loading state
      const thread = await fetchThreadAction(email?.threadId || id);
      setActiveThread(thread);
    } catch (error) {
      console.error('Failed to fetch thread:', error);
    }
  };

  const activeFolderName = useMemo(
    () => mockFolders.find((f) => f.id === activeFolder)?.name ?? 'Inbox',
    [activeFolder],
  );

  const selectedEmail = useMemo(
    () => emails.find((e) => e.id === selectedEmailId) ?? null,
    [selectedEmailId, emails],
  );

  const isLoadingThread = selectedEmailId !== null && activeThread === null;

  const handleComposeClick = () => {
    setComposeData(undefined); // Fresh compose
    setComposeOpen(true);
  };

  const handleReply = (email: Email) => {
    const quotedBody = `\n\n---\nOn ${new Date(email.date).toLocaleString()}, ${email.from.name} <${email.from.email}> wrote:\n\n${email.snippet}`;
    setComposeData({
      to: email.from.email,
      subject: email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`,
      body: quotedBody,
      inReplyTo: email.messageId,
      references: email.messageId,
      threadId: email.threadId,
    });
    setComposeOpen(true);
  };

  const handleForward = (email: Email) => {
    const forwardBody = `\n\n---\nForwarded message:\nFrom: ${email.from.name} <${email.from.email}>\nDate: ${new Date(email.date).toLocaleString()}\nSubject: ${email.subject}\n\n${email.snippet}`;
    setComposeData({
      to: '',
      subject: email.subject.startsWith('Fwd:') ? email.subject : `Fwd: ${email.subject}`,
      body: forwardBody,
      threadId: email.threadId,
    });
    setComposeOpen(true);
  };

  const handleQuickReply = (email: Email, text: string) => {
    const quotedBody = `\n\n---\nOn ${new Date(email.date).toLocaleString()}, ${email.from.name} <${email.from.email}> wrote:\n\n${email.snippet}`;
    setComposeData({
      to: email.from.email,
      subject: email.subject.startsWith('Re:') ? email.subject : `Re: ${email.subject}`,
      body: text + quotedBody,
      inReplyTo: email.messageId,
      references: email.messageId,
      threadId: email.threadId,
    });
    setComposeOpen(true);
  };

  return (
    <div className="relative flex h-full overflow-hidden">
      <div className="hidden md:flex">
        <SidebarNav
          activeFolder={activeFolder}
          isCollapsed={isDesktopSidebarCollapsed}
          onToggleCollapse={() => setIsDesktopSidebarCollapsed(!isDesktopSidebarCollapsed)}
          onFolderChange={(id) => {
            setActiveFolder(id);
            setActiveCategory('All'); // Reset category filter on folder switch
            setSelectedEmailId(null);
            setSearchQuery('');
          }}
          onComposeClick={handleComposeClick}
        />
      </div>

      {/* Mobile Sidebar Navigation (Sheet) */}
      <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
        <SheetContent side="left" className="p-0 w-fit max-w-fit border-none" showCloseButton={false}>
          <SidebarNav
            activeFolder={activeFolder}
            onFolderChange={(id) => {
              setActiveFolder(id);
              setActiveCategory('All');
              setSelectedEmailId(null);
              setSearchQuery('');
              setIsMobileMenuOpen(false); // Close menu on navigation
            }}
            onComposeClick={() => {
              handleComposeClick();
              setIsMobileMenuOpen(false); // Close menu on compose
            }}
          />
        </SheetContent>
      </Sheet>

      {/* Center: Email List (Hidden on mobile if an email is selected) */}
      <div className={cn(
        "h-full w-full shrink-0 md:w-64 lg:w-72 md:flex",
        selectedEmailId ? "hidden" : "flex"
      )}>
        <EmailList
          emails={emails}
          selectedEmailId={selectedEmailId}
          onSelectEmail={handleSelectEmail}
          folderName={activeFolderName}
          isLoading={isLoading}
          hasNextPage={!!nextPageToken}
          isFetchingMore={isFetchingMore}
          onLoadMore={handleLoadMore}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onMenuClick={() => setIsMobileMenuOpen(true)}
        />
      </div>

      {/* Center-Right: Email Detail (Thread View) (Hidden on mobile if NO email is selected) */}
      <div className={cn(
        "h-full w-full flex-1 min-w-0 md:flex",
        !selectedEmailId ? "hidden" : "flex"
      )}>
        <ThreadView
          thread={activeThread}
          isLoading={isLoadingThread}
          onBack={() => {
            setSelectedEmailId(null);
            setActiveThread(null);
          }}
          onReply={handleReply}
          onForward={handleForward}
          onQuickReply={handleQuickReply}
        />
      </div>

      {/* Right: AI Chat Sidebar (Conditionally render based on hook to prevent portal rendering) */}
      {isDesktop ? (
        <ChatSidebar isOpen={isChatOpen} onToggle={() => setChatOpen(!isChatOpen)} />
      ) : (
        <ChatSidebar isOpen={isChatOpen} onToggle={() => setChatOpen(!isChatOpen)} isMobile />
      )}

      {/* Compose Modal Overlay */}
      <ComposeModal 
        isOpen={isComposeOpen} 
        onClose={() => {
          setComposeOpen(false);
          setComposeData(undefined);
        }}
        initialData={composeData}
      />
    </div>
  );
}
