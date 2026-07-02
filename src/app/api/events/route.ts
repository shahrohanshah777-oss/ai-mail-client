import { eventEmitter } from '@/lib/eventEmitter';

// Opt out of caching so the stream stays open
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      
      const onPush = (emailAddress: string) => {
        // Send a message down the stream
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'refresh', emailAddress })}\n\n`));
      };

      // Subscribe to the global event emitter
      eventEmitter.on('gmail_push', onPush);

      // Clean up when the client disconnects
      req.signal.addEventListener('abort', () => {
        eventEmitter.off('gmail_push', onPush);
        try { controller.close(); } catch (e) {}
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    },
  });
}
