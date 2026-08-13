import { NextResponse } from 'next/server';
import { searchStockImages } from '@/lib/image-search-engine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { query, provider = 'all' } = body;

    if (!query || typeof query !== 'string') {
      return NextResponse.json({ error: 'Search query is required' }, { status: 400 });
    }

    console.log(`[API /api/search-images] Executing search for query: "${query}"`);
    const images = await searchStockImages(query, provider);

    return NextResponse.json({
      success: true,
      query,
      count: images.length,
      images,
    });
  } catch (error: any) {
    console.error('API /api/search-images Error:', error);
    return NextResponse.json(
      { error: 'Image search failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
