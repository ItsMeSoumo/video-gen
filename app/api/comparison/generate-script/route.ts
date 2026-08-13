import { NextResponse } from 'next/server';
import { ComparisonScriptResult, ComparisonScene } from '@/types/comparison';

const SYSTEM_COMPARISON_PROMPT = `You are a Master Short-Form Educational Scriptwriter specializing in "Character Comparison Shorts".

Your task is to create a dynamic, engaging side-by-side comparison script for two subjects: Topic A vs Topic B.

Rules for Character Poses & Active Topics:
You MUST assign exact character pose codes and active topics for every micro-scene (2 to 3 seconds duration each):

Available Character Poses:
1. "point_left" - Character points finger up-left at Topic A. Use when introducing or drawing attention to Topic A.
2. "point_right" - Character points finger up-right at Topic B. Use when introducing or drawing attention to Topic B.
3. "questioning" - Character with a question mark overhead. Use when asking "What's the difference?", "Which is better?", or posing a question.
4. "explain_left" - Character gesturing with open hand towards Topic A. Use when detailing how Topic A works or its pros/cons.
5. "explain_right" - Character gesturing with open hand towards Topic B. Use when detailing how Topic B works or its pros/cons.

Available Active Topics:
- "A" (Topic A focus)
- "B" (Topic B focus)
- "BOTH" (Both Topic A and B visible)

CRITICAL SENTENCE-LEVEL VISUAL INTENT RULE:
For every micro-scene, analyze the EXACT sentence meaning and output:
1. "scene_image_query": a 3-5 word search query for a clean isolated image/icon/logo matching the sentence meaning (e.g. "Android smartphone customization widgets", "Apple A17 Bionic processor chip", "Google Play Store logo").
2. "ai_image_prompt": a 3D studio product cutout prompt on white background (e.g. "3D glossy minimalist icon of smartphone customization widgets isolated on white background").

Output Rules:
1. Granular Pacing: 8 to 14 micro-scenes.
2. Informative, energetic voiceover script.
3. JSON Output ONLY.
`;

export async function POST(request: Request) {
  const startTime = Date.now();
  console.log('\n=============================================================');
  console.log('🤖 [API /api/comparison/generate-script] REQUEST RECEIVED');
  console.log('=============================================================\n');

  try {
    const body = await request.json();
    const { topic_a, topic_b, target_duration = 30 } = body;

    if (!topic_a || !topic_b) {
      return NextResponse.json(
        { error: 'Both topic_a and topic_b are required' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured in .env' },
        { status: 500 }
      );
    }

    console.log(`[Script Generator] Building sentence-level comparison script for "${topic_a}" vs "${topic_b}"...`);

    const prompt = `
    ${SYSTEM_COMPARISON_PROMPT}

    Topic A (Left): "${topic_a}"
    Topic B (Right): "${topic_b}"
    Target Duration: ${target_duration} seconds

    Respond ONLY with a JSON object matching this exact structure:
    {
      "title": "${topic_a} vs ${topic_b}: What's the Difference?",
      "topic_a": "${topic_a}",
      "topic_b": "${topic_b}",
      "full_narration": "Full narration script combining all scene text...",
      "scenes": [
        {
          "scene_number": 1,
          "duration_estimated": 2.5,
          "narration_text": "This is ${topic_a}, the giant of open source.",
          "active_topic": "A",
          "character_pose": "point_left",
          "scene_image_query": "${topic_a} official logo vector",
          "ai_image_prompt": "3D glossy ${topic_a} robot logo isolated on pure solid white background"
        },
        {
          "scene_number": 2,
          "duration_estimated": 2.5,
          "narration_text": "And this is ${topic_b}, famous for seamless integration.",
          "active_topic": "B",
          "character_pose": "point_right",
          "scene_image_query": "${topic_b} official logo vector",
          "ai_image_prompt": "3D glossy ${topic_b} logo isolated on pure solid white background"
        },
        {
          "scene_number": 3,
          "duration_estimated": 2.5,
          "narration_text": "So which operating system is actually better for you?",
          "active_topic": "BOTH",
          "character_pose": "questioning",
          "scene_image_query": "${topic_a} vs ${topic_b} smartphone comparison icon",
          "ai_image_prompt": "3D minimalist vs icon comparing ${topic_a} and ${topic_b} isolated on white background"
        }
      ]
    }
    `;

    const modelsToTry = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite'
    ];

    let rawJsonText: string | null = null;
    let lastApiError: string = '';
    let selectedModel = '';

    for (const modelName of modelsToTry) {
      try {
        console.log(`[Script Generator] Querying Gemini model: ${modelName}...`);
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.7,
            },
          }),
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          lastApiError = errData?.error?.message || `HTTP ${response.status}`;
          console.warn(`⚠️ [Script Generator] ${modelName} returned status ${response.status}: ${lastApiError}`);
          continue;
        }

        const resData = await response.json();
        const candidateText = resData?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          rawJsonText = candidateText.trim();
          selectedModel = modelName;
          console.log(`✅ [Script Generator] Script successfully generated with model: ${modelName}`);
          break;
        }
      } catch (err: any) {
        lastApiError = String(err?.message || err);
        console.warn(`⚠️ [Script Generator] ${modelName} fetch exception: ${lastApiError}`);
      }
    }

    if (!rawJsonText) {
      return NextResponse.json(
        { error: 'Gemini REST API script generation failed', details: lastApiError },
        { status: 500 }
      );
    }

    const parsedData = JSON.parse(rawJsonText);

    const validPoses = ['point_left', 'point_right', 'questioning', 'explain_left', 'explain_right'];
    const validTopics = ['A', 'B', 'BOTH'];

    const sanitizedScenes: ComparisonScene[] = (parsedData.scenes || []).map((s: any, idx: number) => {
      const pose = validPoses.includes(s.character_pose) ? s.character_pose : (idx % 2 === 0 ? 'explain_left' : 'explain_right');
      const topic = validTopics.includes(s.active_topic) ? s.active_topic : 'BOTH';

      const defaultQuery = s.active_topic === 'A' ? topic_a : s.active_topic === 'B' ? topic_b : `${topic_a} ${topic_b}`;
      const imageQuery = s.scene_image_query || defaultQuery;
      const aiPrompt = s.ai_image_prompt || `3D studio cutout of ${imageQuery} isolated on white background`;

      return {
        scene_number: s.scene_number || idx + 1,
        duration_estimated: Number(s.duration_estimated) || 2.5,
        narration_text: s.narration_text || '',
        character_pose: pose,
        active_topic: topic,
        scene_image_query: imageQuery,
        ai_image_prompt: aiPrompt,
      };
    });

    const fullNarration = parsedData.full_narration || sanitizedScenes.map((s) => s.narration_text).join(' ');

    const result: ComparisonScriptResult = {
      title: parsedData.title || `${topic_a} vs ${topic_b}`,
      topic_a,
      topic_b,
      full_narration: fullNarration,
      scenes: sanitizedScenes,
    };

    const elapsedTimeSec = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`✅ [Script Generator] Complete! Generated ${sanitizedScenes.length} scenes with sentence visual queries in ${elapsedTimeSec}s`);

    return NextResponse.json({
      success: true,
      modelUsed: selectedModel,
      elapsedTimeSec,
      result,
      log: [
        `[${new Date().toLocaleTimeString()}] Script generated for "${topic_a}" vs "${topic_b}"`,
        `[${new Date().toLocaleTimeString()}] Querying Gemini AI model (${selectedModel})...`,
        `[${new Date().toLocaleTimeString()}] Created ${sanitizedScenes.length} micro-scenes with sentence-level visual search queries!`,
      ],
    });
  } catch (error: any) {
    console.error('❌ [API /api/comparison/generate-script ERROR]:', error);
    return NextResponse.json(
      { error: 'Comparison script generation failed', details: String(error?.message || error) },
      { status: 500 }
    );
  }
}
