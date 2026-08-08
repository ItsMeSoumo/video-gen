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

    const matches: any[] = [];
    const matchedSceneIndices = new Set<number>();

    // 1. Match by number in filename (e.g., "01_...", "scene_1", "img_02", "1.png", "frame-3")
    images.forEach((img: any, idx: number) => {
      const fileName = (img.name || img.id || '').trim();
      const match = fileName.match(/(?:scene_?|img_?|doodle_?|frame_?|image_?)?(\d+)/i);
      
      if (match) {
        const num = parseInt(match[1], 10);
        const sceneIndex = num - 1; // 1-indexed (e.g. Scene 1 -> index 0)
        
        if (sceneIndex >= 0 && sceneIndex < scenes.length && !matchedSceneIndices.has(sceneIndex)) {
          matches.push({
            scene_index: sceneIndex,
            image_id: img.id,
            image_url: img.base64
          });
          matchedSceneIndices.add(sceneIndex);
          return;
        }
      }
    });

    // 2. Fallback for unassigned images: Map remaining images sequentially in numerical order
    let unassignedSceneIdx = 0;
    images.forEach((img: any) => {
      const isAlreadyMatched = matches.some((m) => m.image_id === img.id);
      if (!isAlreadyMatched) {
        // Find next available unassigned scene index
        while (unassignedSceneIdx < scenes.length && matchedSceneIndices.has(unassignedSceneIdx)) {
          unassignedSceneIdx++;
        }
        if (unassignedSceneIdx < scenes.length) {
          matches.push({
            scene_index: unassignedSceneIdx,
            image_id: img.id,
            image_url: img.base64
          });
          matchedSceneIndices.add(unassignedSceneIdx);
        }
      }
    });

    console.log(`[Batch Image Matcher] Successfully auto-aligned ${matches.length} images by numbering system!`);

    return NextResponse.json({
      success: true,
      method: 'numbering_system',
      matches
    });

  } catch (error: any) {
    console.error('API /api/match-images Error:', error);
    return NextResponse.json(
      { error: 'Image matching failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
