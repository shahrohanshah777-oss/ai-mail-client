import { NextResponse } from 'next/server';
import { eventEmitter } from '@/lib/eventEmitter';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    
    // Google Pub/Sub sends the payload in body.message.data (base64 encoded)
    if (body.message?.data) {
      const decodedData = Buffer.from(body.message.data, 'base64').toString();
      const payload = JSON.parse(decodedData);
      
      console.log('Webhook received for email address:', payload.emailAddress);
      
      // Notify SSE clients
      eventEmitter.emit('gmail_push', payload.emailAddress);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Webhook error:', err);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}
