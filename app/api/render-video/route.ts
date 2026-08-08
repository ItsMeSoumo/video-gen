import { NextResponse } from 'next/server';
import { renderVideoPipeline } from '@/lib/video-engine/renderer-service';
import { RenderVideoOptions } from '@/lib/video-engine/types';

export async function POST(request: Request) {
  try {
    const body: RenderVideoOptions = await request.json();

    if (!body.scenes || body.scenes.length === 0) {
      return NextResponse.json(
        { error: 'Rendering payload must contain at least 1 scene' },
        { status: 400 }
      );
    }

    if (!body.audio_base64) {
      return NextResponse.json(
        { error: 'Rendering payload must contain audio_base64 voiceover track' },
        { status: 400 }
      );
    }

    console.log(`[API /api/render-video] Starting video rendering for ${body.scenes.length} scenes...`);

    const result = await renderVideoPipeline(body);

    return NextResponse.json(result);

  } catch (error: any) {
    console.error('API /api/render-video Error:', error);
    return NextResponse.json(
      { error: 'Video rendering failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
