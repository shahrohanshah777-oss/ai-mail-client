'use server';

import { auth } from '@/lib/auth';
import { folderToGmailLabel, listMessages, getMessages, markMessageAsRead } from '@/lib/gmail';
import { Email } from '@/types/email';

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
  try {
    const session = await auth();
    if (!session?.accessToken) {
      throw new Error('Not authenticated');
    }

    const labelIds = folderToGmailLabel(folderId);
    
    // Fetch the list of message IDs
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
 * Server action to mark an email as read on Google's servers.
 */
export async function markEmailAsReadAction(messageId: string): Promise<void> {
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
