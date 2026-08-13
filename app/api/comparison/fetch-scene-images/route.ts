import { NextResponse } from 'next/server';
import { searchStockImages } from '@/lib/image-search-engine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { query, ai_prompt } = body;

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Search query string is required' }, { status: 400 });
    }

    console.log(`[API /api/comparison/fetch-scene-images] Fetching scene images for query: "${query}"`);

    // Search stock & AI image engines
    const images = await searchStockImages(query, 'all');

    // If an ai_prompt was provided and search had < 4 items, generate FLUX AI cutout
    if (ai_prompt && images.length < 5) {
      const seed = Math.floor(Math.random() * 100000);
      const aiImageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(ai_prompt)}?width=800&height=800&seed=${seed}&model=flux&nologo=true`;

      images.unshift({
        id: `ai_scene_${seed}`,
        title: `✨ AI Cutout: ${query}`,
        thumbnailUrl: aiImageUrl,
        fullUrl: aiImageUrl,
        provider: 'fallback',
        author: 'AI Studio Engine',
      });
    }

    return NextResponse.json({
      success: true,
      query,
      count: images.length,
      images,
      selected_image_url: images.length > 0 ? images[0].fullUrl : null,
    });
  } catch (error: any) {
    console.error('API /api/comparison/fetch-scene-images Error:', error);
    return NextResponse.json(
      { error: 'Scene image fetch failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
