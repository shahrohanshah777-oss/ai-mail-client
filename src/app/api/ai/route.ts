import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { classifyEmails, generateQuickReplies, summarizeEmail } from '@/lib/ai-tasks';

/**
 * Background AI tasks for the mail UI.
 *
 * These use a route instead of Server Actions because Next.js runs a page's
 * Server Actions one at a time, so a slow model would block opening, sending
 * and archiving email.
 */
export async function POST(req: Request) {
  if (process.env.E2E_TEST !== 'true' && !(await auth())) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { task, input } = await req.json();
  switch (task) {
    case 'classify':
      return NextResponse.json({ result: await classifyEmails(input) });
    case 'summarize':
      return NextResponse.json({ result: await summarizeEmail(input) });
    case 'quick-replies':
      return NextResponse.json({ result: await generateQuickReplies(input) });
    default:
      return NextResponse.json({ error: 'Unknown task' }, { status: 400 });
  }
}
