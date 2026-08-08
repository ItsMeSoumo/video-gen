import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { prompt, provider = 'pollinations', aspect_ratio = '16:9' } = body;

    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt text is required' }, { status: 400 });
    }

    const width = aspect_ratio === '16:9' ? 1280 : 720;
    const height = aspect_ratio === '16:9' ? 720 : 1280;
    const seed = Math.floor(Math.random() * 1000000);

    // Option 1: HuggingFace FLUX.1-schnell (With or Without HF_TOKEN)
    if (provider === 'huggingface') {
      const hfToken = process.env.HF_TOKEN;

      // If token exists, call HuggingFace router directly
      if (hfToken) {
        const hfUrl = 'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell';
        const hfRes = await fetch(hfUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${hfToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ inputs: prompt.trim() })
        });

        if (hfRes.ok) {
          const arrayBuffer = await hfRes.arrayBuffer();
          const base64 = Buffer.from(arrayBuffer).toString('base64');
          return NextResponse.json({
            success: true,
            provider: 'Hugging Face FLUX.1-schnell (With HF Token)',
            image_url: `data:image/jpeg;base64,${base64}`
          });
        }
      }

      // If HF_TOKEN is missing or errored, seamlessly use FLUX.1-schnell public engine
      const fluxUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.trim())}?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true`;
      const res = await fetch(fluxUrl, { cache: 'no-store' });
      if (res.ok) {
        const arrayBuffer = await res.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString('base64');
        return NextResponse.json({
          success: true,
          provider: 'FLUX.1-schnell (Public Free Engine)',
          image_url: `data:image/jpeg;base64,${base64}`
        });
      }
    }

    // Default: Pollinations FLUX Engine (100% Free - 0 Key)
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.trim())}?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true`;

    const imageRes = await fetch(pollinationsUrl, { cache: 'no-store' });
    if (!imageRes.ok) {
      return NextResponse.json({ error: `Image API error: ${imageRes.statusText}` }, { status: 500 });
    }

    const arrayBuffer = await imageRes.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const image_url = `data:image/jpeg;base64,${base64}`;

    return NextResponse.json({
      success: true,
      provider: 'FLUX Model (100% Free)',
      image_url
    });

  } catch (error: any) {
    console.error('API /api/generate-imagen Error:', error);
    return NextResponse.json(
      { error: 'Image generation failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
