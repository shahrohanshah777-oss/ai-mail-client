'use server';

import { auth } from '@/lib/auth';
import { folderToGmailLabel, listMessages, getMessages, markMessageAsRead, sendEmail, getProfile, getHistory, watchMailbox, markMessageAsUnread, trashMessage, untrashMessage, getThread, toggleStarMessage, createDraft, emptyTrash, archiveMessage } from '@/lib/gmail';
import { Email } from '@/types/email';
import { mockEmails } from '@/lib/mock-data';

export interface FetchEmailsResponse {
  emails: Email[];
  nextPageToken?: string;
}

/**
 * Server action to fetch emails for a specific folder from the Gmail API.
 */
export async function fetchEmailsAction(
  folderId: string,
  pageToken?: string,
  searchQuery?: string,
): Promise<FetchEmailsResponse> {
  if (process.env.E2E_TEST === 'true') {
    let filtered = [...mockEmails];
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(e => e.subject.toLowerCase().includes(q) || e.snippet.toLowerCase().includes(q));
    }
    return { emails: filtered, nextPageToken: undefined };
  }
  
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }

    const labelIds = folderToGmailLabel(folderId);
    
    const list = await listMessages(session.accessToken, {
      labelIds,
      maxResults: 20, // Limit to 20 for faster initial load
      pageToken,
      q: searchQuery,
    });

    if (!list.messages || list.messages.length === 0) {
      return { emails: [], nextPageToken: list.nextPageToken };
    }

    // Fetch the full content for each message ID
    const messageIds = list.messages.map((m) => m.id);
    const emails = await getMessages(session.accessToken, messageIds);

    return {
      emails,
      nextPageToken: list.nextPageToken,
    };
  } catch (error) {
    console.error('Failed to fetch emails:', error);
    throw new Error('Failed to fetch emails');
  }
}

/**
 * Server action to fetch a full thread of emails.
 */
export async function fetchThreadAction(threadId: string): Promise<Email[]> {
  if (process.env.E2E_TEST === 'true') {
    return mockEmails.filter(e => e.threadId === threadId);
  }

  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }

    return await getThread(session.accessToken, threadId);
  } catch (error) {
    console.error('Failed to fetch thread:', error);
    throw new Error('Failed to fetch thread');
  }
}

/**
 * Server action to mark an email as read on Google's servers.
 */
export async function markEmailAsReadAction(messageId: string): Promise<void> {
  if (process.env.E2E_TEST === 'true') return;
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await markMessageAsRead(session.accessToken, messageId);
  } catch (error) {
    console.error('Failed to mark email as read:', error);
    throw new Error('Failed to mark email as read');
  }
}

export async function markEmailAsUnreadAction(messageId: string): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await markMessageAsUnread(session.accessToken, messageId);
  } catch (error) {
    console.error('Failed to mark email as unread:', error);
    throw new Error('Failed to mark email as unread');
  }
}

export async function archiveEmailAction(messageId: string): Promise<void> {
  if (process.env.E2E_TEST === 'true') return;
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await archiveMessage(session.accessToken, messageId);
  } catch (error) {
    console.error('Failed to archive email:', error);
    throw new Error('Failed to archive email');
  }
}

export async function toggleStarEmailAction(messageId: string, isStarred: boolean): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await toggleStarMessage(session.accessToken, messageId, isStarred);
  } catch (error) {
    console.error('Failed to toggle star:', error);
    throw new Error('Failed to toggle star');
  }
}

export async function trashEmailAction(messageId: string): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await trashMessage(session.accessToken, messageId);
  } catch (error) {
    console.error('Failed to trash email:', error);
    throw new Error('Failed to trash email');
  }
}

export async function untrashEmailAction(messageId: string): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await untrashMessage(session.accessToken, messageId);
  } catch (error) {
    console.error('Failed to restore email:', error);
    throw new Error('Failed to restore email');
  }
}

export async function emptyTrashAction(): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await emptyTrash(session.accessToken);
  } catch (error) {
    console.error('Failed to empty trash:', error);
    throw new Error('Failed to empty trash');
  }
}

/**
 * Server action to send a new email.
 * Supports reply threading via optional inReplyTo, references, and threadId.
 */
export async function sendEmailAction(
  to: string,
  subject: string,
  body: string,
  options?: {
    inReplyTo?: string;
    references?: string;
    threadId?: string;
  },
): Promise<void> {
  if (process.env.E2E_TEST === 'true') {
    return; // mock send success
  }

  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    await sendEmail(session.accessToken, {
      to,
      subject,
      body,
      inReplyTo: options?.inReplyTo,
      references: options?.references,
      threadId: options?.threadId,
    });
  } catch (error) {
    console.error('Failed to send email:', error);
    throw new Error('Failed to send email');
  }
}

/**
 * Server action to save a draft without sending it.
 */
export async function saveDraftAction(
  to: string,
  subject: string,
  body: string,
  options?: {
    inReplyTo?: string;
    references?: string;
    threadId?: string;
  }
): Promise<void> {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }

    await createDraft(session.accessToken, {
      to,
      subject,
      body,
      ...options,
    });
  } catch (error) {
    console.error('Failed to save draft:', error);
    throw new Error('Failed to save draft');
  }
}

export async function getProfileHistoryIdAction(): Promise<string> {
  if (process.env.E2E_TEST === 'true') return 'mock-history-id';
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    const profile = await getProfile(session.accessToken);
    return profile.historyId;
  } catch (error) {
    console.error('Failed to fetch profile history ID:', error);
    throw new Error('Failed to fetch profile history ID');
  }
}

export async function startWatchAction(): Promise<void> {
  if (process.env.E2E_TEST === 'true') return;
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    const topicName = process.env.GMAIL_PUBSUB_TOPIC;
    if (!topicName) {
      console.warn('GMAIL_PUBSUB_TOPIC is not set in environment variables.');
      return;
    }
    
    const response = await watchMailbox(session.accessToken, topicName);
    console.log('Successfully started watching Gmail mailbox. History ID:', response.historyId);
  } catch (error) {
    console.error('Failed to start Gmail watch:', error);
  }
}

export interface SyncEmailsResponse {
  historyId: string;
  newEmails: Email[];
}

export async function syncEmailsAction(startHistoryId: string): Promise<SyncEmailsResponse | null> {
  if (process.env.E2E_TEST === 'true') return null;
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }
    
    const historyData = await getHistory(session.accessToken, startHistoryId);
    
    // Extract newly added message IDs
    const addedMessageIds = new Set<string>();
    if (historyData.history) {
      historyData.history.forEach((record) => {
        if (record.messagesAdded) {
          record.messagesAdded.forEach((added) => {
            addedMessageIds.add(added.message.id);
          });
        }
      });
    }

    if (addedMessageIds.size === 0) {
      return { historyId: historyData.historyId, newEmails: [] };
    }

    // Fetch full emails for these new IDs
    const newEmails = await getMessages(session.accessToken, Array.from(addedMessageIds));

    // Filter to ensure they belong to the INBOX (so we don't show sent emails or drafts)
    const inboxEmails = newEmails.filter(email => email.labels.includes('INBOX'));

    return {
      historyId: historyData.historyId,
      newEmails: inboxEmails,
    };
  } catch (error) {
    console.error('Failed to sync emails:', error);
    return null; 
  }
}
