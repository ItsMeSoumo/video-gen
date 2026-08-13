import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { ComparisonProjectConfig } from '@/types/comparison';
import { generateComparisonFramePng } from '@/lib/video-engine/comparison-composer';
import { generateAssSubtitleFile, getWordTimeSec } from '@/lib/video-engine/ass-subtitle-builder';
import { executeFfmpegRender } from '@/lib/video-engine/ffmpeg-executor';

/**
 * Auto-fetches Groq Whisper word timestamps if missing
 */
async function ensureWordTimestamps(audioBase64: string, existingTimestamps: any[], logs: string[]): Promise<any[]> {
  if (existingTimestamps && existingTimestamps.length > 0) {
    logs.push(`[${new Date().toLocaleTimeString()}] Using ${existingTimestamps.length} existing word timestamps.`);
    return existingTimestamps;
  }

  logs.push(`[${new Date().toLocaleTimeString()}] No word timestamps in payload. Auto-triggering Groq Whisper STT API...`);

  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ GROQ_API_KEY missing in .env. Skipping Whisper STT.`);
    return [];
  }

  try {
    const cleanBase64 = audioBase64.replace(/^data:audio\/\w+;base64,/, '');
    const audioBuffer = Buffer.from(cleanBase64, 'base64');

    const formData = new FormData();
    const blob = new Blob([audioBuffer], { type: 'audio/wav' });
    formData.append('file', blob, 'audio.wav');
    formData.append('model', 'whisper-large-v3-turbo');
    formData.append('response_format', 'verbose_json');
    formData.append('timestamp_granularities[]', 'word');

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqApiKey}` },
      body: formData,
    });

    if (response.ok) {
      const groqData = await response.json();
      const words = groqData.words || [];
      logs.push(`[${new Date().toLocaleTimeString()}] ✅ Auto-generated ${words.length} Whisper word timestamps!`);
      return words.map((w: any) => ({
        word: w.word,
        start_seconds: w.start,
        end_seconds: w.end,
        start_ms: Math.round(w.start * 1000),
        end_ms: Math.round(w.end * 1000),
      }));
    }
  } catch (err: any) {
    logs.push(`[${new Date().toLocaleTimeString()}] ⚠️ Auto Whisper error: ${err?.message || err}`);
  }

  return [];
}

export async function POST(request: Request) {
  const startTime = Date.now();
  const logs: string[] = [];

  logs.push(`[${new Date().toLocaleTimeString()}] 🚀 Comparison Render API invoked`);

  try {
    const body: ComparisonProjectConfig = await request.json();
    const {
      topic_a,
      topic_b,
      image_a_url,
      image_b_url,
      scenes,
      audio_base64,
      word_timestamps = [],
      character_poses = {},
    } = body;

    if (!scenes || scenes.length === 0) {
      return NextResponse.json({ error: 'At least 1 scene is required' }, { status: 400 });
    }

    if (!audio_base64) {
      return NextResponse.json({ error: 'Audio base64 voiceover track is required' }, { status: 400 });
    }

    logs.push(`[${new Date().toLocaleTimeString()}] Rendering "${topic_a}" vs "${topic_b}" (${scenes.length} micro-scenes)`);

    // 1. Word timestamps
    const activeTimestamps = await ensureWordTimestamps(audio_base64, word_timestamps, logs);

    // 2. Decode audio buffer and calculate duration
    const cleanAudioBase64 = audio_base64.replace(/^data:audio\/\w+;base64,/, '');
    const audioBuffer = Buffer.from(cleanAudioBase64, 'base64');
    const measuredAudioDuration = Math.max(0.1, (audioBuffer.length - 44) / 48000);
    logs.push(`[${new Date().toLocaleTimeString()}] Audio Track Measured Duration: ${measuredAudioDuration.toFixed(2)}s`);

    // Calculate scene durations aligned to total narration duration
    const totalScriptLength = scenes.reduce((acc, s) => acc + (s.narration_text?.length || 1), 0);
    let currentStart = 0;
    scenes.forEach((scene, i) => {
      const ratio = (scene.narration_text?.length || 1) / totalScriptLength;
      const calcDur = i === scenes.length - 1 ? measuredAudioDuration - currentStart : ratio * measuredAudioDuration;
      (scene as any).duration_seconds = Math.max(1.2, parseFloat(calcDur.toFixed(2)));
      currentStart += (scene as any).duration_seconds;
    });

    // 3. Create temp render directory
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), `comp_render_${Date.now()}_`));
    logs.push(`[${new Date().toLocaleTimeString()}] Created temp render workspace: ${tempDir}`);

    try {
      // Write WAV audio
      const audioPath = path.join(tempDir, 'narration.wav');
      fs.writeFileSync(audioPath, audioBuffer);

      // Generate ASS Subtitle File (Centered Middle Alignment for comparison template)
      let subtitlePath: string | undefined = undefined;
      if (activeTimestamps && activeTimestamps.length > 0) {
        const assContent = generateAssSubtitleFile(
          activeTimestamps,
          { font_name: 'Arial', font_size: 40, highlight_color: '&H0000FFFF', alignment: 5 }, // Middle center
          '9:16'
        );
        subtitlePath = path.join(tempDir, 'subtitles.ass');
        fs.writeFileSync(subtitlePath, assContent, 'utf-8');
        logs.push(`[${new Date().toLocaleTimeString()}] Created ASS Middle-Centered Subtitle track.`);
      }

      // Generate SVG/PNG frames for each comparison scene
      const concatLines: string[] = [];
      logs.push(`[${new Date().toLocaleTimeString()}] Compositing 1080x1920 SVG/PNG frames for ${scenes.length} scenes...`);

      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const sceneImgPath = path.join(tempDir, `comp_scene_${scene.scene_number}.png`);

        generateComparisonFramePng(
          {
            sceneNumber: scene.scene_number,
            topicA: topic_a,
            topicB: topic_b,
            imageAUrl: image_a_url,
            imageBUrl: image_b_url,
            characterPose: scene.character_pose,
            activeTopic: scene.active_topic,
            customCharacterPoses: character_poses,
          },
          sceneImgPath
        );

        const safeImgPath = sceneImgPath.replace(/\\/g, '/');
        const dur = (scene as any).duration_seconds || 2.5;

        concatLines.push(`file '${safeImgPath}'`);
        concatLines.push(`duration ${dur.toFixed(2)}`);

        logs.push(
          `[${new Date().toLocaleTimeString()}] Rendered Scene #${scene.scene_number}: Pose=${scene.character_pose}, Focus=${scene.active_topic}, Duration=${dur}s`
        );
      }

      // Concat demuxer repeat last entry rule
      if (scenes.length > 0) {
        const lastImgPath = path.join(tempDir, `comp_scene_${scenes[scenes.length - 1].scene_number}.png`).replace(/\\/g, '/');
        concatLines.push(`file '${lastImgPath}'`);
      }

      const concatListPath = path.join(tempDir, 'concat_list.txt');
      fs.writeFileSync(concatListPath, concatLines.join('\n'), 'utf-8');

      // Output MP4
      const outputMp4Path = path.join(tempDir, 'comparison_video.mp4');

      logs.push(`[${new Date().toLocaleTimeString()}] Spawning FFmpeg video encoder (H.264 / AAC / 9:16 vertical)...`);
      await executeFfmpegRender({
        concatListPath,
        audioPath,
        subtitlePath,
        outputPath: outputMp4Path,
        aspectRatio: '9:16',
      });

      logs.push(`[${new Date().toLocaleTimeString()}] ✅ FFmpeg rendering completed successfully!`);

      const videoBuffer = fs.readFileSync(outputMp4Path);
      const videoBase64 = videoBuffer.toString('base64');
      const videoDataUrl = `data:video/mp4;base64,${videoBase64}`;
      const totalDurationSec = parseFloat(measuredAudioDuration.toFixed(2));
      const renderTimeSec = ((Date.now() - startTime) / 1000).toFixed(2);

      logs.push(`[${new Date().toLocaleTimeString()}] 🎉 Total Pipeline Render Time: ${renderTimeSec}s | Video Size: ${(videoBuffer.length / (1024 * 1024)).toFixed(2)} MB`);

      return NextResponse.json({
        success: true,
        video_url: videoDataUrl,
        duration_seconds: totalDurationSec,
        size_bytes: videoBuffer.length,
        format: 'mp4',
        logs,
      });

    } finally {
      // Cleanup temp dir
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup error
      }
    }

  } catch (error: any) {
    console.error('API /api/comparison/render-video Error:', error);
    logs.push(`[${new Date().toLocaleTimeString()}] ❌ CRITICAL RENDER ERROR: ${error?.message || error}`);
    return NextResponse.json(
      { error: 'Comparison video rendering failed', details: String(error?.message || error), logs },
      { status: 500 }
    );
  }
}
