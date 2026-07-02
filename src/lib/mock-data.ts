import { Email, MailFolder } from '@/types/email';

export const mockFolders: MailFolder[] = [
  { id: 'inbox', name: 'Inbox', icon: 'inbox' },
  { id: 'sent', name: 'Sent', icon: 'send' },
  { id: 'drafts', name: 'Drafts', icon: 'file-text' },
  { id: 'starred', name: 'Starred', icon: 'star' },
  { id: 'bin', name: 'Bin', icon: 'trash-2' },
];

export const mockEmails: Email[] = [
  {
    id: '1',
    threadId: 'thread-1',
    messageId: '<mock-1@example.com>',
    from: { name: 'Sarah Chen', email: 'sarah.chen@acme.com' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: 'Q3 Product Roadmap — Final Review',
    snippet:
      'Hi team, I\'ve attached the final version of our Q3 product roadmap. Please review the key milestones and deliverables before our...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p>Hi team,</p>
      <p>I've attached the final version of our Q3 product roadmap. Please review the key milestones and deliverables before our all-hands on Thursday.</p>
      <p>Key highlights:</p>
      <ul>
        <li>Launch of AI-powered search — July 15</li>
        <li>Mobile app redesign — August 1</li>
        <li>Enterprise SSO integration — August 20</li>
        <li>Performance optimization sprint — September 1-15</li>
      </ul>
      <p>Let me know if you have any questions or concerns. Looking forward to your feedback!</p>
      <p>Best,<br/>Sarah</p>
    </div>`,
    date: '2025-06-30T10:30:00Z',
    isRead: false,
    isStarred: true,
    labels: ['work', 'important'],
    hasAttachments: true,
  },
  {
    id: '2',
    threadId: 'thread-2',
    messageId: '<mock-2@example.com>',
    from: { name: 'David Park', email: 'david.park@designstudio.io' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: 'Re: Logo concepts for InboxAI',
    snippet:
      'Here are the three logo concepts we discussed. I personally recommend Option B as it captures the modern, clean aesthetic you...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p>Hey!</p>
      <p>Here are the three logo concepts we discussed. I personally recommend Option B as it captures the modern, clean aesthetic you described in the brief.</p>
      <p>Option A — Minimal geometric mark<br/>
      Option B — Abstract letterform with gradient<br/>
      Option C — Illustrated icon approach</p>
      <p>I've also included a style guide for each option. Let me know which direction you'd like to explore further, and I'll refine it into a full brand package.</p>
      <p>Cheers,<br/>David</p>
    </div>`,
    date: '2025-06-30T09:15:00Z',
    isRead: false,
    isStarred: false,
    labels: ['design'],
    hasAttachments: true,
  },
  {
    id: '3',
    threadId: 'thread-3',
    messageId: '<mock-3@example.com>',
    from: { name: 'GitHub', email: 'notifications@github.com' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: '[ai-mail-client] PR #42: Add real-time sync via WebSocket',
    snippet:
      'mergify[bot] approved this pull request. All checks have passed. This PR implements real-time email synchronization using...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p><strong>mergify[bot]</strong> approved this pull request.</p>
      <p>All checks have passed. ✅</p>
      <p>This PR implements real-time email synchronization using WebSocket connections. Changes include:</p>
      <ul>
        <li>WebSocket server setup with reconnection logic</li>
        <li>Client-side hooks for real-time updates</li>
        <li>Optimistic UI updates with rollback</li>
      </ul>
      <p>Ready to merge.</p>
    </div>`,
    date: '2025-06-30T08:45:00Z',
    isRead: true,
    isStarred: false,
    labels: ['github'],
    hasAttachments: false,
  },
  {
    id: '4',
    threadId: 'thread-4',
    messageId: '<mock-4@example.com>',
    from: { name: 'Emma Watson', email: 'emma.w@startup.co' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: 'Coffee chat next week?',
    snippet:
      'Hey! It\'s been a while since we caught up. I\'d love to hear about what you\'re working on. Are you free for coffee next Tuesday or...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p>Hey!</p>
      <p>It's been a while since we caught up. I'd love to hear about what you're working on — the AI email client sounds fascinating!</p>
      <p>Are you free for coffee next Tuesday or Wednesday afternoon? There's a great new place that opened up on 5th Street.</p>
      <p>Also, I wanted to pick your brain about some AI integration ideas we have for our platform. No pressure, just a casual chat!</p>
      <p>Let me know what works,<br/>Emma</p>
    </div>`,
    date: '2025-06-29T16:20:00Z',
    isRead: true,
    isStarred: true,
    labels: ['personal'],
    hasAttachments: false,
  },
  {
    id: '5',
    threadId: 'thread-5',
    messageId: '<mock-5@example.com>',
    from: { name: 'Stripe', email: 'receipts@stripe.com' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: 'Your receipt from Vercel Inc.',
    snippet:
      'Payment of $20.00 to Vercel Inc. was successful. Your Pro plan has been renewed for another month. Invoice #INV-2025-0630...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p>Payment of <strong>$20.00</strong> to Vercel Inc. was successful.</p>
      <p>Your Pro plan has been renewed for another month.</p>
      <table style="border-collapse: collapse; width: 100%; margin: 16px 0;">
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 8px 0; color: #666;">Invoice</td>
          <td style="padding: 8px 0; text-align: right;">#INV-2025-0630</td>
        </tr>
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 8px 0; color: #666;">Amount</td>
          <td style="padding: 8px 0; text-align: right;">$20.00</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;">Date</td>
          <td style="padding: 8px 0; text-align: right;">June 30, 2025</td>
        </tr>
      </table>
      <p>Thank you for your business.</p>
    </div>`,
    date: '2025-06-29T12:00:00Z',
    isRead: true,
    isStarred: false,
    labels: ['receipts'],
    hasAttachments: false,
  },
  {
    id: '6',
    threadId: 'thread-6',
    messageId: '<mock-6@example.com>',
    from: { name: 'Alex Rivera', email: 'alex.r@techcorp.dev' },
    to: [{ name: 'You', email: 'me@example.com' }],
    subject: 'System architecture review — feedback needed',
    snippet:
      'I\'ve documented the proposed microservices architecture for the new notification system. The main concern is the event bus...',
    body: `<div style="font-family: sans-serif; line-height: 1.6;">
      <p>Hi,</p>
      <p>I've documented the proposed microservices architecture for the new notification system. The main concern is the event bus design — I'm torn between Apache Kafka and AWS SNS/SQS.</p>
      <p>Could you take a look at the architecture doc and share your thoughts? Specifically interested in your opinion on:</p>
      <ol>
        <li>Event schema versioning strategy</li>
        <li>Dead letter queue handling</li>
        <li>Cross-service tracing approach</li>
      </ol>
      <p>The doc is in our shared Notion workspace under "Architecture Proposals".</p>
      <p>Thanks,<br/>Alex</p>
    </div>`,
    date: '2025-06-29T09:45:00Z',
    isRead: false,
    isStarred: false,
    labels: ['work', 'important'],
    hasAttachments: false,
  },
];
