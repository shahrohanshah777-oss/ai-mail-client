'use client';

import { useState, useMemo, useEffect } from 'react';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { EmailList } from '@/components/mail/email-list';
import { EmailDetail } from '@/components/mail/email-detail';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { mockFolders } from '@/lib/mock-data';
import { fetchEmailsAction } from '@/app/actions/mail';
import { Email } from '@/types/email';

export default function Home() {
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(true);
  
  const [emails, setEmails] = useState<Email[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Pagination state
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  // Fetch initial emails when the active folder changes
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setNextPageToken(undefined);
    
    fetchEmailsAction(activeFolder)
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
  }, [activeFolder]);

  const handleLoadMore = async () => {
    if (!nextPageToken || isFetchingMore) return;
    
    setIsFetchingMore(true);
    try {
      const data = await fetchEmailsAction(activeFolder, nextPageToken);
      setEmails((prev) => [...prev, ...data.emails]);
      setNextPageToken(data.nextPageToken);
    } catch (error) {
      console.error('Failed to load more emails', error);
    } finally {
      setIsFetchingMore(false);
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
        }}
        onComposeClick={handleComposeClick}
      />

      {/* Center: Email List */}
      <div className="w-80 shrink-0 lg:w-96">
        <EmailList
          emails={emails}
          selectedEmailId={selectedEmailId}
          onSelectEmail={setSelectedEmailId}
          folderName={activeFolderName}
          isLoading={isLoading}
          hasNextPage={!!nextPageToken}
          isFetchingMore={isFetchingMore}
          onLoadMore={handleLoadMore}
        />
      </div>

      {/* Center-Right: Email Detail */}
      <EmailDetail email={selectedEmail} />

      {/* Right: AI Chat Sidebar */}
      <ChatSidebar isOpen={isChatOpen} onToggle={() => setIsChatOpen(!isChatOpen)} />
    </div>
  );
}
