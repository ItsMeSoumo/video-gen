import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { event, prompt, model, duration, imageUrl, error, userAgent } = body;

    const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });

    if (event === 'START') {
      console.log('\n=============================================================');
      console.log(`[${timestamp}] 🚀 [Puter.js AI Image Gen] GENERATION REQUEST STARTED`);
      console.log(`[${timestamp}] 📌 Prompt: "${prompt}"`);
      console.log(`[${timestamp}] 🤖 Model: ${model}`);
      console.log(`[${timestamp}] 🌐 Endpoint: https://api.puter.com/v2/ai/txt2img`);
      console.log(`[${timestamp}] 🔑 Auth Mode: Client-Side Session (No Dev API Key needed)`);
      console.log('=============================================================\n');
    } else if (event === 'SUCCESS') {
      const urlPreview = imageUrl ? `${imageUrl.slice(0, 70)}...` : 'N/A';
      console.log('\n=============================================================');
      console.log(`[${timestamp}] ✅ [Puter.js AI Image Gen] GENERATION SUCCESSFUL!`);
      console.log(`[${timestamp}] ⏱️  Duration: ${duration}s`);
      console.log(`[${timestamp}] 🤖 Model Used: ${model}`);
      console.log(`[${timestamp}] 🖼️ Image URL: ${urlPreview}`);
      console.log('=============================================================\n');
    } else if (event === 'ERROR') {
      console.log('\n=============================================================');
      console.log(`[${timestamp}] ❌ [Puter.js AI Image Gen] GENERATION FAILED!`);
      console.log(`[${timestamp}] 🤖 Model Attempted: ${model}`);
      console.log(`[${timestamp}] ⚠️ Error: ${error}`);
      console.log('=============================================================\n');
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
