export interface Email {
  id: string;
  threadId: string;
  messageId: string; // RFC 2822 Message-ID header, used for In-Reply-To / References
  from: {
    name: string;
    email: string;
  };
  to: {
    name: string;
    email: string;
  }[];
  subject: string;
  snippet: string;
  body: string;
  date: string;
  isRead: boolean;
  isStarred: boolean;
  labels: string[];
  hasAttachments: boolean;
  aiCategory?: 'Primary' | 'Promotions' | 'Social' | 'Updates' | 'Forums' | 'Spam';
}

export interface MailFolder {
  id: string;
  name: string;
  icon: string;
  count?: number;
}
