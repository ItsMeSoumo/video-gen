import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { images, scenes } = body;

    if (!Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: 'At least 1 image is required for matching' }, { status: 400 });
    }

    if (!Array.isArray(scenes) || scenes.length === 0) {
      return NextResponse.json({ error: 'Scenes list is required for matching' }, { status: 400 });
    }

    // 1. FAST PATH: Check if filenames contain leading numbers (e.g., "01_...", "02_...", "1_...", "scene_01")
    const numberedMatches: any[] = [];
    const matchedSceneIndices = new Set<number>();

    images.forEach((img: any) => {
      const fileName = (img.name || img.id || '').trim();
      // Match leading digits like 01_, 02_, 1_, scene_01, etc.
      const match = fileName.match(/^(?:scene_?|img_?|doodle_?|frame_?)?(\d+)/i);
      if (match) {
        const num = parseInt(match[1], 10);
        const sceneIndex = num - 1; // 1-indexed to 0-indexed scene array
        if (sceneIndex >= 0 && sceneIndex < scenes.length) {
          numberedMatches.push({
            scene_index: sceneIndex,
            image_id: img.id,
            image_url: img.base64
          });
          matchedSceneIndices.add(sceneIndex);
        }
      }
    });

    // If numbered matches found, return numeric alignment immediately (0ms latency)
    if (numberedMatches.length > 0) {
      console.log(`[Batch Image Matcher] Successfully auto-aligned ${numberedMatches.length} images by filename numbering (01, 02, 03)!`);
      return NextResponse.json({
        success: true,
        method: 'filename_numbering',
        matches: numberedMatches
      });
    }

    // 2. FALLBACK: Use Gemini 2.5 Flash Vision AI if filenames do not contain numbers
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured in .env' }, { status: 500 });
    }

    const parts: any[] = [];
    parts.push({
      text: `Match each uploaded image to the most appropriate scene index (0-indexed).

SCENES LIST:
${scenes.map((s: any, idx: number) => `Scene ${idx}: Prompt="${s.prompt || ''}", Script="${s.script || ''}"`).join('\n')}

INSTRUCTIONS:
Respond with ONLY a strict JSON object mapping scene index to image label:
{
  "matches": [
    { "scene_index": 0, "image_id": "IMAGE_1" }
  ]
}`
    });

    images.forEach((img: any, idx: number) => {
      const cleanBase64 = img.base64.replace(/^data:image\/\w+;base64,/, '');
      const mimeType = img.base64.match(/^data:(image\/\w+);base64,/)?.[1] || 'image/jpeg';

      parts.push({ text: `IMAGE_${idx + 1} (id: "${img.id}"):` });
      parts.push({
        inlineData: { mimeType, data: cleanBase64 }
      });
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      return NextResponse.json({ error: `Gemini API Error: ${response.status}`, details: errText }, { status: response.status });
    }

    const data = await response.json();
    const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textOutput) {
      return NextResponse.json({ error: 'No response from Gemini Vision' }, { status: 500 });
    }

    const parsed = JSON.parse(textOutput);
    const resultMatches = (parsed.matches || []).map((m: any) => {
      const imgIdx = parseInt(m.image_id?.replace('IMAGE_', '') || '1') - 1;
      const targetImg = images[imgIdx] || images[0];
      return {
        scene_index: m.scene_index,
        image_id: targetImg.id,
        image_url: targetImg.base64
      };
    });

    return NextResponse.json({
      success: true,
      method: 'gemini_vision',
      matches: resultMatches
    });

  } catch (error: any) {
    console.error('API /api/match-images Error:', error);
    return NextResponse.json(
      { error: 'Image matching failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
