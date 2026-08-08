import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { ProjectPackage, Scene } from '@/types/video';

function buildCleanDoodlePrompt(
  visualAction: string,
  aspectRatio: string = "16:9"
): string {
  const PREFIX = "Hand-drawn 2D doodle cartoon illustration, flat colors, bold black outlines, slightly imperfect sketchy marker lines, ";
  const SUFFIX = `, no gradients, no shadows, no textures, no photorealism, no 3D, no unnecessary text or lettering, ${aspectRatio} aspect ratio, educational YouTube explainer doodle style.`;

  let cleanedAction = visualAction.trim();
  if (cleanedAction.endsWith('.')) {
    cleanedAction = cleanedAction.slice(0, -1);
  }

  // Clean 2D Doodle Prompt Format without estimated timestamps
  return `${PREFIX}${cleanedAction}${SUFFIX}`;
}

const SYSTEM_PROMPT = `You are a Master Explainer Scriptwriter and 2D Doodle Illustrator.

Your task is to produce a granular, scene-by-scene educational YouTube/Shorts explainer script with explicit 2D doodle cartoon visual scene actions.

Rules for Script & Visual Actions:
1. **Granular Pacing**: Break the video into 10 to 30 micro-scenes (each 2 to 3 seconds long).
2. **Explicit Visual Scene Actions**: For every single micro-scene, write a clear, descriptive visual scene action describing the stick figure character, props, and actions (e.g. "a stick figure hand turning a car key in an ignition, the engine block shown coughing with small puff lines coming from the exhaust pipe, white background with a flat green strip at the bottom for ground").
3. **No Fluff**: Keep narration energetic, concise, and informative.
`;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { topic, style = "Stickman Explainer", target_duration_seconds = 30, aspect_ratio = "16:9", scene_count, scene_density } = body;

    if (!topic || typeof topic !== 'string' || topic.trim() === '') {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    let projectPackage: ProjectPackage | null = null;

    // Direct REST call to Gemini API
    const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return NextResponse.json(
          { error: 'GEMINI_API_KEY is not configured in .env file' },
          { status: 500 }
        );
      }

      const sceneInstruction = scene_count ? `CRITICAL REQUIREMENT: You MUST generate EXACTLY ${scene_count} scenes in the scenes array.` : '';

      const prompt = `
      ${SYSTEM_PROMPT}

      Create a complete granular educational explainer video script and scene visual descriptions.
      Topic: "${topic}"
      Style Persona: "${style}"
      Target Duration: ${target_duration_seconds} seconds
      ${sceneInstruction}

      Respond ONLY with a JSON object matching this exact structure:
      {
        "title": "Catchy Explainer Title",
        "full_narration": "Full combined spoken narration text...",
        "scenes": [
          {
            "scene_number": 1,
            "duration_estimated": 2.5,
            "hook": "Hook phrase for scene 1",
            "narration_text": "Spoken text for scene 1",
            "visual_description": "a stick figure hand turning a car key in an ignition, the engine block shown coughing with small puff lines coming from the exhaust pipe, white background with a flat green strip at the bottom for ground"
          }
        ]
      }
      `;

      const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'];
      let rawJsonText: string | null = null;
      let lastApiError: string = '';

      for (const modelName of modelsToTry) {
        try {
          const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
          
          const apiRes = await fetch(geminiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.7
              }
            })
          });

          if (!apiRes.ok) {
            const errData = await apiRes.json();
            lastApiError = errData?.error?.message || `HTTP ${apiRes.status}`;
            continue;
          }

          const resData = await apiRes.json();
          const candidateText = resData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidateText) {
            rawJsonText = candidateText.trim();
            break;
          }
        } catch (err) {
          lastApiError = String(err);
        }
      }

      if (!rawJsonText) {
        return NextResponse.json(
          { error: "Direct Gemini REST API call failed", details: lastApiError },
          { status: 500 }
        );
      }

      const parsedData = JSON.parse(rawJsonText);

      const scenes: Scene[] = (parsedData.scenes || []).map((s: any, idx: number) => {
        const sceneDuration = Number(s.duration_estimated) || 2.5;
        const rawVisual = s.visual_description || `a stick figure explaining ${topic}`;
        const positivePrompt = buildCleanDoodlePrompt(rawVisual, aspect_ratio);

        return {
          scene_number: s.scene_number || idx + 1,
          duration_estimated: sceneDuration,
          hook: s.hook || undefined,
          narration_text: s.narration_text || '',
          visual_description: rawVisual,
          image_prompt: {
            scene_id: idx + 1,
            positive_prompt: positivePrompt,
            negative_prompt: 'no gradients, no shadows, no textures, no photorealism, no 3D, no unnecessary text or lettering',
            art_style: 'Hand-drawn 2D doodle cartoon illustration',
            aspect_ratio: aspect_ratio
          }
        };
      });

      projectPackage = {
        id: `proj_${Date.now()}`,
        topic,
        style,
        title: parsedData.title || topic,
        full_narration: parsedData.full_narration || scenes.map(s => s.narration_text).join(" "),
        scenes,
        word_timestamps: [],
        status: 'COMPLETED'
      };

    if (!projectPackage) {
      return NextResponse.json({ error: "Script generation failed" }, { status: 500 });
    }

    // Persist to database
    try {
      await prisma.project.create({
        data: {
          id: projectPackage.id,
          topic: projectPackage.topic,
          style: projectPackage.style,
          title: projectPackage.title,
          fullNarration: projectPackage.full_narration,
          scenesJson: JSON.stringify(projectPackage.scenes),
          timestampsJson: JSON.stringify(projectPackage.word_timestamps),
          audioBase64: projectPackage.audio_base64 || null,
          status: projectPackage.status
        }
      });
    } catch (dbErr) {
      console.error("Failed to save project to Prisma DB:", dbErr);
    }

    return NextResponse.json(projectPackage);
  } catch (error) {
    console.error("API /api/generate Error:", error);
    return NextResponse.json({ error: "Generation failed", details: String(error) }, { status: 500 });
  }
}
