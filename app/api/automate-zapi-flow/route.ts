import { NextRequest, NextResponse } from 'next/server';
import { injectPromptsToZapiFlow } from '@/lib/zapi-flow-bridge';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompts, port = 9222 } = body;

    if (!prompts || !Array.isArray(prompts) || prompts.length === 0) {
      return NextResponse.json(
        { error: 'Invalid request: prompts array is required' },
        { status: 400 }
      );
    }

    const result = await injectPromptsToZapiFlow(prompts, port);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Failed to connect to Chrome CDP',
        instructions: 'Ensure Chrome is running with: chrome.exe --remote-debugging-port=9222',
      },
      { status: 500 }
    );
  }
}
