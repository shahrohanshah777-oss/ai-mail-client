'use client';

import { useState, useMemo } from 'react';
import { SidebarNav } from '@/components/layout/sidebar-nav';
import { EmailList } from '@/components/mail/email-list';
import { EmailDetail } from '@/components/mail/email-detail';
import { ChatSidebar } from '@/components/chat/chat-sidebar';
import { mockEmails, mockFolders } from '@/lib/mock-data';

export default function Home() {
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(true);

  const activeFolderName = useMemo(
    () => mockFolders.find((f) => f.id === activeFolder)?.name ?? 'Inbox',
    [activeFolder],
  );

  const selectedEmail = useMemo(
    () => mockEmails.find((e) => e.id === selectedEmailId) ?? null,
    [selectedEmailId],
  );

  const handleComposeClick = () => {
    // Placeholder: will open compose modal in Commit 8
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
          emails={mockEmails}
          selectedEmailId={selectedEmailId}
          onSelectEmail={setSelectedEmailId}
          folderName={activeFolderName}
        />
      </div>

      {/* Center-Right: Email Detail */}
      <EmailDetail email={selectedEmail} />

      {/* Right: AI Chat Sidebar */}
      <ChatSidebar isOpen={isChatOpen} onToggle={() => setIsChatOpen(!isChatOpen)} />
    </div>
  );
}
