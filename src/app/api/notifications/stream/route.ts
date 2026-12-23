import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const wallet = url.searchParams.get('wallet');

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const interval = setInterval(() => {
        const data = JSON.stringify({
          id: Math.random().toString(36).substring(7),
          type: 'release',
          title: 'Live Activity',
          message: `New block event processed for wallet ${wallet || 'anonymous'}`,
          timestamp: 'Just now',
          read: false,
        });
        controller.enqueue(encoder.encode(`data: ${data}\n\n`));
      }, 10000);

      request.signal.addEventListener('abort', () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
