'use client';

import { useState, useMemo, useEffect } from 'react';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { EmailList } from '@/components/mail/email-list';
import { EmailDetail } from '@/components/mail/email-detail';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { mockFolders } from '@/lib/mock-data';
import { fetchEmailsAction, markEmailAsReadAction } from '@/app/actions/mail';
import { Email } from '@/types/email';
import { useDebounce } from '@/hooks/use-debounce';

export default function Home() {
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(true);
  
  const [emails, setEmails] = useState<Email[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Pagination state
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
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
          // Auto-select the first email if we have data
          if (data.emails.length > 0) {
            setSelectedEmailId(data.emails[0].id);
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
  }, [activeFolder, debouncedSearchQuery]);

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
  };

  const activeFolderName = useMemo(
    () => mockFolders.find((f) => f.id === activeFolder)?.name ?? 'Inbox',
    [activeFolder],
  );

  const selectedEmail = useMemo(
    () => emails.find((e) => e.id === selectedEmailId) ?? null,
    [selectedEmailId, emails],
  );

  const handleComposeClick = () => {
    console.log('Compose clicked');
  };

  return (
    <div className="relative flex h-full">
      {/* Left: Sidebar Navigation */}
      <SidebarNav
        activeFolder={activeFolder}
        onFolderChange={(id) => {
          setActiveFolder(id);
          setSelectedEmailId(null);
          setSearchQuery('');
        }}
        onComposeClick={handleComposeClick}
      />

      {/* Center: Email List */}
      <div className="w-80 shrink-0 lg:w-96">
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
        />
      </div>

      {/* Center-Right: Email Detail */}
      <EmailDetail email={selectedEmail} />

      {/* Right: AI Chat Sidebar */}
      <ChatSidebar isOpen={isChatOpen} onToggle={() => setIsChatOpen(!isChatOpen)} />
    </div>
  );
}
