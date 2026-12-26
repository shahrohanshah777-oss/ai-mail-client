import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archiveMessage, markMessageAsRead, sendEmail } from './gmail';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const lastRequest = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url: String(url), body: JSON.parse(init.body) };
};

describe('Gmail service', () => {
  it('archives a message by removing the INBOX label', async () => {
    await archiveMessage('token', 'msg-1');
    expect(lastRequest().url).toMatch(/\/messages\/msg-1\/modify$/);
    expect(lastRequest().body).toEqual({ removeLabelIds: ['INBOX'] });
  });

  it('throws when Gmail rejects the archive request', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    await expect(archiveMessage('token', 'missing')).rejects.toThrow('404');
  });

  it('marks a message as read by removing the UNREAD label', async () => {
    await markMessageAsRead('token', 'msg-1');
    expect(lastRequest().body).toEqual({ removeLabelIds: ['UNREAD'] });
  });

  it('sends a reply in the original thread', async () => {
    await sendEmail('token', {
      to: 'a@example.com',
      subject: 'Re: Hi',
      body: 'Hello',
      inReplyTo: '<id@example.com>',
      references: '<id@example.com>',
      threadId: 'thread-1',
    });
    const { body } = lastRequest();
    const raw = Buffer.from(body.raw, 'base64url').toString();
    expect(body.threadId).toBe('thread-1');
    expect(raw).toContain('In-Reply-To: <id@example.com>');
    expect(raw).toContain('References: <id@example.com>');
  });
});
