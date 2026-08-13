import { StockImageSearchResult } from '@/types/comparison';

/**
 * Searches Pixabay, Unsplash, Pexels, and Wikimedia Commons for stock subject images.
 */
export async function searchStockImages(
  query: string,
  provider: 'pixabay' | 'unsplash' | 'pexels' | 'all' = 'all'
): Promise<StockImageSearchResult[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  const results: StockImageSearchResult[] = [];
  console.log(`[Image Search Engine] Searching stock images for: "${cleanQuery}" (provider: ${provider})`);

  // 1. Wikimedia Commons Search (Great for isolated object cutouts, e.g. Turbocharger, Supercharger, Car engines)
  try {
    const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      cleanQuery + ' filetype:bitmap'
    )}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|size|mime&format=json&origin=*`;

    const wikiRes = await fetch(wikiUrl, { next: { revalidate: 3600 } });
    if (wikiRes.ok) {
      const wikiData = await wikiRes.json();
      const pages = wikiData?.query?.pages || {};

      Object.values(pages).forEach((page: any) => {
        const info = page?.imageinfo?.[0];
        if (info && info.url && (info.mime?.includes('image/png') || info.mime?.includes('image/jpeg'))) {
          results.push({
            id: `wiki_${page.pageid}`,
            title: page.title.replace('File:', ''),
            thumbnailUrl: info.url,
            fullUrl: info.url,
            provider: 'fallback',
            author: 'Wikimedia Commons',
          });
        }
      });
    }
  } catch (err) {
    console.warn('[Image Search Engine] Wikimedia Commons fetch error:', err);
  }

  // 2. Unsplash NAPI Public Search
  try {
    const unsplashUrl = `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(
      cleanQuery
    )}&per_page=8`;
    const unsplashRes = await fetch(unsplashUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });

    if (unsplashRes.ok) {
      const unsplashData = await unsplashRes.json();
      const photos = unsplashData?.results || [];

      photos.forEach((p: any) => {
        if (p.urls?.regular) {
          results.push({
            id: `unsplash_${p.id}`,
            title: p.alt_description || cleanQuery,
            thumbnailUrl: p.urls.small || p.urls.regular,
            fullUrl: p.urls.regular,
            provider: 'unsplash',
            author: p.user?.name || 'Unsplash Contributor',
          });
        }
      });
    }
  } catch (err) {
    console.warn('[Image Search Engine] Unsplash fetch error:', err);
  }

  // 3. Pixabay Search (API key optional)
  const pixabayKey = process.env.PIXABAY_API_KEY;
  if (pixabayKey) {
    try {
      const pixUrl = `https://pixabay.com/api/?key=${pixabayKey}&q=${encodeURIComponent(
        cleanQuery
      )}&image_type=photo&per_page=8`;
      const pixRes = await fetch(pixUrl);
      if (pixRes.ok) {
        const pixData = await pixRes.json();
        (pixData.hits || []).forEach((hit: any) => {
          results.push({
            id: `pixabay_${hit.id}`,
            title: hit.tags || cleanQuery,
            thumbnailUrl: hit.previewURL,
            fullUrl: hit.largeImageURL,
            provider: 'pixabay',
            author: hit.user,
          });
        });
      }
    } catch (err) {
      console.warn('[Image Search Engine] Pixabay API fetch error:', err);
    }
  }

  // 4. Pexels Search (API key optional)
  const pexelsKey = process.env.PEXELS_API_KEY;
  if (pexelsKey) {
    try {
      const pexUrl = `https://api.pexels.com/v1/search?query=${encodeURIComponent(cleanQuery)}&per_page=8`;
      const pexRes = await fetch(pexUrl, { headers: { Authorization: pexelsKey } });
      if (pexRes.ok) {
        const pexData = await pexRes.json();
        (pexData.photos || []).forEach((photo: any) => {
          results.push({
            id: `pexels_${photo.id}`,
            title: photo.alt || cleanQuery,
            thumbnailUrl: photo.src?.medium,
            fullUrl: photo.src?.large,
            provider: 'pexels',
            author: photo.photographer,
          });
        });
      }
    } catch (err) {
      console.warn('[Image Search Engine] Pexels API fetch error:', err);
    }
  }

  // 5. Fallback: High Quality Isolated AI Product Image cutout generator (Pollinations FLUX)
  if (results.length < 3) {
    const seedA = Math.floor(Math.random() * 10000);
    const isolatedPrompt = `${cleanQuery}, studio product photograph, isolated on pure solid white background, high resolution`;
    const aiImageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(isolatedPrompt)}?width=800&height=800&seed=${seedA}&model=flux&nologo=true`;

    results.push({
      id: `ai_generated_${seedA}`,
      title: `${cleanQuery} (Studio Cutout Image)`,
      thumbnailUrl: aiImageUrl,
      fullUrl: aiImageUrl,
      provider: 'fallback',
      author: 'AI Studio Engine',
    });
  }

  console.log(`[Image Search Engine] Returned ${results.length} total image options for "${cleanQuery}"`);
  return results;
}
