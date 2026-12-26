import { Email } from '@/types/email';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

/**
 * Parse a Gmail API header array to extract a specific header value.
 */
function getHeader(
  headers: Array<{ name: string; value: string }>,
  name: string,
): string {
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
}

/**
 * Parse "From" or "To" header value into { name, email }.
 * Handles formats like:
 *   - "John Doe <john@example.com>"
 *   - "john@example.com"
 *   - "<john@example.com>"
 */
function parseEmailAddress(raw: string): { name: string; email: string } {
  const bracketMatch = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (bracketMatch) {
    let name = bracketMatch[1].trim();
    if (name.startsWith('"') && name.endsWith('"')) {
      name = name.slice(1, -1);
    }
    return { name: name || bracketMatch[2], email: bracketMatch[2] };
  }
  return { name: raw, email: raw };
}

/**
 * Decode a base64url-encoded string (used by Gmail API for message bodies).
 */
function decodeBase64Url(data: string): string {
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(base64, 'base64').toString('utf-8');
}

/**
 * Recursively walk the MIME tree to extract the email body.
 * Prefers text/html over text/plain.
 */
function extractBody(
  payload: GmailPayload,
): { html: string; plain: string } {
  let html = '';
  let plain = '';

  if (payload.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    if (payload.mimeType === 'text/html') {
      html = decoded;
    } else if (payload.mimeType === 'text/plain') {
      plain = decoded;
    }
  }

  if (payload.parts) {
    for (const part of payload.parts) {
      const result = extractBody(part);
      if (result.html) html = result.html;
      if (result.plain && !plain) plain = result.plain;
    }
  }

  return { html, plain };
}

/**
 * Convert plain text to simple HTML by escaping entities and converting newlines.
 */
function plainTextToHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
}

// ─── Gmail API response types ─────────────────────────────────

interface GmailPayload {
  mimeType: string;
  headers: Array<{ name: string; value: string }>;
  body?: { data?: string; size?: number };
  parts?: GmailPayload[];
  filename?: string;
}

interface GmailMessage {
  id: string;
  threadId: string;
  labelIds: string[];
  snippet: string;
  payload: GmailPayload;
  internalDate: string;
}

interface GmailListResponse {
  messages?: Array<{ id: string; threadId: string }>;
  nextPageToken?: string;
  resultSizeEstimate?: number;
}

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
  historyId: string;
}

export interface GmailHistoryResponse {
  history?: Array<{
    id: string;
    messages?: Array<{ id: string; threadId: string }>;
    messagesAdded?: Array<{ message: { id: string; threadId: string } }>;
  }>;
  nextPageToken?: string;
  historyId: string;
}

// ─── Public API ───────────────────────────────────────────────

/**
 * Fetch a list of email message IDs from the user's mailbox.
 */
export async function listMessages(
  accessToken: string,
  options: {
    labelIds?: string[];
    maxResults?: number;
    pageToken?: string;
    q?: string;
  } = {},
): Promise<GmailListResponse> {
  const params = new URLSearchParams();

  if (options.labelIds?.length) {
    options.labelIds.forEach((id) => params.append('labelIds', id));
  }
  if (options.maxResults) {
    params.set('maxResults', String(options.maxResults));
  }
  if (options.pageToken) {
    params.set('pageToken', options.pageToken);
  }
  if (options.q) {
    params.set('q', options.q);
  }

  const res = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }

  return res.json();
}

/**
 * Fetch the user's Gmail profile, which includes the current historyId.
 */
export async function getProfile(accessToken: string): Promise<GmailProfile> {
  const res = await fetch(`${GMAIL_API_BASE}/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to fetch Gmail profile');
  }
  return res.json();
}

/**
 * Fetch history of changes to the user's mailbox since a specific historyId.
 */
export async function getHistory(
  accessToken: string,
  startHistoryId: string
): Promise<GmailHistoryResponse> {
  const params = new URLSearchParams({ startHistoryId });
  const res = await fetch(`${GMAIL_API_BASE}/history?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API history error (${res.status}): ${JSON.stringify(error)}`);
  }
  return res.json();
}

/**
 * Start watching the mailbox for changes via Pub/Sub.
 */
export async function watchMailbox(
  accessToken: string,
  topicName: string
): Promise<{ historyId: string; expiration: string }> {
  const res = await fetch(`${GMAIL_API_BASE}/watch`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      topicName,
      labelIds: ['INBOX'], // we only care about new inbox emails
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API watch error (${res.status}): ${JSON.stringify(error)}`);
  }

  return res.json();
}

/**
 * Fetch a single email message with full body content.
 */
export async function getMessage(
  accessToken: string,
  messageId: string,
): Promise<Email> {
  const res = await fetch(
    `${GMAIL_API_BASE}/messages/${messageId}?format=full`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }

  const msg: GmailMessage = await res.json();
  return parseGmailMessage(msg);
}

/**
 * Fetch multiple messages in parallel (used after listMessages).
 */
export async function getMessages(
  accessToken: string,
  messageIds: string[],
): Promise<Email[]> {
  const emails = await Promise.all(
    messageIds.map((id) => getMessage(accessToken, id)),
  );
  return emails;
}

/**
 * Fetch a full thread (all messages in a thread).
 */
export async function getThread(
  accessToken: string,
  threadId: string,
): Promise<Email[]> {
  const res = await fetch(
    `${GMAIL_API_BASE}/threads/${threadId}?format=full`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }

  const thread = await res.json();
  const messages: GmailMessage[] = thread.messages || [];
  return messages.map(parseGmailMessage);
}

/**
 * Send an email via the Gmail API.
 * Supports reply threading via inReplyTo, references, and threadId.
 */
export async function sendEmail(
  accessToken: string,
  options: {
    to: string;
    subject: string;
    body: string;
    inReplyTo?: string;
    references?: string;
    threadId?: string;
  },
): Promise<void> {
  // Construct RFC 2822 email string
  const emailLines = [
    'Content-Type: text/html; charset="UTF-8"',
    'MIME-Version: 1.0',
  ];

  if (options.to) emailLines.push(`To: ${options.to}`);
  if (options.subject) emailLines.push(`Subject: ${options.subject}`);

  // Add threading headers for replies
  if (options.inReplyTo) {
    emailLines.push(`In-Reply-To: ${options.inReplyTo}`);
  }
  if (options.references) {
    emailLines.push(`References: ${options.references}`);
  }

  emailLines.push('', options.body);
  
  const email = emailLines.join('\r\n');
  
  // Convert to Base64url format
  const encodedEmail = Buffer.from(email)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  // Build request body — include threadId for replies so Gmail groups them
  const requestBody: Record<string, string> = { raw: encodedEmail };
  if (options.threadId) {
    requestBody.threadId = options.threadId;
  }
    
  const res = await fetch(`${GMAIL_API_BASE}/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Failed to send email: ${JSON.stringify(error)}`);
  }
}

/**
 * Save an email as a draft without sending it.
 */
export async function createDraft(
  accessToken: string,
  options: {
    to: string;
    subject: string;
    body: string;
    inReplyTo?: string;
    references?: string;
    threadId?: string;
  },
): Promise<void> {
  const emailLines = [
    'Content-Type: text/html; charset="UTF-8"',
    'MIME-Version: 1.0',
  ];

  if (options.to) emailLines.push(`To: ${options.to}`);
  if (options.subject) emailLines.push(`Subject: ${options.subject}`);
  if (options.inReplyTo) emailLines.push(`In-Reply-To: ${options.inReplyTo}`);
  if (options.references) emailLines.push(`References: ${options.references}`);

  emailLines.push('', options.body);
  
  const encodedEmail = Buffer.from(emailLines.join('\r\n'))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const messagePayload: Record<string, string> = { raw: encodedEmail };
  if (options.threadId) {
    messagePayload.threadId = options.threadId;
  }
    
  const res = await fetch(`${GMAIL_API_BASE}/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: messagePayload }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Failed to save draft: ${JSON.stringify(error)}`);
  }
}

/**
 * Mark a message as read by removing the UNREAD label.
 */
export async function markMessageAsRead(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      removeLabelIds: ['UNREAD'],
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Mark a message as unread by adding the UNREAD label.
 */
export async function markMessageAsUnread(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      addLabelIds: ['UNREAD'],
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Archive a message by removing the INBOX label.
 */
export async function archiveMessage(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      removeLabelIds: ['INBOX'],
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Toggle the STARRED label on a message.
 */
export async function toggleStarMessage(
  accessToken: string,
  messageId: string,
  isStarred: boolean,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/modify`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      addLabelIds: isStarred ? ['STARRED'] : [],
      removeLabelIds: isStarred ? [] : ['STARRED'],
    }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Move a message to the trash.
 */
export async function trashMessage(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/trash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Empty the trash by permanently deleting all messages in TRASH.
 */
export async function emptyTrash(accessToken: string): Promise<void> {
  let pageToken: string | undefined = undefined;
  
  do {
    const listUrl = new URL(`${GMAIL_API_BASE}/messages`);
    listUrl.searchParams.append('labelIds', 'TRASH');
    listUrl.searchParams.append('maxResults', '1000');
    if (pageToken) listUrl.searchParams.append('pageToken', pageToken);
    
    const listRes = await fetch(listUrl.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    
    if (!listRes.ok) break;
    const listData = await listRes.json();
    
    if (!listData.messages || listData.messages.length === 0) break;
    
    const ids = listData.messages.map((m: any) => m.id);
    
    const batchRes = await fetch(`${GMAIL_API_BASE}/messages/batchDelete`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ids })
    });
    
    if (!batchRes.ok) {
      const errorData = await batchRes.json().catch(() => ({}));
      console.error('Failed to batch delete trash:', errorData);
      throw new Error(`Gmail API error (${batchRes.status}): ${JSON.stringify(errorData)}`);
    }
    
    pageToken = listData.nextPageToken;
  } while (pageToken);
}

/**
 * Restore a message from the trash to the Inbox.
 */
export async function untrashMessage(
  accessToken: string,
  messageId: string,
): Promise<void> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}/untrash`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(`Gmail API error (${res.status}): ${JSON.stringify(error)}`);
  }
}

/**
 * Transform a raw Gmail API message into our app's Email type.
 */
function parseGmailMessage(msg: GmailMessage): Email {
  const headers = msg.payload.headers;
  const fromRaw = getHeader(headers, 'From');
  const toRaw = getHeader(headers, 'To');
  const subject = getHeader(headers, 'Subject') || '(no subject)';
  const date = getHeader(headers, 'Date');

  const from = parseEmailAddress(fromRaw);

  // "To" can contain multiple comma-separated addresses
  const to = toRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map(parseEmailAddress);

  // Extract the email body
  const { html, plain } = extractBody(msg.payload);
  const body = html || plainTextToHtml(plain);

  // Check for attachments by looking at parts with filenames
  const hasAttachments = checkForAttachments(msg.payload);

  return {
    id: msg.id,
    threadId: msg.threadId,
    messageId: getHeader(headers, 'Message-ID') || getHeader(headers, 'Message-Id') || '',
    from,
    to: to.length > 0 ? to : [{ name: '', email: '' }],
    subject,
    snippet: msg.snippet,
    body,
    date: new Date(date || Number(msg.internalDate)).toISOString(),
    isRead: !msg.labelIds?.includes('UNREAD'),
    isStarred: msg.labelIds?.includes('STARRED') ?? false,
    labels: msg.labelIds ?? [],
    hasAttachments,
  };
}

/**
 * Recursively check if any MIME part has an attachment.
 */
function checkForAttachments(payload: GmailPayload): boolean {
  if (payload.filename && payload.filename.length > 0) {
    return true;
  }
  if (payload.parts) {
    return payload.parts.some(checkForAttachments);
  }
  return false;
}

/**
 * Map our sidebar folder IDs to Gmail label IDs.
 */
export function folderToGmailLabel(folderId: string): string[] {
  const mapping: Record<string, string[]> = {
    inbox: ['INBOX'],
    sent: ['SENT'],
    drafts: ['DRAFT'],
    starred: ['STARRED'],
    bin: ['TRASH'],
  };
  return mapping[folderId] ?? ['INBOX'];
}
